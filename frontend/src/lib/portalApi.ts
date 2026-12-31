import { apiFetch, apiFetchRequired } from "./api";

const TOKEN_KEY = "sg_portal_token";

/** Guests have a portal token; people with accounts use their normal session. */
export const setPortalToken = (token: string | null): void => {
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
};

export const getPortalToken = (): string | null =>
  sessionStorage.getItem(TOKEN_KEY);

interface PortalOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
}

const withPortal = (options: PortalOptions) => {
  const token = getPortalToken();
  const headers: Record<string, string> = {};

  if (token) headers["X-Portal-Token"] = token;

  return { ...options, headers, skipTenantHeader: true };
};

export const portalFetch = <T>(path: string, options: PortalOptions = {}) =>
  apiFetchRequired<T>(`/api/portal/${path}`, withPortal(options));

export const portalSend = (path: string, options: PortalOptions) =>
  apiFetch<unknown>(`/api/portal/${path}`, withPortal(options));
