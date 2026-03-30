import type { RateRequest, RateQuote } from "../types/domain";

export interface CarrierAdapter {
  readonly carrierId: string;
  getRates(request: RateRequest): Promise<RateQuote[]>;
}
