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

export class ApiError extends Error {
  code: string;
  details?: Record<string, unknown>;

  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.code = code;
    this.details = details;
  }
}
