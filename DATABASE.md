# Database Architecture

## Overview

The payment provider uses PostgreSQL 16 and TypeORM to persist application state. The schema follows a normalized, audit-friendly design for users, cards, tokenized card access, and payments.

## Entities

- `User`
  - Stores authenticated user credentials and activation state.
  - Primary key: `id`.

- `Card`
  - Stores masked PAN metadata and encrypted PAN material.
  - Contains `user_id`, `card_type`, `expiry_month`, `expiry_year`, and tokenization metadata.
  - Uses AES-256-GCM for PAN encryption with a per-user authenticated data binding.

- `CardToken`
  - Stores tokenized card references that map back to a `Card` and `User`.
  - Tokens are opaque, unique, and can be revoked without exposing card data.

- `Transaction`
  - Stores payment attempts, authorization state, idempotency metadata, and audit fields.
  - Includes `status`, `amount`, `currency`, `authorization_code`, and `failure_*` fields.

- `TransactionEvent`
  - Stores state transition history for payments.
  - Supports transaction audit and troubleshooting by recording `from_state`, `to_state`, and `reason`.

## Relationships

- `User` 1-to-many `Card`
- `User` 1-to-many `CardToken`
- `Card` 1-to-many `CardToken`
- `CardToken` 1-to-many `Transaction`
- `Transaction` 1-to-many `TransactionEvent`

## Indexes and Constraints

- Unique token values on `card_tokens.token`
- Unique user + PAN hash on `cards` to prevent duplicate card registration
- Indexes on `transactions.user_id`, `transactions.created_at`, `transactions.idempotency_key`, and `transactions.status`
- Indexes on `transaction_events.transaction_id`, `transaction_events.created_at`

## Naming Strategy

The application uses `SnakeNamingStrategy` in TypeORM, so all database columns are generated in `snake_case` while the application code uses `camelCase`.

## Migration Strategy

- Migrations can be generated and run through the TypeORM CLI commands in `package.json`.
- Use `npm run migration:generate` to create a migration after model changes.
- Use `npm run migration:run` to apply migrations in production or CI.

## Data Flow

1. A user registers and authenticates via JWT.
2. The user submits card details to `POST /api/v1/cards`.
3. The service validates, encrypts, masks, and stores card metadata.
4. A token is created in `card_tokens` for payment reference.
5. Payments use the tokenized card via `POST /api/v1/payments` and store transaction events.

## Security Notes

- Raw PAN data is never persisted in plaintext.
- Card tokens are used for payment requests and can be revoked.
- The application includes validation, authentication, and rate limiting to protect endpoints.
