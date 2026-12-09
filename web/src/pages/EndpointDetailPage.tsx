import { ArrowLeft, Inbox, Plus, Radio, Send, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, BASE_URL } from '../api/client';
import { CopyButton } from '../components/CopyButton';
import { Badge, toneForStatus } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input, Label, Textarea } from '../components/ui/Input';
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

  // Listens for newly captured events as they happen, on top of the
  // one-time historical fetch above. The dedupe-by-id guard covers the
  // small race between that fetch and this stream connecting.
  useEffect(() => {
    const source = new EventSource(`${BASE_URL}/api/v1/webhooks/endpoints/${endpointId}/events/stream`);
    source.onmessage = (e) => {
      const newEvent: EventResponse = JSON.parse(e.data);
      setEvents((prev) => (prev.some((ev) => ev.id === newEvent.id) ? prev : [newEvent, ...prev]));
    };
    return () => source.close();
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

  if (loading) {
    return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-gray-500 dark:text-gray-400">Loading…</div>;
  }
  if (error || !endpoint) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-red-600 dark:text-red-400">
        {error ?? 'not found'}
      </div>
    );
  }

  const captureUrl = `${BASE_URL}/hooks/${endpoint.slug}`;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
      >
        <ArrowLeft size={14} />
        All endpoints
      </Link>

      <div className="mt-3 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">{endpoint.name}</h1>
        <Badge tone={toneForStatus(endpoint.status)}>{endpoint.status}</Badge>
      </div>

      <Card className="mt-4 flex items-center gap-2 bg-gray-50 px-3 py-2.5 dark:bg-gray-900/60">
        <code className="flex-1 overflow-x-auto text-sm text-gray-800 dark:text-gray-200">{captureUrl}</code>
        <CopyButton value={captureUrl} />
      </Card>

      <div className="mt-6">
        <Button
          variant="secondary"
          icon={<Send size={15} />}
          onClick={() => setShowSendForm((v) => !v)}
        >
          {showSendForm ? 'Hide test webhook form' : 'Send test webhook'}
        </Button>

        {showSendForm && (
          <Card className="mt-4 p-5">
            <form onSubmit={handleSend} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="send-body">Body (JSON)</Label>
                <Textarea
                  id="send-body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={5}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="send-secret">Secret (optional — signs the request if set)</Label>
                <Input id="send-secret" type="text" value={secret} onChange={(e) => setSecret(e.target.value)} />
              </div>
              {sendError && <p className="text-sm text-red-600 dark:text-red-400">{sendError}</p>}
              {sendSuccess && <p className="text-sm text-green-600 dark:text-green-400">Sent.</p>}
              <Button type="submit" disabled={sending} icon={<Send size={15} />} className="self-start">
                {sending ? 'Sending…' : 'Send'}
              </Button>
            </form>
          </Card>
        )}
      </div>

      <div className="mt-8">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
          <Target size={15} />
          Destinations
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Every captured event is automatically forwarded to each active destination below.
        </p>

        {destinations.length === 0 ? (
          <div className="mt-3">
            <EmptyState icon={<Target size={28} />} title="No destinations yet" />
          </div>
        ) : (
          <Card className="mt-3 divide-y divide-gray-200 dark:divide-gray-800">
            {destinations.map((d) => (
              <div key={d.id} className="flex items-center justify-between px-4 py-3">
                <code className="overflow-x-auto text-sm text-gray-800 dark:text-gray-200">{d.target_url}</code>
                <Badge tone={toneForStatus(d.status)}>{d.status}</Badge>
              </div>
            ))}
          </Card>
        )}

        <Card className="mt-4 p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Add destination</h3>
          <form onSubmit={handleCreateDestination} className="mt-3 flex flex-col gap-3">
            <Input
              type="url"
              required
              placeholder="https://example.com/webhook-receiver"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
            />
            <Input
              type="text"
              placeholder="Secret (optional, min 16 chars — signs forwarded requests)"
              value={destinationSecret}
              onChange={(e) => setDestinationSecret(e.target.value)}
            />
            {destinationError && <p className="text-sm text-red-600 dark:text-red-400">{destinationError}</p>}
            <Button type="submit" disabled={creatingDestination} icon={<Plus size={15} />} className="self-start">
              {creatingDestination ? 'Adding…' : 'Add destination'}
            </Button>
          </form>
        </Card>
      </div>

      <div className="mt-8">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
          <Radio size={15} />
          Captured events
          <span className="ml-1 inline-flex items-center gap-1 text-xs font-normal text-green-600 dark:text-green-400">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-500" />
            Live
          </span>
        </h2>
        {events.length === 0 ? (
          <div className="mt-3">
            <EmptyState icon={<Inbox size={28} />} title="No events captured yet" />
          </div>
        ) : (
          <Card className="mt-3 divide-y divide-gray-200 dark:divide-gray-800">
            {events.map((ev) => (
              <Link
                key={ev.id}
                to={`/events/${ev.id}`}
                className="flex items-center justify-between px-4 py-3 first:rounded-t-xl last:rounded-b-xl hover:bg-gray-50 dark:hover:bg-gray-800/60"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                    {ev.method} · {ev.source_ip}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {new Date(ev.received_at).toLocaleString()}
                  </p>
                </div>
              </Link>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}
