import type { AxiosInstance } from "axios";
import type { UpsConfig } from "./ups.config";
import type { UpsTokenResponse } from "./ups.types";
import { CarrierError } from "../../types/domain";

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}


export class UpsAuthManager {
  private static readonly EXPIRY_BUFFER_MS = 60_000;

  private cached: CachedToken | null = null;

  constructor(
    private readonly config: UpsConfig,
    private readonly httpClient: AxiosInstance
  ) {}

  async getAccessToken(): Promise<string> {
    if (this.isTokenValid()) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      return this.cached!.accessToken;
    }
    return this.fetchNewToken();
  }

  invalidate(): void {
    this.cached = null;
  }

  private isTokenValid(): boolean {
    if (!this.cached) return false;
    return Date.now() < this.cached.expiresAtMs - UpsAuthManager.EXPIRY_BUFFER_MS;
  }

  private async fetchNewToken(): Promise<string> {
    const credentials = Buffer.from(
      `${this.config.clientId}:${this.config.clientSecret}`
    ).toString("base64");

    let response: { data: UpsTokenResponse };

    try {
      response = await this.httpClient.post<UpsTokenResponse>(
        this.config.authUrl,
        new URLSearchParams({ grant_type: "client_credentials" }),
        {
          headers: {
            Authorization: `Basic ${credentials}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          timeout: this.config.timeoutMs,
        }
      );
    } catch (err) {
      throw this.mapAuthError(err);
    }

    const { access_token, expires_in } = response.data;

    if (!access_token) {
      throw new CarrierError("AUTH_FAILED", "UPS token response missing access_token");
    }

    this.cached = {
      accessToken: access_token,
      expiresAtMs: Date.now() + expires_in * 1_000,
    };

    return access_token;
  }

  private mapAuthError(err: unknown): CarrierError {
    if (isAxiosError(err)) {
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        return new CarrierError(
          "AUTH_FAILED",
          "UPS authentication failed — check UPS_CLIENT_ID and UPS_CLIENT_SECRET",
          err.response?.data
        );
      }
      if (err.code === "ECONNABORTED" || err.code === "ERR_CANCELED") {
        return new CarrierError("TIMEOUT", "UPS auth request timed out", err, true);
      }
      return new CarrierError(
        "NETWORK_ERROR",
        `UPS auth network error: ${err.message}`,
        err,
        true
      );
    }
    return new CarrierError("AUTH_FAILED", `UPS auth unexpected error: ${String(err)}`);
  }
}

function isAxiosError(err: unknown): err is {
  response?: { status: number; data: unknown };
  code?: string;
  message: string;
} {
  return typeof err === "object" && err !== null && "isAxiosError" in err;
}
