// Mirrors internal/modules/webhooks/signature.go's computeSignature:
// lowercase hex HMAC-SHA256 of the raw body bytes, keyed by the secret.
//
// Callers must pass the exact same string that gets sent as the request
// body — no JSON re-serialization in between, or the signature won't match
// what the backend computes over the raw bytes it reads off the wire.
export async function computeSignature(secret: string, rawBody: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
