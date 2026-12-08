import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { api } from '../api/client';
import type { EndpointResponse } from '../types';

function secretStorageKey(endpointId: string) {
  return `webhook_secret:${endpointId}`;
}

export function EndpointsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [endpoints, setEndpoints] = useState<EndpointResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [secret, setSecret] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  async function loadEndpoints() {
    setLoading(true);
    setError(null);
    try {
      setEndpoints(await api.listEndpoints());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to load endpoints');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Listing requires login (always scoped to the caller's own endpoints)
    // — don't even attempt the call while logged out, it would just 401.
    if (user) {
      loadEndpoints();
    } else {
      setEndpoints([]);
    }
  }, [user]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const endpoint = await api.createEndpoint({
        name,
        secret: secret.trim() === '' ? undefined : secret,
      });
      if (secret.trim() !== '') {
        localStorage.setItem(secretStorageKey(endpoint.id), secret);
      }
      navigate(`/endpoints/${endpoint.id}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'failed to create endpoint');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold text-gray-900">Webhook Endpoints</h1>
      <p className="mt-1 text-sm text-gray-500">
        Create an endpoint to get a capture URL, then point a third-party system at it — no account needed.
        Save the link: without logging in, you won't be able to find it again from a list.
      </p>

      <form onSubmit={handleCreate} className="mt-6 flex flex-col gap-3 rounded-lg border border-gray-200 p-4">
        <h2 className="text-sm font-medium text-gray-900">New endpoint</h2>
        <input
          type="text"
          required
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded border border-gray-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Secret (optional, min 16 chars — enables signature verification)"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          className="rounded border border-gray-300 px-3 py-2 text-sm"
        />
        {createError && <p className="text-sm text-red-600">{createError}</p>}
        <button
          type="submit"
          disabled={creating}
          className="self-start rounded bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50"
        >
          {creating ? 'Creating…' : 'Create endpoint'}
        </button>
      </form>

      <div className="mt-8">
        <h2 className="text-sm font-medium text-gray-900">Your endpoints</h2>
        {!user ? (
          <p className="mt-2 text-sm text-gray-500">
            <Link to="/login" className="text-gray-900 hover:underline">
              Log in
            </Link>{' '}
            to see the endpoints you've created.
          </p>
        ) : (
          <>
            {loading && <p className="mt-2 text-sm text-gray-500">Loading…</p>}
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            {!loading && !error && endpoints.length === 0 && (
              <p className="mt-2 text-sm text-gray-500">No endpoints yet.</p>
            )}
            <ul className="mt-2 divide-y divide-gray-200 rounded-lg border border-gray-200">
              {endpoints.map((e) => (
                <li key={e.id}>
                  <Link
                    to={`/endpoints/${e.id}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-gray-50"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900">{e.name}</p>
                      <p className="text-xs text-gray-500">/hooks/{e.slug}</p>
                    </div>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{e.status}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

export { secretStorageKey };
