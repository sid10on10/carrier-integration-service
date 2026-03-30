import { randomUUID } from "crypto";
import type { RateQuote, RateBreakdown } from "../../types/domain";
import { CarrierError } from "../../types/domain";
import type { UpsRateResponse, UpsRatedShipment } from "./ups.types";

const UPS_SERVICE_NAMES: Record<string, string> = {
  "01": "UPS Next Day Air",
  "02": "UPS 2nd Day Air",
  "03": "UPS Ground",
  "07": "UPS Worldwide Express",
  "08": "UPS Worldwide Expedited",
  "11": "UPS Standard",
  "12": "UPS 3 Day Select",
  "13": "UPS Next Day Air Saver",
  "14": "UPS Next Day Air Early",
  "54": "UPS Worldwide Express Plus",
  "59": "UPS 2nd Day Air A.M.",
  "65": "UPS Worldwide Saver",
  "M2": "UPS First Class Mail",
  "M3": "UPS Priority Mail",
  "M4": "UPS Expedited Mail Innovations",
  "M6": "UPS Economy Mail Innovations",
};

export function mapUpsRateResponse(raw: unknown): RateQuote[] {
  const parsed = parseRateResponse(raw);

  const shipments = parsed.RateResponse?.RatedShipment;
  if (!Array.isArray(shipments) || shipments.length === 0) {
    throw new CarrierError("RATE_NOT_FOUND", "UPS returned no rated shipments");
  }

  return shipments.map(mapRatedShipment);
}

function mapRatedShipment(shipment: UpsRatedShipment): RateQuote {
  const serviceCode = shipment.Service?.Code;
  const isNegotiated = Boolean(shipment.NegotiatedRateCharges?.TotalCharge);

  const totalCharge = isNegotiated
    ? parseFloat(shipment.NegotiatedRateCharges!.TotalCharge.MonetaryValue)
    : parseFloat(shipment.TotalCharges.MonetaryValue);

  const currency = isNegotiated
    ? shipment.NegotiatedRateCharges!.TotalCharge.CurrencyCode
    : shipment.TotalCharges.CurrencyCode;

  const breakdown = buildBreakdown(shipment);

  const eta = shipment.TimeInTransit?.ServiceSummary?.EstimatedArrival;
  const transitDays = eta?.BusinessDaysInTransit
    ? parseInt(eta.BusinessDaysInTransit, 10)
    : undefined;
  const deliveryDate = eta?.Arrival?.Date
    ? formatUpsDate(eta.Arrival.Date)
    : undefined;

  return {
    quoteId: randomUUID(),
    carrier: "UPS",
    service: {
      code: serviceCode,
      name: UPS_SERVICE_NAMES[serviceCode] ?? `UPS Service ${serviceCode}`,
      transitDays,
      deliveryDate,
    },
    totalCharge,
    currency,
    breakdown,
    isNegotiatedRate: isNegotiated,
  };
}

function buildBreakdown(shipment: UpsRatedShipment): RateBreakdown | undefined {
  const pkg = shipment.RatedPackage?.[0];
  if (!pkg) return undefined;

  const baseCharge = parseFloat(shipment.TransportationCharges.MonetaryValue);

  // Collect surcharges from package level
  const otherSurcharges = pkg.Surcharges?.map((s) => ({
    name: s.Description ?? s.Code ?? "Surcharge",
    amount: parseFloat(s.Amount?.MonetaryValue ?? "0"),
  }));

  const fuelSurcharge = otherSurcharges?.find((s) =>
    s.name.toLowerCase().includes("fuel")
  );
  const residentialSurcharge = otherSurcharges?.find((s) =>
    s.name.toLowerCase().includes("residential")
  );

  const filteredOther = otherSurcharges?.filter(
    (s) => s !== fuelSurcharge && s !== residentialSurcharge
  );

  return {
    baseCharge,
    fuelSurcharge: fuelSurcharge?.amount,
    residentialSurcharge: residentialSurcharge?.amount,
    otherSurcharges: filteredOther?.length ? filteredOther : undefined,
  };
}

function formatUpsDate(raw: string): string {
  if (raw.length !== 8) return raw;
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
}

function parseRateResponse(raw: unknown): UpsRateResponse {
  if (typeof raw !== "object" || raw === null || !("RateResponse" in raw)) {
    throw new CarrierError("PARSE_ERROR", "UPS response is missing RateResponse root key");
  }
  return raw as UpsRateResponse;
}
