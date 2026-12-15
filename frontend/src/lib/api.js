const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export const TOKEN_STORAGE_KEY = "cf_auth_token";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "UNKNOWN_ERROR" } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getStoredToken() {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota/access errors in restricted contexts.
  }
}

export async function apiFetch(path, options = {}) {
  if (!API_BASE_URL) {
    throw new ApiError("VITE_API_URL is not configured", {
      status: 0,
      code: "CONFIG_ERROR",
    });
  }

  const { skipAuthRedirect = false, headers: customHeaders, ...fetchOptions } = options;
  const token = getStoredToken();

  const headers = {
    "Content-Type": "application/json",
    ...customHeaders,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new ApiError(
      "Can't reach the server. Check your connection and try again.",
      { status: 0, code: "NETWORK_ERROR" },
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect) {
      setStoredToken(null);
      unauthorizedHandler?.();
    }

    throw new ApiError(
      data?.error?.message || `Request failed (${response.status})`,
      {
        status: response.status,
        code: data?.error?.code || "REQUEST_FAILED",
      },
    );
  }

  return data;
}

export function getHealth() {
  return apiFetch("/api/health", { skipAuthRedirect: true });
}

export function loginRequest(email, password) {
  return apiFetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    skipAuthRedirect: true,
  });
}

export function fetchCurrentUser() {
  return apiFetch("/api/auth/me");
}
