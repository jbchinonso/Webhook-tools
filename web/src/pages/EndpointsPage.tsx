import { Inbox, Link as LinkIcon, LogIn, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { Badge, toneForStatus } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input, Label } from '../components/ui/Input';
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
      <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
        Webhook Endpoints
      </h1>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Create an endpoint to get a capture URL, then point a third-party system at it — no account needed.
        Save the link: without logging in, you won't be able to find it again from a list.
      </p>

      <Card className="mt-6 p-5">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">New endpoint</h2>
        <form onSubmit={handleCreate} className="mt-3 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="endpoint-name">Name</Label>
            <Input
              id="endpoint-name"
              type="text"
              required
              placeholder="e.g. Stripe webhooks"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="endpoint-secret">Secret (optional)</Label>
            <Input
              id="endpoint-secret"
              type="text"
              placeholder="Min 16 characters — enables signature verification"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
            />
          </div>
          {createError && <p className="text-sm text-red-600 dark:text-red-400">{createError}</p>}
          <Button type="submit" disabled={creating} icon={<Plus size={16} />} className="self-start">
            {creating ? 'Creating…' : 'Create endpoint'}
          </Button>
        </form>
      </Card>

      <div className="mt-8">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Your endpoints</h2>
        {!user ? (
          <div className="mt-3">
            <EmptyState
              icon={<LogIn size={28} />}
              title="Log in to see your endpoints"
              description="Endpoints you create while logged out can still be used — just not listed here."
            />
            <Link to="/login">
              <Button variant="secondary" className="mt-3">
                Log in
              </Button>
            </Link>
          </div>
        ) : (
          <div className="mt-3">
            {loading && <p className="text-sm text-gray-500 dark:text-gray-400">Loading…</p>}
            {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
            {!loading && !error && endpoints.length === 0 && (
              <EmptyState icon={<Inbox size={28} />} title="No endpoints yet" description="Create one above to get started." />
            )}
            {endpoints.length > 0 && (
              <Card className="divide-y divide-gray-200 dark:divide-gray-800">
                {endpoints.map((e) => (
                  <Link
                    key={e.id}
                    to={`/endpoints/${e.id}`}
                    className="flex items-center justify-between px-4 py-3 first:rounded-t-xl last:rounded-b-xl hover:bg-gray-50 dark:hover:bg-gray-800/60"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{e.name}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                        <LinkIcon size={12} />
                        /hooks/{e.slug}
                      </p>
                    </div>
                    <Badge tone={toneForStatus(e.status)}>{e.status}</Badge>
                  </Link>
                ))}
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export { secretStorageKey };
