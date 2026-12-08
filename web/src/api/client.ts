import { loadStoredAuth } from '../authStorage';
import {
  ApiError,
  type CreateDestinationInput,
  type CreateEndpointInput,
  type DeliveryAttemptResponse,
  type DestinationResponse,
  type EndpointResponse,
  type Envelope,
  type EventResponse,
  type LoginInput,
  type RegisterInput,
  type TokenResponse,
  type UserResponse,
} from '../types';

const BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = loadStoredAuth()?.token;
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const body = (await res.json()) as Envelope<T>;

  if (!res.ok || body.error) {
    throw new ApiError(
      body.error?.code ?? 'unknown',
      body.error?.message ?? `request failed (${res.status})`,
      body.error?.details,
    );
  }

  return body.data as T;
}

export const api = {
  register: (input: RegisterInput) =>
    request<TokenResponse>('/api/v1/auth/register', { method: 'POST', body: JSON.stringify(input) }),

  login: (input: LoginInput) =>
    request<TokenResponse>('/api/v1/auth/login', { method: 'POST', body: JSON.stringify(input) }),

  logout: () => request<void>('/api/v1/auth/logout', { method: 'POST' }),

  me: () => request<UserResponse>('/api/v1/auth/me'),

  listEndpoints: () => request<EndpointResponse[]>('/api/v1/webhooks/endpoints'),

  createEndpoint: (input: CreateEndpointInput) =>
    request<EndpointResponse>('/api/v1/webhooks/endpoints', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getEndpoint: (id: string) => request<EndpointResponse>(`/api/v1/webhooks/endpoints/${id}`),

  listEndpointEvents: (endpointId: string) =>
    request<EventResponse[]>(`/api/v1/webhooks/endpoints/${endpointId}/events`),

  getEvent: (id: string) => request<EventResponse>(`/api/v1/webhooks/events/${id}`),

  replayEvent: (id: string) =>
    request<EventResponse>(`/api/v1/webhooks/events/${id}/replay`, { method: 'POST' }),

  createDestination: (endpointId: string, input: CreateDestinationInput) =>
    request<DestinationResponse>(`/api/v1/webhooks/endpoints/${endpointId}/destinations`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  listDestinations: (endpointId: string) =>
    request<DestinationResponse[]>(`/api/v1/webhooks/endpoints/${endpointId}/destinations`),

  listEventDeliveries: (eventId: string) =>
    request<DeliveryAttemptResponse[]>(`/api/v1/webhooks/events/${eventId}/deliveries`),

  // Sends a test delivery straight at the capture URL (unversioned, not
  // under /api/v1). Success is a bare 204 with no body — do not try to
  // parse one.
  sendTestWebhook: async (slug: string, rawBody: string, signatureHeader?: string): Promise<void> => {
    const res = await fetch(`${BASE_URL}/hooks/${slug}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(signatureHeader ? { 'X-Webhook-Signature': signatureHeader } : {}),
      },
      body: rawBody,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new ApiError(body?.error?.code ?? 'unknown', body?.error?.message ?? `send failed (${res.status})`);
    }
  },
};

export { BASE_URL };
