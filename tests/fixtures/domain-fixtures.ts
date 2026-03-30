import type { RateRequest } from "../../src/types/domain";

export const SAMPLE_RATE_REQUEST: RateRequest = {
  shipper: {
    name: "Cybership Warehouse",
    street1: "100 Commerce Blvd",
    city: "Louisville",
    state: "KY",
    postalCode: "40202",
    countryCode: "US",
    phone: "5025550100",
  },
  recipient: {
    name: "Jane Doe",
    street1: "500 Main St",
    street2: "Apt 4B",
    city: "New York",
    state: "NY",
    postalCode: "10001",
    countryCode: "US",
  },
  packages: [
    {
      weight: { value: 1.5, unit: "LBS" },
      dimensions: { length: 10, width: 8, height: 6, unit: "IN" },
    },
  ],
  serviceCode: undefined,
  includeNegotiatedRates: false,
  saturdayDelivery: false,
};
