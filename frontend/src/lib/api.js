const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export const TOKEN_STORAGE_KEY = "cf_auth_token";
// Separate sessionStorage key keeps student sessions isolated from staff/admin logins
// while clearing automatically when the browser tab closes on shared campus kiosks.
export const STUDENT_TOKEN_STORAGE_KEY = "cf_student_token";

export class ApiError extends Error {
  constructor(
    message,
    { status = 0, code = "UNKNOWN_ERROR", minutesRemaining = null } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.minutesRemaining = minutesRemaining;
  }
}

let unauthorizedHandler = null;
let studentUnauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function setStudentUnauthorizedHandler(handler) {
  studentUnauthorizedHandler = handler;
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

export function getStoredStudentToken() {
  try {
    return sessionStorage.getItem(STUDENT_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredStudentToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(STUDENT_TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(STUDENT_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota/access errors in restricted contexts.
  }
}

function getRouteScope(path) {
  const cleanPath = String(path || "").split("?")[0];
  if (cleanPath === "/api/health") return "public";
  if (cleanPath === "/api/auth/login" || cleanPath === "/api/student/enter") {
    return "public";
  }
  if (cleanPath.startsWith("/api/student/")) return "student";
  if (
    cleanPath.startsWith("/api/auth/") ||
    cleanPath.startsWith("/api/staff/") ||
    cleanPath.startsWith("/api/admin/") ||
    cleanPath.startsWith("/api/dev-test/")
  ) {
    return "staff";
  }
  return "public";
}

export async function apiFetch(path, options = {}) {
  if (!API_BASE_URL) {
    throw new ApiError("VITE_API_URL is not configured", {
      status: 0,
      code: "CONFIG_ERROR",
    });
  }

  const { skipAuthRedirect = false, headers: customHeaders, ...fetchOptions } = options;
  const routeScope = getRouteScope(path);
  const token =
    routeScope === "student"
      ? getStoredStudentToken()
      : routeScope === "staff"
        ? getStoredToken()
        : null;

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
  } catch (err) {
    if (err?.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      "Can't reach the server. Check your connection and try again.",
      { status: 0, code: "NETWORK_ERROR" },
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect) {
      if (routeScope === "student") {
        setStoredStudentToken(null);
        studentUnauthorizedHandler?.();
      } else if (routeScope === "staff") {
        setStoredToken(null);
        unauthorizedHandler?.();
      }
    }

    throw new ApiError(
      data?.error?.message || `Request failed (${response.status})`,
      {
        status: response.status,
        code: data?.error?.code || "REQUEST_FAILED",
        minutesRemaining: data?.error?.minutesRemaining ?? null,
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

export function enterStudentRequest(capNumber, mobileLast4) {
  return apiFetch("/api/student/enter", {
    method: "POST",
    body: JSON.stringify({ capNumber, mobileLast4 }),
    skipAuthRedirect: true,
  });
}

export function fetchStudentJourneyRequest({ signal } = {}) {
  return apiFetch("/api/student/journey", { signal });
}
