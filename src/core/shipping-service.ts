import { CarrierRegistry } from "./carrier-registry";
import { RateRequestSchema, type RateRequest, type RateQuote, CarrierError } from "../types/domain";
import { ZodError } from "zod";

export class ShippingService {
  constructor(private readonly registry: CarrierRegistry) {}

  async getRates(carrierId: string, rawRequest: unknown): Promise<RateQuote[]> {
    const request = this.validateRateRequest(rawRequest);
    const adapter = this.registry.get(carrierId);
    return adapter.getRates(request);
  }

  async getRatesFromAllCarriers(rawRequest: unknown): Promise<{
    quotes: RateQuote[];
    errors: { carrier: string; error: CarrierError }[];
  }> {
    const request = this.validateRateRequest(rawRequest);
    const adapters = this.registry.all();

    const results = await Promise.allSettled(
      adapters.map((adapter) =>
        adapter.getRates(request).then((quotes) => ({ adapter, quotes }))
      )
    );

    const quotes: RateQuote[] = [];
    const errors: { carrier: string; error: CarrierError }[] = [];

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const carrierId = adapters[i].carrierId;

      if (result.status === "fulfilled") {
        quotes.push(...result.value.quotes);
      } else {
        const raw = result.reason;
        const error =
          raw instanceof CarrierError
            ? raw
            : new CarrierError("CARRIER_ERROR", String(raw));
        errors.push({ carrier: carrierId, error });
      }
    }

    return { quotes, errors };
  }

  private validateRateRequest(rawRequest: unknown): RateRequest {
    try {
      return RateRequestSchema.parse(rawRequest);
    } catch (err) {
      if (err instanceof ZodError) {
        throw new CarrierError(
          "VALIDATION_ERROR",
          "Invalid rate request: " +
            err.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join("; "),
          err.errors
        );
      }
      throw err;
    }
  }
}
