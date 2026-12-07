import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { DeliveryAttemptResponse, EventResponse } from '../types';

function statusBadgeClass(status: string) {
  return status === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700';
}

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [event, setEvent] = useState<EventResponse | null>(null);
  const [deliveries, setDeliveries] = useState<DeliveryAttemptResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [replaying, setReplaying] = useState(false);
  const [replayError, setReplayError] = useState<string | null>(null);

  function loadDeliveries() {
    api.listEventDeliveries(id!).then(setDeliveries).catch(() => {});
  }

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getEvent(id!)
      .then(setEvent)
      .catch((err) => setError(err instanceof Error ? err.message : 'failed to load event'))
      .finally(() => setLoading(false));
    loadDeliveries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleReplay() {
    setReplaying(true);
    setReplayError(null);
    try {
      const replayed = await api.replayEvent(id!);
      navigate(`/events/${replayed.id}`);
    } catch (err) {
      setReplayError(err instanceof Error ? err.message : 'failed to replay event');
    } finally {
      setReplaying(false);
    }
  }

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-gray-500">Loading…</div>;
  if (error || !event) {
    return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-red-600">{error ?? 'not found'}</div>;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link to={`/endpoints/${event.endpoint_id}`} className="text-sm text-gray-500 hover:underline">
        ← Back to endpoint
      </Link>

      <div className="mt-2 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{event.method} event</h1>
          <p className="mt-1 text-sm text-gray-500">
            {new Date(event.received_at).toLocaleString()} · from {event.source_ip}
          </p>
        </div>
        <button
          type="button"
          onClick={handleReplay}
          disabled={replaying}
          className="rounded bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50"
        >
          {replaying ? 'Replaying…' : 'Replay'}
        </button>
      </div>
      {replayError && <p className="mt-2 text-sm text-red-600">{replayError}</p>}

      <h2 className="mt-6 text-sm font-medium text-gray-900">Headers</h2>
      <ul className="mt-2 divide-y divide-gray-200 rounded-lg border border-gray-200 text-sm">
        {Object.entries(event.headers).map(([key, values]) => (
          <li key={key} className="flex gap-2 px-3 py-2">
            <span className="font-mono text-gray-500">{key}:</span>
            <span className="font-mono text-gray-900">{values.join(', ')}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 text-sm font-medium text-gray-900">Body</h2>
      <pre className="mt-2 overflow-x-auto rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-800">
        {event.body}
      </pre>

      <div className="mt-6 flex items-center justify-between">
        <h2 className="text-sm font-medium text-gray-900">Delivery attempts</h2>
        <button type="button" onClick={loadDeliveries} className="text-sm text-gray-500 hover:underline">
          Refresh
        </button>
      </div>
      {deliveries.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">
          No delivery attempts yet — either no destinations are configured, or forwarding hasn't finished (retries
          can take a few seconds).
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-200 rounded-lg border border-gray-200 text-sm">
          {deliveries.map((d) => (
            <li key={d.id} className="flex items-center justify-between px-3 py-2">
              <div>
                <span className="font-mono text-gray-500">attempt {d.attempt_number}</span>{' '}
                <span className="text-gray-900">
                  {d.response_status ? `→ ${d.response_status}` : (d.error ?? '')}
                </span>
                <p className="text-xs text-gray-500">{new Date(d.attempted_at).toLocaleString()}</p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-xs ${statusBadgeClass(d.status)}`}>{d.status}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
