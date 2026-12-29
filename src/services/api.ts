const API_BASE = '/api';
const FINANCE_PATH = `${API_BASE}/financeManager`;
const FINANCE_V2_PATH = `${API_BASE}/finance`;
const AUTH_PATH = `${API_BASE}/auth`;
const MATCHMAKING_PATH = `${API_BASE}/matchmaking`;
const TASKS_PATH = `${API_BASE}/tasks`;

interface RequestOptions extends RequestInit {
  token?: string;
}

let onUnauthorized: (() => void) | null = null;

export const TOKEN_KEY = 'auth_token';

function getStoredToken(): string | undefined {
  return localStorage.getItem(TOKEN_KEY) ?? undefined;
}

/** Envia o token da sessão quando a chamada não informou um explicitamente. */
function withSession(options: RequestOptions): RequestOptions {
  return { ...options, token: options.token ?? getStoredToken() };
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function request<T>(
  url: string,
  options: RequestOptions = {}
): Promise<T> {
  const { token, ...fetchOptions } = options;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(url, {
    ...fetchOptions,
    headers,
  });

  if (!response.ok) {
    if (response.status === 401 && token && onUnauthorized) {
      onUnauthorized();
    }
    const errorData = await response.json().catch(() => ({}));
    // rust-api responde RFC 7807 (`detail`); `message` fica pelo financeManager legado.
    throw new ApiError(response.status, errorData.message || errorData.detail || `API Error: ${response.status}`);
  }

  // DELETEs do rust-api respondem 200/204 sem corpo.
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  return request<T>(`${FINANCE_PATH}${endpoint}`, withSession(options));
}

export async function authRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  return request<T>(`${AUTH_PATH}${endpoint}`, options);
}

export async function matchmakingRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  return request<T>(`${MATCHMAKING_PATH}${endpoint}`, options);
}

/** Módulo `finance` do rust-api (sucessor do financeManager). */
export async function financeRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  return request<T>(`${FINANCE_V2_PATH}${endpoint}`, withSession(options));
}

export async function tasksRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  return request<T>(`${TASKS_PATH}${endpoint}`, withSession(options));
}
