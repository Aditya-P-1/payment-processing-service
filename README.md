# Payment Provider Service 

A NestJS payment backend that demonstrates card tokenization, encrypted PAN storage, idempotent payments, Kafka event publishing, JWT authentication, metrics, and health probes.

## Key Features

- PostgreSQL-backed persistence with TypeORM
- Kafka event integration using KRaft mode
- JWT authentication and user management
- Card storage with AES-256-GCM encryption and PAN masking
- Tokenized card payments and idempotent request handling
- Payment retry logic, transaction state machine, and audit events
- API documentation via Swagger
- Health, readiness, and liveness endpoints
- Rate limiting and structured logging

## Repository Structure

- `src/app.module.ts` — application bootstrap and module registration
- `src/common` — shared decorators, guards, interceptors, filters, and exceptions
- `src/config` — configuration loading and environment mapping
- `src/database` — entities and data source configuration
- `src/modules` — feature modules for auth, cards, payments, transactions, kafka, metrics, and health
- `test/unit` — unit test coverage for core behavior
- `docker-compose.yml` — local development database and Kafka stack

## Requirements

- Node.js 20+ recommended
- npm 10+ or yarn
- Docker and Docker Compose for local services

## Getting Started

1. Copy the environment file:

```bash
cp .env.example .env
```

2. Install dependencies:

```bash
npm install
```

3. Start local services and app in development mode:

```bash
npm run dev
```

### Docker-only startup

If you want to start only the database and Kafka services without launching the Nest app, run:

```bash
docker compose up -d postgres kafka kafka-ui
```

Stop the services with:

```bash
docker compose down
```

To remove local Docker volumes and reset all persisted data, use:

```bash
docker compose down -v
```

4. Open the API:

- API root: `http://localhost:3000/api/v1`
- Swagger UI: `http://localhost:3000/api/docs`
- Health: `http://localhost:3000/health`
- Readiness: `http://localhost:3000/health/ready`
- Liveness: `http://localhost:3000/health/live`
- Kafka UI: `http://localhost:8080`

## Persistence and Data Safety

- Local PostgreSQL data is stored in the Docker named volume `postgres_data`.
- Local Kafka data is stored in the Docker named volume `kafka_data`.
- Use `npm run dev` to start the app without resetting your database.
- Use `npm run dev:reset` only when you want to drop and recreate the schema.

> Note: Do not run `docker compose down -v` if you want to keep persisted data.

## Environment Variables

The application reads configuration from `.env` or the environment. Important values include:

- `NODE_ENV` — `development` or `production`
- `PORT` — application port
- `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME`
- `KAFKA_BROKERS`, `KAFKA_CLIENT_ID`, `KAFKA_GROUP_ID`
- `JWT_SECRET`, `JWT_EXPIRES_IN`
- `ENCRYPTION_KEY` — 32-byte hex key for AES-256-GCM
- `THROTTLE_TTL`, `THROTTLE_LIMIT`

## Common Commands

```bash
npm run build           # compile TypeScript
npm run start           # run compiled app from dist
npm run start:dev       # run NestJS in watch mode
npm run dev             # start Docker services and app without reset
npm run dev:reset       # start Docker services and reset the DB schema
npm run test            # run unit tests
npm run test:integration # run integration tests
npm run lint            # lint source and test files
npm run format          # format files with Prettier
```

## API Overview

### Authentication

- `POST /api/v1/auth/register` — register a new user
- `POST /api/v1/auth/login` — obtain JWT token

### Cards

- `POST /api/v1/cards` — add a new card
- `GET /api/v1/cards` — list saved card tokens
- `GET /api/v1/cards/:id` — fetch a card token by ID

### Payments

- `POST /api/v1/payments` — create a payment with a card token
- `GET /api/v1/payments` — list payments with pagination and optional status filter
- `GET /api/v1/payments/:id` — fetch a payment by ID
- `GET /api/v1/payments/idempotency-key` — generate a UUID v4 idempotency key

### Transactions

- `GET /api/v1/transactions` — transaction history endpoints

### Health

- `GET /health` — service health check
- `GET /health/ready` — readiness probe for DB/Kafka
- `GET /health/live` — liveness probe for the app process

## Production Considerations

This repository is currently configured for local development. Before deploying to production, you should:

- Use a real secrets manager for `JWT_SECRET` and `ENCRYPTION_KEY`
- Configure a production Postgres instance instead of local Docker
- Use dedicated Kafka cluster infrastructure
- Enable HTTPS / TLS for external traffic
- Use database migrations instead of automatic schema synchronization
- Configure persistent storage backup and restore processes
- Harden rate limiting and authentication
- Add monitoring and alerting for service health

## Testing

Run the unit test suite:

```bash
npm run test
```

Run integration tests:

```bash
npm run test:integration
```

## Troubleshooting

- If the app cannot connect to Postgres, verify `DATABASE_HOST`, `DATABASE_PORT`, and Docker service status.
- If Kafka is unavailable, verify `KAFKA_BROKERS` and local Docker broker health.
- To preserve data, avoid `docker compose down -v` and use `npm run dev` instead of `npm run dev:reset`.

## Notes

- The app uses TypeORM with `SnakeNamingStrategy` so database columns are snake_case while code remains camelCase.
- Rate limiting is configured via `@nestjs/throttler` with named throttles per feature.
- Card PANs are never stored in plaintext.
- Card tokens are used for payment processing so raw card data is not sent to the bank service.
