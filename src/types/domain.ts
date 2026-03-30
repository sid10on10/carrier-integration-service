import { z } from "zod";

export const AddressSchema = z.object({
  name: z.string().optional(),
  company: z.string().optional(),
  street1: z.string().min(1, "Street address is required"),
  street2: z.string().optional(),
  city: z.string().min(1, "City is required"),
  state: z.string().min(2).max(2, "State must be a 2-letter code"),
  postalCode: z.string().min(5, "Postal code is required"),
  countryCode: z.string().length(2, "Country code must be ISO 3166-1 alpha-2"),
  phone: z.string().optional(),
});

export type Address = z.infer<typeof AddressSchema>;

export const WeightUnitSchema = z.enum(["LBS", "KGS", "OZS"]);
export const DimensionUnitSchema = z.enum(["IN", "CM"]);

export const PackageDimensionsSchema = z.object({
  length: z.number().positive("Length must be positive"),
  width: z.number().positive("Width must be positive"),
  height: z.number().positive("Height must be positive"),
  unit: DimensionUnitSchema.default("IN"),
});

export const PackageWeightSchema = z.object({
  value: z.number().positive("Weight must be positive"),
  unit: WeightUnitSchema.default("LBS"),
});

export const PackageSchema = z.object({
  weight: PackageWeightSchema,
  dimensions: PackageDimensionsSchema.optional(),
  insuredValueCents: z.number().int().nonnegative().optional(),
  description: z.string().optional(),
});

export type Package = z.infer<typeof PackageSchema>;

export const RateRequestSchema = z.object({
  shipper: AddressSchema,
  recipient: AddressSchema,
  packages: z.array(PackageSchema).min(1, "At least one package is required"),

  serviceCode: z.string().optional(),
  includeNegotiatedRates: z.boolean().default(false),
  saturdayDelivery: z.boolean().default(false),
});

export type RateRequest = z.infer<typeof RateRequestSchema>;


export interface ServiceDetail {
  code: string;
  name: string;
  transitDays?: number;
  deliveryDate?: string;
}

export interface RateBreakdown {
  baseCharge: number;
  fuelSurcharge?: number;
  residentialSurcharge?: number;
  otherSurcharges?: { name: string; amount: number }[];
}

export interface RateQuote {
  quoteId: string;
  carrier: string;
  service: ServiceDetail;
  totalCharge: number;
  currency: string;
  breakdown?: RateBreakdown;
  isNegotiatedRate: boolean;
}


export type CarrierErrorCode =
  | "AUTH_FAILED"
  | "AUTH_TOKEN_EXPIRED"
  | "INVALID_REQUEST"
  | "RATE_NOT_FOUND"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "RATE_LIMITED"
  | "CARRIER_ERROR"
  | "PARSE_ERROR"
  | "VALIDATION_ERROR";

export class CarrierError extends Error {
  constructor(
    public readonly code: CarrierErrorCode,
    message: string,
    public readonly details?: unknown,
    public readonly retryable: boolean = false
  ) {
    super(message);
    this.name = "CarrierError";
  }
}
