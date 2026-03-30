import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { UpsAuthManager } from "../../src/carriers/ups/ups-auth-manager";
import { loadUpsConfig } from "../../src/carriers/ups/ups.config";
import { CarrierError } from "../../src/types/domain";
import {
  VALID_TOKEN_RESPONSE,
  AUTH_ERROR_RESPONSE,
} from "../fixtures/ups-fixtures";

describe("UpsAuthManager — token lifecycle", () => {
  let mock: MockAdapter;
  let authManager: UpsAuthManager;
  const config = loadUpsConfig();

  beforeEach(() => {
    const httpClient = axios.create();
    mock = new MockAdapter(httpClient);
    authManager = new UpsAuthManager(config, httpClient);
  });

  afterEach(() => {
    mock.restore();
  });

  // ── Acquisition ────────────────────────────────────────────────────────────

  it("acquires a token on the first call and returns it", async () => {
    mock.onPost(config.authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);

    const token = await authManager.getAccessToken();

    expect(token).toBe(VALID_TOKEN_RESPONSE.access_token);
    expect(mock.history.post).toHaveLength(1);
  });

  it("sends the correct Basic auth header with base64-encoded credentials", async () => {
    mock.onPost(config.authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);

    await authManager.getAccessToken();

    const requestHeaders = mock.history.post[0].headers as Record<string, string>;
    const expected = Buffer.from(
      `${config.clientId}:${config.clientSecret}`
    ).toString("base64");
    expect(requestHeaders["Authorization"]).toBe(`Basic ${expected}`);
  });

  it("sends grant_type=client_credentials in the request body", async () => {
    mock.onPost(config.authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);

    await authManager.getAccessToken();

    expect(mock.history.post[0].data).toContain("grant_type=client_credentials");
  });

  // ── Caching / Reuse ────────────────────────────────────────────────────────

  it("reuses the cached token on subsequent calls (no extra HTTP requests)", async () => {
    mock.onPost(config.authUrl).replyOnce(200, VALID_TOKEN_RESPONSE);

    const first = await authManager.getAccessToken();
    const second = await authManager.getAccessToken();
    const third = await authManager.getAccessToken();

    expect(first).toBe(second);
    expect(second).toBe(third);
    expect(mock.history.post).toHaveLength(1);
  });

  // ── Refresh on expiry ──────────────────────────────────────────────────────

  it("fetches a new token after the cached token is invalidated", async () => {
    mock
      .onPost(config.authUrl)
      .replyOnce(200, { ...VALID_TOKEN_RESPONSE, access_token: "token-1" })
      .onPost(config.authUrl)
      .replyOnce(200, { ...VALID_TOKEN_RESPONSE, access_token: "token-2" });

    const first = await authManager.getAccessToken();
    expect(first).toBe("token-1");

    authManager.invalidate();

    const second = await authManager.getAccessToken();
    expect(second).toBe("token-2");
    expect(mock.history.post).toHaveLength(2);
  });

  it("automatically refreshes when the cached token is near expiry", async () => {
    // Issue a token that is already past the 60 s safety buffer
    const almostExpiredToken = {
      ...VALID_TOKEN_RESPONSE,
      access_token: "almost-expired-token",
      expires_in: 30, // 30 s — inside the 60 s buffer
    };
    const freshToken = { ...VALID_TOKEN_RESPONSE, access_token: "fresh-token" };

    mock
      .onPost(config.authUrl)
      .replyOnce(200, almostExpiredToken)
      .onPost(config.authUrl)
      .replyOnce(200, freshToken);

    // First call acquires the almost-expired token
    await authManager.getAccessToken();
    // Second call should detect expiry and refresh
    const token = await authManager.getAccessToken();

    expect(token).toBe("fresh-token");
    expect(mock.history.post).toHaveLength(2);
  });

  // ── Error handling ─────────────────────────────────────────────────────────

  it("throws CarrierError with code AUTH_FAILED on 401", async () => {
    mock.onPost(config.authUrl).replyOnce(401, AUTH_ERROR_RESPONSE);

    await expect(authManager.getAccessToken()).rejects.toMatchObject({
      code: "AUTH_FAILED",
    });
  });

  it("throws CarrierError with code TIMEOUT on network timeout", async () => {
    mock.onPost(config.authUrl).timeoutOnce();

    await expect(authManager.getAccessToken()).rejects.toMatchObject({
      code: "TIMEOUT",
      retryable: true,
    });
  });

  it("throws CarrierError with code NETWORK_ERROR on connection failure", async () => {
    mock.onPost(config.authUrl).networkErrorOnce();

    await expect(authManager.getAccessToken()).rejects.toMatchObject({
      code: "NETWORK_ERROR",
      retryable: true,
    });
  });
});
