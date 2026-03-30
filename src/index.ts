import "dotenv/config";
import axios from "axios";

import { CarrierRegistry } from "./core/carrier-registry";
import { ShippingService } from "./core/shipping-service";
import { UpsAdapter, loadUpsConfig } from "./carriers/ups";

export type { RateRequest, RateQuote, Address, Package, CarrierErrorCode } from "./types/domain";
export { CarrierError } from "./types/domain";
export type { CarrierAdapter } from "./core/carrier-adapter.interface";
export { CarrierRegistry } from "./core/carrier-registry";
export { ShippingService } from "./core/shipping-service";
export { UpsAdapter } from "./carriers/ups";


export function createShippingService(): ShippingService {
  const upsConfig = loadUpsConfig();
  const httpClient = axios.create();

  const registry = new CarrierRegistry();
  registry.register(new UpsAdapter(upsConfig, httpClient));
  // Future carriers:
  // registry.register(new FedExAdapter(loadFedExConfig(), httpClient));

  return new ShippingService(registry);
}
