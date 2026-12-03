/** 백엔드 호출 공통 모듈 */

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

/** VITE_USE_MOCK=false 로 두면 실제 백엔드를 호출합니다. 기본값은 목업입니다. */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

const TOKEN_KEY = 'chainone.accessToken';

export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token: string) => sessionStorage.setItem(TOKEN_KEY, token),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: unknown;

  constructor(message: string, status: number, code?: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include',
    });
  } catch {
    throw new ApiError('서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.', 0, 'NETWORK');
  }

  const text = await res.text();
  const data = text ? safeJson(text) : undefined;

  if (!res.ok) {
    const d = (data ?? {}) as { message?: string; code?: string };
    throw new ApiError(d.message ?? '요청을 처리하지 못했습니다.', res.status, d.code, data);
  }
  return data as T;
}

/** 백엔드 공통 응답 틀: { isSuccess, code, message, result, error } */
interface ApiEnvelope<T> {
  isSuccess: boolean;
  code: string;
  message: string;
  result: T;
  error?: unknown;
}

/**
 * 실제 백엔드 호출. 공통 응답 틀에서 result만 꺼내 돌려줍니다.
 * path는 '/api/v1' 뒤부터 적습니다. 예: api('GET', '/companies/orders')
 */
export async function api<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const envelope = await request<ApiEnvelope<T> | undefined>(method, `/api/v1${path}`, body);
  if (envelope && typeof envelope === 'object' && envelope.isSuccess === false) {
    throw new ApiError(
      envelope.message ?? '요청을 처리하지 못했습니다.',
      200,
      envelope.code,
      envelope,
    );
  }
  return (envelope?.result ?? undefined) as T;
}

/** 쿼리 문자열 만들기. 값이 없는 항목은 뺍니다. 배열은 같은 이름으로 여러 번 넣습니다. */
export function qs(
  params: Record<string, string | number | boolean | string[] | undefined | null>,
): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => sp.append(key, v));
    else sp.set(key, String(value));
  }
  const text = sp.toString();
  return text ? `?${text}` : '';
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** 목업 응답에 약간의 지연을 줘서 로딩 상태를 확인할 수 있게 합니다. */
export function mockDelay<T>(value: T, ms = 300): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms));
}
