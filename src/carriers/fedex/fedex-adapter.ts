import type { CarrierAdapter } from "../../core/carrier-adapter.interface";
import type { RateRequest, RateQuote } from "../../types/domain";
import { CarrierError } from "../../types/domain";

export class FedExAdapter implements CarrierAdapter {
  readonly carrierId = "FEDEX";

  async getRates(_request: RateRequest): Promise<RateQuote[]> {
    throw new CarrierError(
      "CARRIER_ERROR",
      "FedEx integration is not yet implemented"
    );
  }
}
