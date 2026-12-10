import { API_KEY, getApiUrl } from '@/utils/api-config';

import { ALLOWED_USER_TYPES, type AgentSession } from './session';

const ORGANIZATION_ID = '67fe35f25e42152fb5185a5e';

async function call(query: string, variables: Record<string, unknown>, token?: string) {
  let response: Response;
  try {
    response = await fetch(getApiUrl(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
        'x-organization-id': ORGANIZATION_ID,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ query, variables }),
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || body.errors?.length) {
    const message = body?.errors?.[0]?.message ?? '';
    throw Object.assign(new Error(message || 'Request failed'), { fromServer: true });
  }
  return body.data;
}

const LOGIN = `
  mutation Login($input: LoginInput!) {
    login(input: $input) { token refreshToken user { _id email userType } }
  }
`;

/** Sign in with the same email and password as the dashboard. */
export async function login(email: string, password: string): Promise<AgentSession> {
  let data;
  try {
    data = await call(LOGIN, { input: { email: email.trim(), password } });
  } catch (error: any) {
    if (error?.fromServer) throw new Error('Incorrect email or password.');
    throw error;
  }
  const result = data?.login;
  if (!result?.token || !result?.user?._id) throw new Error('Incorrect email or password.');
  if (!ALLOWED_USER_TYPES.includes(result.user.userType)) {
    throw new Error('This account cannot use the Clinician Agent.');
  }
  return {
    token: result.token,
    refreshToken: result.refreshToken ?? '',
    user: { _id: result.user._id, email: result.user.email ?? email.trim(), userType: result.user.userType },
  };
}

/** A new access token from a refresh token, or null when it can no longer be renewed. */
export async function refreshAccessToken(refreshToken: string): Promise<string | null> {
  try {
    const data = await call('mutation Refresh($token: String!) { refreshToken(token: $token) }', { token: refreshToken });
    return typeof data?.refreshToken === 'string' ? data.refreshToken : null;
  } catch {
    return null;
  }
}

/** Ends the server session. The sign-out still happens here if this fails. */
export async function logoutRequest(token: string): Promise<void> {
  try {
    await call('mutation Logout { logout { _id isActive } }', {}, token);
  } catch {
    /* best effort */
  }
}
