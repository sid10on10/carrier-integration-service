# Carrier Integration Service

A production-grade shipping carrier integration service in TypeScript, built for Cybership's take-home assessment.

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm 9+

### Install Dependencies

```bash
npm install
```

### Configure Environment

```bash
cp .env.example .env
# Edit .env and fill in your UPS credentials (not required to run tests)
```

### Run Tests

```bash
npm test
```

### Build

```bash
npm run build
```

---

## Project Structure

```
src/
├── types/
│   └── domain.ts              # Shared domain models (Address, Package, RateRequest, RateQuote, CarrierError)
├── core/
│   ├── carrier-adapter.interface.ts   # The contract every carrier must implement
│   ├── carrier-registry.ts            # Routes requests to registered adapters
│   └── shipping-service.ts            # Public API — validation, routing, multi-carrier aggregation
└── carriers/
    ├── ups/
    │   ├── ups.types.ts               # Raw UPS API shapes (never leak to callers)
    │   ├── ups.config.ts              # Config loader with Zod validation
    │   ├── ups-auth-manager.ts        # OAuth 2.0 token lifecycle
    │   ├── ups-request-builder.ts     # Domain → UPS payload (pure functions)
    │   ├── ups-response-mapper.ts     # UPS response → domain RateQuote[]
    │   ├── ups-adapter.ts             # Orchestrates auth + HTTP + mapping
    │   └── index.ts                   # Barrel export
    └── fedex/
        └── fedex-adapter.ts           # Stub demonstrating extensibility pattern

tests/
├── setup.ts                           # Injects test env vars before any suite runs
├── fixtures/
│   ├── ups-fixtures.ts                # Realistic UPS API payloads from docs
│   └── domain-fixtures.ts             # Reusable domain model fixtures
└── integration/
    ├── ups-auth.test.ts               # Token acquisition, caching, refresh, error paths
    ├── ups-rates.test.ts              # Request building, response parsing, all error codes
    └── shipping-service.test.ts       # Validation, carrier routing, multi-carrier aggregation
```

---

## Design Decisions

### 1. `CarrierAdapter` Interface as the Extension Point

The central design decision is the `CarrierAdapter` interface in `src/core/carrier-adapter.interface.ts`. Every carrier — UPS today, FedEx or DHL tomorrow — implements this single interface:

```ts
interface CarrierAdapter {
  readonly carrierId: string;
  getRates(request: RateRequest): Promise<RateQuote[]>;
}
```

Adding FedEx means writing a `FedExAdapter` class and calling `registry.register(new FedExAdapter(...))`. No existing code is modified. The `ShippingService` and `CarrierRegistry` are completely unaware of carrier-specific logic.

Adding a new operation (e.g. `purchaseLabel`) would mean adding a new method to `CarrierAdapter` (or a separate `LabelAdapter` interface), implementing it per carrier, and adding a corresponding method to `ShippingService`.

### 2. Strict Boundary Between External and Internal Types

`src/carriers/ups/ups.types.ts` contains all UPS-specific API shapes. They are intentionally never returned to callers — the adapter maps everything to domain types (`RateQuote`, `ServiceDetail`, etc.) defined in `src/types/domain.ts`. This means:

- The rest of the codebase is insulated from UPS API changes.
- Switching from a REST endpoint to a gRPC or SDK-based integration for a carrier requires only changing the adapter internals.

### 3. `UpsAuthManager` — Transparent Token Lifecycle

`UpsAuthManager` handles OAuth 2.0 token acquisition, caching, and refresh in one place. It is injected into `UpsAdapter` and is completely transparent to `ShippingService`. Key details:

- Tokens are cached in memory with their expiry time.
- A 60-second safety buffer prevents using a token that expires mid-flight.
- On HTTP 401 from the rate endpoint, `UpsAdapter` calls `authManager.invalidate()` and the next call will fetch a fresh token.
- `invalidate()` is exposed for tests to force re-acquisition without mocking `Date.now()`.

### 4. Pure Request Building and Response Mapping

`ups-request-builder.ts` and `ups-response-mapper.ts` are pure transformation functions with no I/O or side effects. This makes them trivially unit-testable and keeps `ups-adapter.ts` focused on orchestration (auth → build request → HTTP → map response → handle errors).

### 5. Zod for Runtime Validation

All domain models use [Zod](https://zod.dev/) schemas so that invalid input is caught at the service boundary — before any network call is made. Zod errors are converted to structured `CarrierError` instances with code `VALIDATION_ERROR` and human-readable field-level messages.

### 6. Structured `CarrierError`

Every failure mode produces a `CarrierError` with:
- `code` — a typed `CarrierErrorCode` enum value (`TIMEOUT`, `AUTH_FAILED`, `RATE_LIMITED`, etc.)
- `message` — a human-readable description
- `retryable` — boolean flag callers can use to implement retry logic
- `details` — the raw upstream error data for logging

No exceptions are swallowed.

### 7. Integration Tests with `axios-mock-adapter`

Tests stub the HTTP layer with `axios-mock-adapter` and feed in realistic payloads from the UPS documentation. This validates the full processing pipeline — request building, auth, response mapping, and every error path — without hitting a live API.

---

## Environment Variables

See [`.env.example`](./.env.example) for all required and optional variables.

| Variable | Required | Description |
|---|---|---|
| `UPS_CLIENT_ID` | Yes | UPS developer app client ID |
| `UPS_CLIENT_SECRET` | Yes | UPS developer app client secret |
| `UPS_AUTH_URL` | No | Defaults to UPS CIE sandbox auth endpoint |
| `UPS_API_BASE_URL` | No | Defaults to UPS CIE sandbox base URL |
| `HTTP_TIMEOUT_MS` | No | HTTP request timeout in ms (default: 10000) |
| `UPS_SHIPPER_NUMBER` | No | UPS account number, required for negotiated rates |

---

## What I Would Improve Given More Time

1. **Retry logic with exponential backoff** — `CarrierError.retryable` is already populated; a retry wrapper using it would make the service much more resilient to transient failures.

2. **Label purchase operation** — A `LabelAdapter` interface with `purchaseLabel(request): Promise<Label>` would follow the exact same pattern as `CarrierAdapter`.

3. **Address validation operation** — Another operation type, same pattern.

4. **Distributed token caching** — `UpsAuthManager` currently caches in process memory, which doesn't work with multiple replicas. A Redis-backed cache with a TTL would be production-ready.

5. **Observability** — Structured logging (pino/winston) with request IDs, and OpenTelemetry spans wrapping every carrier call.

6. **More granular rate-limit handling** — Parse `Retry-After` headers and surface the value in `CarrierError.details`.

7. **FedEx adapter implementation** — The stub is in place; implement against the [FedEx Rate API](https://developer.fedex.com/api/en-us/catalog/rate/v1/docs.html).

8. **Contract tests** — Record/replay real UPS API responses (e.g. with [nock](https://github.com/nock/nock)) to catch breaking changes in the carrier API.
