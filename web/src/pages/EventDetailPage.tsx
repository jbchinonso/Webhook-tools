import { ArrowLeft, List, RefreshCw, Repeat, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { Badge, toneForStatus } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import type { DeliveryAttemptResponse, EventResponse } from '../types';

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

  if (loading) {
    return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-gray-500 dark:text-gray-400">Loading…</div>;
  }
  if (error || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-red-600 dark:text-red-400">
        {error ?? 'not found'}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link
        to={`/endpoints/${event.endpoint_id}`}
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
      >
        <ArrowLeft size={14} />
        Back to endpoint
      </Link>

      <div className="mt-3 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
            {event.method} event
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {new Date(event.received_at).toLocaleString()} · from {event.source_ip}
          </p>
        </div>
        <Button variant="secondary" icon={<Repeat size={15} />} onClick={handleReplay} disabled={replaying}>
          {replaying ? 'Replaying…' : 'Replay'}
        </Button>
      </div>
      {replayError && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{replayError}</p>}

      <div className="mt-8">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Headers</h2>
        <Card className="mt-3 divide-y divide-gray-200 text-sm dark:divide-gray-800">
          {Object.entries(event.headers).map(([key, values]) => (
            <div key={key} className="flex gap-2 px-4 py-2">
              <span className="font-mono text-gray-500 dark:text-gray-400">{key}:</span>
              <span className="font-mono text-gray-900 dark:text-gray-100">{values.join(', ')}</span>
            </div>
          ))}
        </Card>
      </div>

      <div className="mt-8">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Body</h2>
        <pre className="mt-3 overflow-x-auto rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-800 dark:border-gray-800 dark:bg-gray-900/60 dark:text-gray-200">
          {event.body}
        </pre>
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
            <Send size={15} />
            Delivery attempts
          </h2>
          <Button variant="ghost" icon={<RefreshCw size={14} />} onClick={loadDeliveries} className="px-2 py-1 text-xs">
            Refresh
          </Button>
        </div>

        {deliveries.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              icon={<List size={28} />}
              title="No delivery attempts yet"
              description="Either no destinations are configured, or forwarding hasn't finished — retries can take a few seconds."
            />
          </div>
        ) : (
          <Card className="mt-3 divide-y divide-gray-200 text-sm dark:divide-gray-800">
            {deliveries.map((d) => (
              <div key={d.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <span className="font-mono text-gray-500 dark:text-gray-400">attempt {d.attempt_number}</span>{' '}
                  <span className="text-gray-900 dark:text-gray-100">
                    {d.response_status ? `→ ${d.response_status}` : d.error ?? ''}
                  </span>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {new Date(d.attempted_at).toLocaleString()}
                  </p>
                </div>
                <Badge tone={toneForStatus(d.status)}>{d.status}</Badge>
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}
