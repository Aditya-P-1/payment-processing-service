# Architecture Overview

## System Architecture

This application is a NestJS monolith with modular design:

- `src/modules/auth` — authentication and JWT token issuance
- `src/modules/cards` — card registration, encryption, token generation, and listing
- `src/modules/payments` — payment processing and idempotent transaction handling
- `src/modules/transactions` — transaction history and state management
- `src/modules/kafka` — Kafka producer and event publishing
- `src/modules/metrics` — metrics reporting
- `src/modules/health` — health and readiness probes

## Request Lifecycle

1. Incoming request enters with `api/v1` prefix.
2. `correlationIdMiddleware` assigns a correlation ID.
3. Global validation pipe transforms and validates DTOs.
4. JWT guard protects authenticated routes.
5. Controller receives the request and forwards it to service logic.
6. Services perform business validation, database operations, and external calls.
7. `GlobalExceptionFilter` formats errors into a consistent envelope.

## Authentication & Authorization

- Uses JWT bearer tokens via `@nestjs/jwt`.
- `JwtAuthGuard` validates tokens and attaches user info to request context.
- Current user data is injected into controllers via `@CurrentUser()`.

## Event-Driven Components

- Kafka is used for non-critical event publishing in payment retry flows.
- `RetryService` publishes retry events and dead-letter queue events on transient failures.
- The Kafka producer is configured with `nestjs-pino` logging.

## Error Handling Strategy

- Validation errors are handled by NestJS validation pipe and `GlobalExceptionFilter`.
- Application-specific errors extend `BaseException` and preserve HTTP status codes.
- Unexpected errors are logged and returned as generic internal error responses in non-production.

## Rate Limiting

- Uses `@nestjs/throttler` with named limits for API categories.
- Each route category is configured in `AppModule`.
- Global throttle guards protect against excessive requests.

## Health Checks

- `/health` — checks database and Kafka connectivity.
- `/health/ready` — readiness probe for external dependencies.
- `/health/live` — liveness probe for application process health.

## Scalability Considerations

- Stateless application nodes can be scaled horizontally.
- PostgreSQL and Kafka state are isolated in Docker volumes.
- JWT tokens and encryption keys are stored in environment variables for each instance.

## Sequence Example: Payment Processing

1. Client calls `POST /api/v1/payments` with a card token.
2. `IdempotencyInterceptor` validates the idempotency key.
3. `PaymentsService.processPayment()` resolves the token and decrypts PAN.
4. The service creates a transaction and captures retryable bank interactions.
5. Successful payments transition from `INITIATED` → `PROCESSING` → `AUTHORIZED` → `CAPTURED`.
6. Failed or retry flows publish events for observability.
