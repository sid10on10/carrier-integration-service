import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { ShippingService } from "../../src/core/shipping-service";
import { CarrierRegistry } from "../../src/core/carrier-registry";
import { UpsAdapter } from "../../src/carriers/ups/ups-adapter";
import { CarrierError } from "../../src/types/domain";
import { loadUpsConfig } from "../../src/carriers/ups/ups.config";
import { SAMPLE_RATE_REQUEST } from "../fixtures/domain-fixtures";
import { VALID_TOKEN_RESPONSE, RATE_SHOP_RESPONSE } from "../fixtures/ups-fixtures";

function buildService(): {
  service: ShippingService;
  mock: MockAdapter;
} {
  const httpClient = axios.create();
  const mock = new MockAdapter(httpClient);
  const config = loadUpsConfig();

  const registry = new CarrierRegistry();
  registry.register(new UpsAdapter(config, httpClient));

  return { service: new ShippingService(registry), mock };
}


describe("ShippingService — input validation", () => {
  it("throws VALIDATION_ERROR when packages array is empty", async () => {
    const { service } = buildService();
    const invalid = { ...SAMPLE_RATE_REQUEST, packages: [] };

    await expect(service.getRates("UPS", invalid)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("throws VALIDATION_ERROR when shipper postal code is missing", async () => {
    const { service } = buildService();
    const invalid = {
      ...SAMPLE_RATE_REQUEST,
      shipper: { ...SAMPLE_RATE_REQUEST.shipper, postalCode: "" },
    };

    await expect(service.getRates("UPS", invalid)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("throws VALIDATION_ERROR when country code is not 2 characters", async () => {
    const { service } = buildService();
    const invalid = {
      ...SAMPLE_RATE_REQUEST,
      shipper: { ...SAMPLE_RATE_REQUEST.shipper, countryCode: "USA" },
    };

    await expect(service.getRates("UPS", invalid)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("throws VALIDATION_ERROR when package weight is zero", async () => {
    const { service } = buildService();
    const invalid = {
      ...SAMPLE_RATE_REQUEST,
      packages: [{ weight: { value: 0, unit: "LBS" as const } }],
    };

    await expect(service.getRates("UPS", invalid)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("throws VALIDATION_ERROR when package weight is negative", async () => {
    const { service } = buildService();
    const invalid = {
      ...SAMPLE_RATE_REQUEST,
      packages: [{ weight: { value: -1, unit: "LBS" as const } }],
    };

    await expect(service.getRates("UPS", invalid)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("accepts a valid request without throwing", async () => {
    const { service, mock } = buildService();
    mock.onPost(loadUpsConfig().authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);
    mock
      .onPost(`${loadUpsConfig().apiBaseUrl}/rating/v1/Rate`)
      .replyOnce(200, RATE_SHOP_RESPONSE);

    await expect(service.getRates("UPS", SAMPLE_RATE_REQUEST)).resolves.toBeDefined();
  });
});

describe("ShippingService — carrier routing", () => {
  it("throws INVALID_REQUEST when requesting an unregistered carrier", async () => {
    const { service } = buildService();

    await expect(service.getRates("DHL", SAMPLE_RATE_REQUEST)).rejects.toMatchObject({
      code: "INVALID_REQUEST",
    });
  });

  it("returns quotes from getRatesFromAllCarriers across all registered carriers", async () => {
    const { service, mock } = buildService();
    mock.onPost(loadUpsConfig().authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);
    mock
      .onPost(`${loadUpsConfig().apiBaseUrl}/rating/v1/Rate`)
      .replyOnce(200, RATE_SHOP_RESPONSE);

    const { quotes, errors } = await service.getRatesFromAllCarriers(SAMPLE_RATE_REQUEST);

    expect(quotes.length).toBeGreaterThan(0);
    expect(errors).toHaveLength(0);
  });

  it("collects carrier failures without throwing in getRatesFromAllCarriers", async () => {
    // Add a second carrier that always fails, alongside working UPS
    const httpClient = axios.create();
    const mock = new MockAdapter(httpClient);
    const config = loadUpsConfig();

    const { CarrierAdapter } = await import("../../src/core/carrier-adapter.interface");

    // Build a minimal failing adapter
    const brokenAdapter = {
      carrierId: "BROKEN",
      getRates: async () => {
        throw new CarrierError("CARRIER_ERROR", "Always fails");
      },
    };

    const registry = new CarrierRegistry();
    registry.register(new UpsAdapter(config, httpClient));
    registry.register(brokenAdapter);

    const service = new ShippingService(registry);

    mock.onPost(config.authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);
    mock
      .onPost(`${config.apiBaseUrl}/rating/v1/Rate`)
      .replyOnce(200, RATE_SHOP_RESPONSE);

    const { quotes, errors } = await service.getRatesFromAllCarriers(SAMPLE_RATE_REQUEST);

    // UPS quotes should be present
    expect(quotes.length).toBeGreaterThan(0);
    // BROKEN carrier error should be collected, not thrown
    expect(errors).toHaveLength(1);
    expect(errors[0].carrier).toBe("BROKEN");
    expect(errors[0].error.code).toBe("CARRIER_ERROR");
  });
});


describe("ShippingService — end-to-end", () => {
  it("returns normalized RateQuotes with all required fields populated", async () => {
    const { service, mock } = buildService();
    mock.onPost(loadUpsConfig().authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);
    mock
      .onPost(`${loadUpsConfig().apiBaseUrl}/rating/v1/Rate`)
      .replyOnce(200, RATE_SHOP_RESPONSE);

    const quotes = await service.getRates("UPS", SAMPLE_RATE_REQUEST);

    for (const quote of quotes) {
      expect(quote.quoteId).toBeTruthy();
      expect(quote.carrier).toBe("UPS");
      expect(quote.service.code).toBeTruthy();
      expect(quote.service.name).toBeTruthy();
      expect(typeof quote.totalCharge).toBe("number");
      expect(quote.totalCharge).toBeGreaterThan(0);
      expect(quote.currency).toBe("USD");
      expect(typeof quote.isNegotiatedRate).toBe("boolean");
    }
  });
});
