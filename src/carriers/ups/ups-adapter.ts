import type { AxiosInstance } from "axios";
import type { CarrierAdapter } from "../../core/carrier-adapter.interface";
import type { RateRequest, RateQuote } from "../../types/domain";
import { CarrierError } from "../../types/domain";
import type { UpsConfig } from "./ups.config";
import { UpsAuthManager } from "./ups-auth-manager";
import { buildUpsRateRequest } from "./ups-request-builder";
import { mapUpsRateResponse } from "./ups-response-mapper";

export class UpsAdapter implements CarrierAdapter {
  readonly carrierId = "UPS";

  private readonly authManager: UpsAuthManager;

  constructor(
    private readonly config: UpsConfig,
    private readonly httpClient: AxiosInstance
  ) {
    this.authManager = new UpsAuthManager(config, httpClient);
  }

  get auth(): UpsAuthManager {
    return this.authManager;
  }

  async getRates(request: RateRequest): Promise<RateQuote[]> {
    const token = await this.authManager.getAccessToken();
    const payload = buildUpsRateRequest(request, this.config.shipperNumber);

    let rawResponse: unknown;
    try {
      const res = await this.httpClient.post(
        `${this.config.apiBaseUrl}/rating/v1/Rate`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            transId: `cybership-${Date.now()}`,
            transactionSrc: "cybership",
          },
          timeout: this.config.timeoutMs,
        }
      );
      rawResponse = res.data;
    } catch (err) {
      throw this.mapApiError(err);
    }

    try {
      return mapUpsRateResponse(rawResponse);
    } catch (err) {
      if (err instanceof CarrierError) throw err;
      throw new CarrierError("PARSE_ERROR", `Failed to parse UPS rate response: ${String(err)}`);
    }
  }

  private mapApiError(err: unknown): CarrierError {
    if (!isAxiosError(err)) {
      return new CarrierError("CARRIER_ERROR", `UPS unexpected error: ${String(err)}`);
    }

    if (err.code === "ECONNABORTED" || err.code === "ERR_CANCELED") {
      return new CarrierError("TIMEOUT", "UPS API request timed out", err, true);
    }

    if (!err.response) {
      return new CarrierError("NETWORK_ERROR", `UPS network error: ${err.message}`, err, true);
    }

    const { status, data } = err.response;

    const upsMessages = extractUpsErrors(data);

    if (status === 401) {
      this.authManager.invalidate();
      return new CarrierError(
        "AUTH_TOKEN_EXPIRED",
        `UPS API returned 401${upsMessages ? `: ${upsMessages}` : ""}`,
        data
      );
    }

    if (status === 403) {
      return new CarrierError("AUTH_FAILED", `UPS API access denied: ${upsMessages ?? ""}`, data);
    }

    if (status === 429) {
      return new CarrierError("RATE_LIMITED", "UPS API rate limit exceeded", data, true);
    }

    if (status === 400) {
      return new CarrierError(
        "INVALID_REQUEST",
        `UPS rejected the request: ${upsMessages ?? "unknown validation error"}`,
        data
      );
    }

    if (status >= 500) {
      return new CarrierError(
        "CARRIER_ERROR",
        `UPS server error (${status}): ${upsMessages ?? ""}`,
        data,
        true
      );
    }

    return new CarrierError(
      "CARRIER_ERROR",
      `UPS API returned HTTP ${status}: ${upsMessages ?? ""}`,
      data
    );
  }
}

function extractUpsErrors(data: unknown): string | undefined {
  if (
    typeof data === "object" &&
    data !== null &&
    "response" in data &&
    typeof (data as Record<string, unknown>).response === "object"
  ) {
    const resp = (data as Record<string, unknown>).response as Record<string, unknown>;
    const errors = resp.errors;
    if (Array.isArray(errors) && errors.length > 0) {
      return errors
        .map((e: unknown) => {
          if (typeof e === "object" && e !== null && "message" in e) {
            return (e as { message: string }).message;
          }
          return String(e);
        })
        .join("; ");
    }
  }
  return undefined;
}

function isAxiosError(err: unknown): err is {
  response?: { status: number; data: unknown };
  code?: string;
  message: string;
  isAxiosError: true;
} {
  return typeof err === "object" && err !== null && "isAxiosError" in err;
}
