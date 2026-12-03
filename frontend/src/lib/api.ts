const TENANT_STORAGE_KEY = "sg_active_tenant_slug";
const SESSION_TOKEN_KEY = "sg_session_token";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function getCookie(name: string): string | null {
  if (typeof document === "undefined" || !document.cookie) return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

export const getStoredTenantSlug = (): string | null =>
  localStorage.getItem(TENANT_STORAGE_KEY);

export const setStoredTenantSlug = (slug: string | null): void => {
  if (slug) {
    localStorage.setItem(TENANT_STORAGE_KEY, slug);
  } else {
    localStorage.removeItem(TENANT_STORAGE_KEY);
  }
};

export function getSessionToken(): string | null {
  return sessionStorage.getItem(SESSION_TOKEN_KEY);
}

export function setSessionToken(token: string | null): void {
  if (token) {
    sessionStorage.setItem(SESSION_TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  tenantSlug?: string | null;
  skipTenantHeader?: boolean;
}

const pendingGetRequests = new Map<string, Promise<unknown>>();

export async function apiFetch<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T | null> {
  const {
    body = null,
    tenantSlug,
    skipTenantHeader,
    headers: customHeaders,
    ...rest
  } = options;

  const method = (rest.method ?? "GET").toUpperCase();
  const headers = new Headers(customHeaders);

  const sessionToken = getSessionToken();
  if (sessionToken && !headers.has("X-Session-Token")) {
    headers.set("X-Session-Token", sessionToken);
  }

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  const isFormData = "FormData" in globalThis && body instanceof FormData;
  if (body !== null && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!skipTenantHeader) {
    const activeSlug = Object.prototype.hasOwnProperty.call(
      options,
      "tenantSlug",
    )
      ? tenantSlug
      : getStoredTenantSlug();
    const resolvedSlug = activeSlug ?? null;

    if (resolvedSlug && !headers.has("X-Tenant-Slug")) {
      headers.set("X-Tenant-Slug", resolvedSlug);
    }
  }

  if (UNSAFE_METHODS.has(method) && !headers.has("X-CSRFToken")) {
    const csrfToken = getCookie("csrftoken");
    if (csrfToken) {
      headers.set("X-CSRFToken", csrfToken);
    }
  }

  const requestHeaders: [string, string][] = [];
  headers.forEach((value, name) => requestHeaders.push([name, value]));
  requestHeaders.sort(([a], [b]) => a.localeCompare(b));

  const getRequestKey =
    method === "GET" ? JSON.stringify([method, path, requestHeaders]) : null;

  if (getRequestKey) {
    const pendingRequest = pendingGetRequests.get(getRequestKey);
    if (pendingRequest) {
      return pendingRequest as Promise<T | null>;
    }
  }

  const request = (async () => {
    const response = await fetch(path, {
      ...rest,
      method,
      credentials: "include",
      headers,
      body:
        body === null
          ? null
          : isFormData
            ? (body as FormData)
            : JSON.stringify(body),
    });

    if (response.status === 204) {
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const message =
        (typeof payload === "object" &&
          payload !== null &&
          ("detail" in payload
            ? String((payload as { detail: unknown }).detail)
            : "message" in payload
              ? String((payload as { message: unknown }).message)
              : null)) ||
        `Request failed with status ${response.status}`;

      throw new ApiError(message, response.status, payload);
    }

    return payload as T;
  })();

  if (getRequestKey) {
    pendingGetRequests.set(getRequestKey, request);
  }

  try {
    return await request;
  } finally {
    if (getRequestKey && pendingGetRequests.get(getRequestKey) === request) {
      pendingGetRequests.delete(getRequestKey);
    }
  }
}

export async function apiFetchRequired<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const payload = await apiFetch<T>(path, options);
  if (payload === null) {
    throw new Error("Expected a response body from the server.");
  }
  return payload;
}
