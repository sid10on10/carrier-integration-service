import type { CarrierAdapter } from "./carrier-adapter.interface";
import { CarrierError } from "../types/domain";

export class CarrierRegistry {
  private readonly adapters = new Map<string, CarrierAdapter>();

  register(adapter: CarrierAdapter): this {
    this.adapters.set(adapter.carrierId.toUpperCase(), adapter);
    return this;
  }

  get(carrierId: string): CarrierAdapter {
    const adapter = this.adapters.get(carrierId.toUpperCase());
    if (!adapter) {
      throw new CarrierError(
        "INVALID_REQUEST",
        `No adapter registered for carrier "${carrierId}". ` +
          `Registered carriers: ${[...this.adapters.keys()].join(", ")}`
      );
    }
    return adapter;
  }

  all(): CarrierAdapter[] {
    return [...this.adapters.values()];
  }
}
