export enum BankErrorCode {
  // Transient errors (retryable)
  NETWORK_TIMEOUT = 'NETWORK_TIMEOUT',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  HTTP_5XX = 'HTTP_5XX',
  CONNECTION_ERROR = 'CONNECTION_ERROR',
  // Permanent errors (non-retryable)
  INSUFFICIENT_FUNDS = 'INSUFFICIENT_FUNDS',
  INVALID_CARD = 'INVALID_CARD',
  CARD_EXPIRED = 'CARD_EXPIRED',
  DECLINED_BY_ISSUER = 'DECLINED_BY_ISSUER',
}

export interface BankChargeRequest {
  correlationId: string;
  amount: number;
  currency: string;
  pan: string;
  maskedPan: string;
}

export type BankResult =
  | { success: true; authorizationCode: string; responseTimeMs: number }
  | {
      success: false;
      errorCode: BankErrorCode;
      errorMessage: string;
      responseTimeMs: number;
    };
