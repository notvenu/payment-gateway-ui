export type CardType = 'visa' | 'mastercard' | 'amex';
export type Currency = 'INR' | 'USD';
export type PaymentStatus = 'idle' | 'otp' | 'processing' | 'success' | 'failed' | 'timeout';

export interface CardDetails {
  number: string; // digits only
  name: string;
  expiry: string; // MM/YY
  cvv: string;
  type: CardType;
}

export interface PaymentPayload {
  transactionId: string;
  attempt: number;
  amount: number;
  currency: Currency;
  card: CardDetails;
}

export type GatewayResponse =
  | { status: 'success'; transactionId: string; gatewayRef: string }
  | { status: 'failed'; transactionId: string; reason: string; field?: 'cvv' }; // field: the entry the bank rejected

export type PaymentErrorKind = 'declined' | 'cvv' | 'timeout' | 'network' | 'otp' | 'unknown';
export interface PaymentError {
  kind: PaymentErrorKind;
  message: string; // always user-facing copy
}

/** Persisted record. Deliberately has no PAN / CVV fields. */
export interface Transaction {
  id: string;
  amount: number;
  currency: Currency;
  status: Exclude<PaymentStatus, 'idle' | 'otp'>;
  cardType: CardType;
  last4: string;
  cardholderName: string;
  attempts: number;
  failureReason?: string;
  gatewayRef?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentFormValues {
  name: string;
  number: string; // as typed (formatted)
  expiry: string;
  cvv: string;
  amount: string;
  currency: Currency;
}

export type FieldName = 'name' | 'number' | 'expiry' | 'cvv' | 'amount';
