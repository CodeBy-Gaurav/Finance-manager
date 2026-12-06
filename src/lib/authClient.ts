import {createAuthClient} from 'better-auth/react';

/**
 * Session bearer token kept strictly in JS memory (never localStorage/sessionStorage).
 * Works alongside Better Auth's HttpOnly; Secure; SameSite=None; Partitioned cookie so
 * sign-in persists even in cross-site iframes or browsers that block third-party cookies.
 */
let inMemoryAuthToken: string | null = null;

export function getInMemoryAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function setInMemoryAuthToken(token: string | null | undefined): void {
  inMemoryAuthToken = token && token.trim() ? token.trim() : null;
}

export function clearInMemoryAuthToken(): void {
  inMemoryAuthToken = null;
}

async function authFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const response = await fetch(input, {
    ...init,
    headers,
    credentials: 'include',
  });

  const rotatedToken = response.headers.get('set-auth-token');
  if (rotatedToken) {
    setInMemoryAuthToken(rotatedToken);
  }

  return response;
}

export const authClient = createAuthClient({
  baseURL: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
  fetchOptions: {
    credentials: 'include',
    customFetchImpl: authFetch,
  },
});

export const {useSession, signIn, signUp, signOut} = authClient;
