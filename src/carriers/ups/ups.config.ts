import { z } from "zod";

const UpsConfigSchema = z.object({
  clientId: z.string().min(1, "UPS_CLIENT_ID is required"),
  clientSecret: z.string().min(1, "UPS_CLIENT_SECRET is required"),
  authUrl: z
    .string()
    .url()
    .default("https://wwwcie.ups.com/security/v1/oauth/token"),
  apiBaseUrl: z
    .string()
    .url()
    .default("https://wwwcie.ups.com/api"),
  timeoutMs: z.coerce.number().int().positive().default(10_000),
  /** UPS account/shipper number — optional, required for negotiated rates */
  shipperNumber: z.string().optional(),
});

export type UpsConfig = z.infer<typeof UpsConfigSchema>;

export function loadUpsConfig(): UpsConfig {
  return UpsConfigSchema.parse({
    clientId: process.env.UPS_CLIENT_ID,
    clientSecret: process.env.UPS_CLIENT_SECRET,
    authUrl: process.env.UPS_AUTH_URL,
    apiBaseUrl: process.env.UPS_API_BASE_URL,
    timeoutMs: process.env.HTTP_TIMEOUT_MS,
    shipperNumber: process.env.UPS_SHIPPER_NUMBER,
  });
}
