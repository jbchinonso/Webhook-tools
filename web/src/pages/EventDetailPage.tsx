import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { EventResponse } from '../types';

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<EventResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getEvent(id!)
      .then(setEvent)
      .catch((err) => setError(err instanceof Error ? err.message : 'failed to load event'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-gray-500">Loading…</div>;
  if (error || !event) {
    return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-red-600">{error ?? 'not found'}</div>;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link to={`/endpoints/${event.endpoint_id}`} className="text-sm text-gray-500 hover:underline">
        ← Back to endpoint
      </Link>

      <h1 className="mt-2 text-2xl font-semibold text-gray-900">
        {event.method} event
      </h1>
      <p className="mt-1 text-sm text-gray-500">
        {new Date(event.received_at).toLocaleString()} · from {event.source_ip}
      </p>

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
    </div>
  );
}
