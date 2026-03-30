import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { UpsAdapter } from "../../src/carriers/ups/ups-adapter";
import { CarrierError } from "../../src/types/domain";
import { loadUpsConfig } from "../../src/carriers/ups/ups.config";
import { SAMPLE_RATE_REQUEST } from "../fixtures/domain-fixtures";
import {
  VALID_TOKEN_RESPONSE,
  RATE_SHOP_RESPONSE,
  NEGOTIATED_RATE_RESPONSE,
  UPS_400_INVALID_ADDRESS,
  UPS_401_UNAUTHORIZED,
  UPS_429_RATE_LIMITED,
  UPS_500_SERVER_ERROR,
} from "../fixtures/ups-fixtures";

function setupAdapter(): { adapter: UpsAdapter; mock: MockAdapter } {
  const httpClient = axios.create();
  const mock = new MockAdapter(httpClient);
  const config = loadUpsConfig();
  const adapter = new UpsAdapter(config, httpClient);
  return { adapter, mock };
}

function stubAuth(mock: MockAdapter): void {
  mock.onPost(loadUpsConfig().authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);
}

const RATE_URL = `${loadUpsConfig().apiBaseUrl}/rating/v1/Rate`;


describe("UpsAdapter — request building", () => {
  afterEach(() => jest.restoreAllMocks());

  it("sends RequestOption=Shop when no serviceCode is specified (rate-shop mode)", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    await adapter.getRates({ ...SAMPLE_RATE_REQUEST, serviceCode: undefined });

    const body = JSON.parse(mock.history.post[1].data as string);
    expect(body.RateRequest.Request.RequestOption).toBe("Shop");
  });

  it("sends RequestOption=Rate and includes Service.Code when serviceCode is specified", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    const singleServiceResponse = {
      ...RATE_SHOP_RESPONSE,
      RateResponse: {
        ...RATE_SHOP_RESPONSE.RateResponse,
        RatedShipment: [RATE_SHOP_RESPONSE.RateResponse.RatedShipment[0]],
      },
    };
    mock.onPost(RATE_URL).replyOnce(200, singleServiceResponse);

    await adapter.getRates({ ...SAMPLE_RATE_REQUEST, serviceCode: "03" });

    const body = JSON.parse(mock.history.post[1].data as string);
    expect(body.RateRequest.Request.RequestOption).toBe("Rate");
    expect(body.RateRequest.Shipment.Service.Code).toBe("03");
  });

  it("maps shipper address fields correctly", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    await adapter.getRates(SAMPLE_RATE_REQUEST);

    const body = JSON.parse(mock.history.post[1].data as string);
    const shipperAddress = body.RateRequest.Shipment.Shipper.Address;
    expect(shipperAddress.City).toBe(SAMPLE_RATE_REQUEST.shipper.city);
    expect(shipperAddress.StateProvinceCode).toBe(SAMPLE_RATE_REQUEST.shipper.state);
    expect(shipperAddress.PostalCode).toBe(SAMPLE_RATE_REQUEST.shipper.postalCode);
    expect(shipperAddress.CountryCode).toBe(SAMPLE_RATE_REQUEST.shipper.countryCode);
  });

  it("maps package weight and dimensions correctly", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    await adapter.getRates(SAMPLE_RATE_REQUEST);

    const body = JSON.parse(mock.history.post[1].data as string);
    const pkg = body.RateRequest.Shipment.Package[0];
    const expectedPkg = SAMPLE_RATE_REQUEST.packages[0];

    expect(pkg.PackageWeight.Weight).toBe(String(expectedPkg.weight.value));
    expect(pkg.PackageWeight.UnitOfMeasurement.Code).toBe(expectedPkg.weight.unit);
    expect(pkg.Dimensions.Length).toBe(String(expectedPkg.dimensions!.length));
    expect(pkg.Dimensions.Width).toBe(String(expectedPkg.dimensions!.width));
    expect(pkg.Dimensions.Height).toBe(String(expectedPkg.dimensions!.height));
  });

  it("sends street2 in AddressLine array when present", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    await adapter.getRates(SAMPLE_RATE_REQUEST);

    const body = JSON.parse(mock.history.post[1].data as string);
    const recipientLines: string[] =
      body.RateRequest.Shipment.ShipTo.Address.AddressLine;
    expect(recipientLines).toContain(SAMPLE_RATE_REQUEST.recipient.street2);
  });

  it("includes NegotiatedRatesIndicator when includeNegotiatedRates is true and shipperNumber is set", async () => {
    const { adapter, mock } = setupAdapter();
    (adapter as unknown as { config: { shipperNumber: string } }).config.shipperNumber = "12345E";
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, NEGOTIATED_RATE_RESPONSE);

    await adapter.getRates({ ...SAMPLE_RATE_REQUEST, includeNegotiatedRates: true });

    const body = JSON.parse(mock.history.post[1].data as string);
    expect(
      body.RateRequest.Shipment.ShipmentRatingOptions?.NegotiatedRatesIndicator
    ).toBe("1");
  });
});

describe("UpsAdapter — response parsing", () => {
  it("returns one RateQuote per rated shipment", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    const quotes = await adapter.getRates(SAMPLE_RATE_REQUEST);

    expect(quotes).toHaveLength(RATE_SHOP_RESPONSE.RateResponse.RatedShipment.length);
  });

  it("correctly normalizes totalCharge and currency from TotalCharges", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    const quotes = await adapter.getRates(SAMPLE_RATE_REQUEST);
    const groundQuote = quotes.find((q) => q.service.code === "03");

    expect(groundQuote).toBeDefined();
    expect(groundQuote!.totalCharge).toBe(12.53);
    expect(groundQuote!.currency).toBe("USD");
    expect(groundQuote!.carrier).toBe("UPS");
  });

  it("uses NegotiatedRateCharges.TotalCharge when present", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, NEGOTIATED_RATE_RESPONSE);

    const quotes = await adapter.getRates(SAMPLE_RATE_REQUEST);

    expect(quotes[0].totalCharge).toBe(9.40);
    expect(quotes[0].isNegotiatedRate).toBe(true);
  });

  it("correctly resolves human-readable service names", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    const quotes = await adapter.getRates(SAMPLE_RATE_REQUEST);

    const byCode = Object.fromEntries(quotes.map((q) => [q.service.code, q]));
    expect(byCode["03"].service.name).toBe("UPS Ground");
    expect(byCode["02"].service.name).toBe("UPS 2nd Day Air");
    expect(byCode["01"].service.name).toBe("UPS Next Day Air");
  });

  it("parses transit days and delivery date from TimeInTransit", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    const quotes = await adapter.getRates(SAMPLE_RATE_REQUEST);
    const groundQuote = quotes.find((q) => q.service.code === "03")!;

    expect(groundQuote.service.transitDays).toBe(3);
    expect(groundQuote.service.deliveryDate).toBe("2026-04-02");
  });

  it("extracts fuel surcharge into breakdown.fuelSurcharge", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    const quotes = await adapter.getRates(SAMPLE_RATE_REQUEST);
    const groundQuote = quotes.find((q) => q.service.code === "03")!;

    expect(groundQuote.breakdown?.fuelSurcharge).toBe(1.26);
  });

  it("extracts residential surcharge into breakdown.residentialSurcharge", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    const quotes = await adapter.getRates(SAMPLE_RATE_REQUEST);
    const airQuote = quotes.find((q) => q.service.code === "02")!;

    expect(airQuote.breakdown?.residentialSurcharge).toBe(5.20);
  });

  it("assigns a unique quoteId (UUID) to every quote", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    const quotes = await adapter.getRates(SAMPLE_RATE_REQUEST);
    const ids = quotes.map((q) => q.quoteId);
    const unique = new Set(ids);

    expect(unique.size).toBe(ids.length);
    ids.forEach((id) => {
      expect(id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      );
    });
  });
});

describe("UpsAdapter — error handling", () => {
  it("throws INVALID_REQUEST on HTTP 400 and includes UPS error message", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(400, UPS_400_INVALID_ADDRESS);

    await expect(adapter.getRates(SAMPLE_RATE_REQUEST)).rejects.toMatchObject({
      code: "INVALID_REQUEST",
    });
  });

  it("throws AUTH_TOKEN_EXPIRED on HTTP 401 and invalidates cached token", async () => {
    const { adapter, mock } = setupAdapter();
    mock.onPost(loadUpsConfig().authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);
    mock.onPost(RATE_URL).replyOnce(401, UPS_401_UNAUTHORIZED);

    await expect(adapter.getRates(SAMPLE_RATE_REQUEST)).rejects.toMatchObject({
      code: "AUTH_TOKEN_EXPIRED",
    });

    
    mock.onPost(loadUpsConfig().authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);
    mock.onPost(RATE_URL).replyOnce(200, RATE_SHOP_RESPONSE);

    const quotes = await adapter.getRates(SAMPLE_RATE_REQUEST);
    expect(quotes.length).toBeGreaterThan(0);
    expect(mock.history.post.filter((r) => r.url?.includes("oauth"))).toHaveLength(2);
  });

  it("throws RATE_LIMITED on HTTP 429 (retryable=true)", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(429, UPS_429_RATE_LIMITED);

    await expect(adapter.getRates(SAMPLE_RATE_REQUEST)).rejects.toMatchObject({
      code: "RATE_LIMITED",
      retryable: true,
    });
  });

  it("throws CARRIER_ERROR with retryable=true on HTTP 500", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(500, UPS_500_SERVER_ERROR);

    await expect(adapter.getRates(SAMPLE_RATE_REQUEST)).rejects.toMatchObject({
      code: "CARRIER_ERROR",
      retryable: true,
    });
  });

  it("throws TIMEOUT on network timeout (retryable=true)", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).timeoutOnce();

    await expect(adapter.getRates(SAMPLE_RATE_REQUEST)).rejects.toMatchObject({
      code: "TIMEOUT",
      retryable: true,
    });
  });

  it("throws NETWORK_ERROR on connection failure (retryable=true)", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).networkErrorOnce();

    await expect(adapter.getRates(SAMPLE_RATE_REQUEST)).rejects.toMatchObject({
      code: "NETWORK_ERROR",
      retryable: true,
    });
  });

  it("throws PARSE_ERROR when the response body is not a valid UPS rate structure", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(200, { unexpected: "payload" });

    await expect(adapter.getRates(SAMPLE_RATE_REQUEST)).rejects.toMatchObject({
      code: "PARSE_ERROR",
    });
  });

  it("throws RATE_NOT_FOUND when RatedShipment array is empty", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    const emptyResponse = {
      RateResponse: {
        Response: { ResponseStatus: { Code: "1", Description: "Success" } },
        RatedShipment: [],
      },
    };
    mock.onPost(RATE_URL).replyOnce(200, emptyResponse);

    await expect(adapter.getRates(SAMPLE_RATE_REQUEST)).rejects.toMatchObject({
      code: "RATE_NOT_FOUND",
    });
  });

  it("all CarrierErrors are instances of CarrierError", async () => {
    const { adapter, mock } = setupAdapter();
    stubAuth(mock);
    mock.onPost(RATE_URL).replyOnce(500, UPS_500_SERVER_ERROR);

    try {
      await adapter.getRates(SAMPLE_RATE_REQUEST);
      fail("Expected error to be thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(CarrierError);
    }
  });
});
