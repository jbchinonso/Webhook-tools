export interface Envelope<T> {
  data?: T;
  error?: { code: string; message: string; details?: Record<string, unknown> };
  meta?: { request_id?: string; page?: number; per_page?: number; total?: number };
}

export interface EndpointResponse {
  id: string;
  name: string;
  slug: string;
  status: string;
  owner_id?: string | null;
  created_at: string;
  updated_at: string;
}

// Mirrors Go's http.Header JSON shape: map[string][]string.
export interface EventResponse {
  id: string;
  endpoint_id: string;
  method: string;
  headers: Record<string, string[]>;
  body: string;
  source_ip: string;
  received_at: string;
}

export interface CreateEndpointInput {
  name: string;
  secret?: string;
}

export interface DestinationResponse {
  id: string;
  endpoint_id: string;
  target_url: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface CreateDestinationInput {
  target_url: string;
  secret?: string;
}

export interface DeliveryAttemptResponse {
  id: string;
  event_id: string;
  destination_id: string;
  attempt_number: number;
  status: string;
  response_status?: number;
  error?: string;
  attempted_at: string;
}

export interface UserResponse {
  id: string;
  email: string;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  user: UserResponse;
}

export interface RegisterInput {
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export class ApiError extends Error {
  code: string;
  details?: Record<string, unknown>;

  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.code = code;
    this.details = details;
  }
}
