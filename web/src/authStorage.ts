// Tiny storage layer shared by auth.tsx (the React context) and
// api/client.ts (which needs the token for the Authorization header without
// creating a circular import between the two).
import type { UserResponse } from './types';

const STORAGE_KEY = 'webhook_auth';

export interface StoredAuth {
  token: string;
  user: UserResponse;
}

export function loadStoredAuth(): StoredAuth | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredAuth;
  } catch {
    return null;
  }
}

export function saveStoredAuth(auth: StoredAuth) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
}

export function clearStoredAuth() {
  localStorage.removeItem(STORAGE_KEY);
}
