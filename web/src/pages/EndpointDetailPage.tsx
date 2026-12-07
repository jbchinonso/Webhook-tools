import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, BASE_URL } from '../api/client';
import { CopyButton } from '../components/CopyButton';
import { computeSignature } from '../lib/signature';
import { secretStorageKey } from './EndpointsPage';
import type { DestinationResponse, EndpointResponse, EventResponse } from '../types';

export function EndpointDetailPage() {
  const { id } = useParams<{ id: string }>();
  const endpointId = id!;

  const [endpoint, setEndpoint] = useState<EndpointResponse | null>(null);
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [destinations, setDestinations] = useState<DestinationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showSendForm, setShowSendForm] = useState(false);
  const [body, setBody] = useState('{\n  "hello": "world"\n}');
  const [secret, setSecret] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState(false);

  const [targetUrl, setTargetUrl] = useState('');
  const [destinationSecret, setDestinationSecret] = useState('');
  const [creatingDestination, setCreatingDestination] = useState(false);
  const [destinationError, setDestinationError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [e, evs, dests] = await Promise.all([
        api.getEndpoint(endpointId),
        api.listEndpointEvents(endpointId),
        api.listDestinations(endpointId),
      ]);
      setEndpoint(e);
      setEvents(evs);
      setDestinations(dests);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to load endpoint');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateDestination(e: React.FormEvent) {
    e.preventDefault();
    setCreatingDestination(true);
    setDestinationError(null);
    try {
      await api.createDestination(endpointId, {
        target_url: targetUrl,
        secret: destinationSecret.trim() === '' ? undefined : destinationSecret,
      });
      setTargetUrl('');
      setDestinationSecret('');
      setDestinations(await api.listDestinations(endpointId));
    } catch (err) {
      setDestinationError(err instanceof Error ? err.message : 'failed to create destination');
    } finally {
      setCreatingDestination(false);
    }
  }

  useEffect(() => {
    load();
    setSecret(localStorage.getItem(secretStorageKey(endpointId)) ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpointId]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setSendError(null);
    setSendSuccess(false);
    try {
      const signature = secret.trim() !== '' ? await computeSignature(secret, body) : undefined;
      await api.sendTestWebhook(endpoint!.slug, body, signature);
      setSendSuccess(true);
      const evs = await api.listEndpointEvents(endpointId);
      setEvents(evs);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'failed to send test webhook');
    } finally {
      setSending(false);
    }
  }

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-gray-500">Loading…</div>;
  if (error || !endpoint) {
    return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-red-600">{error ?? 'not found'}</div>;
  }

  const captureUrl = `${BASE_URL}/hooks/${endpoint.slug}`;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link to="/" className="text-sm text-gray-500 hover:underline">
        ← All endpoints
      </Link>

      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-gray-900">{endpoint.name}</h1>
        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{endpoint.status}</span>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
        <code className="flex-1 overflow-x-auto text-sm text-gray-800">{captureUrl}</code>
        <CopyButton value={captureUrl} />
      </div>

      <div className="mt-6">
        <button
          type="button"
          onClick={() => setShowSendForm((v) => !v)}
          className="rounded bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700"
        >
          {showSendForm ? 'Hide test webhook form' : 'Send test webhook'}
        </button>

        {showSendForm && (
          <form onSubmit={handleSend} className="mt-4 flex flex-col gap-3 rounded-lg border border-gray-200 p-4">
            <label className="text-sm font-medium text-gray-900">
              Body (JSON)
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={5}
                className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="text-sm font-medium text-gray-900">
              Secret (optional — signs the request if set)
              <input
                type="text"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 text-sm"
              />
            </label>
            {sendError && <p className="text-sm text-red-600">{sendError}</p>}
            {sendSuccess && <p className="text-sm text-green-600">Sent.</p>}
            <button
              type="submit"
              disabled={sending}
              className="self-start rounded bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50"
            >
              {sending ? 'Sending…' : 'Send'}
            </button>
          </form>
        )}
      </div>

      <h2 className="mt-8 text-sm font-medium text-gray-900">Destinations</h2>
      <p className="mt-1 text-sm text-gray-500">
        Every captured event is automatically forwarded to each active destination below.
      </p>
      {destinations.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">No destinations yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-200 rounded-lg border border-gray-200">
          {destinations.map((d) => (
            <li key={d.id} className="flex items-center justify-between px-4 py-3">
              <code className="overflow-x-auto text-sm text-gray-800">{d.target_url}</code>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{d.status}</span>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={handleCreateDestination} className="mt-4 flex flex-col gap-3 rounded-lg border border-gray-200 p-4">
        <h3 className="text-sm font-medium text-gray-900">Add destination</h3>
        <input
          type="url"
          required
          placeholder="https://example.com/webhook-receiver"
          value={targetUrl}
          onChange={(e) => setTargetUrl(e.target.value)}
          className="rounded border border-gray-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Secret (optional, min 16 chars — signs forwarded requests)"
          value={destinationSecret}
          onChange={(e) => setDestinationSecret(e.target.value)}
          className="rounded border border-gray-300 px-3 py-2 text-sm"
        />
        {destinationError && <p className="text-sm text-red-600">{destinationError}</p>}
        <button
          type="submit"
          disabled={creatingDestination}
          className="self-start rounded bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50"
        >
          {creatingDestination ? 'Adding…' : 'Add destination'}
        </button>
      </form>

      <h2 className="mt-8 text-sm font-medium text-gray-900">Captured events</h2>
      {events.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">No events captured yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-200 rounded-lg border border-gray-200">
          {events.map((ev) => (
            <li key={ev.id}>
              <Link to={`/events/${ev.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-gray-50">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {ev.method} · {ev.source_ip}
                  </p>
                  <p className="text-xs text-gray-500">{new Date(ev.received_at).toLocaleString()}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
