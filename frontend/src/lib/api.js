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
    cleanPath.startsWith("/api/admin/")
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

  const isFormData =
    typeof FormData !== "undefined" && fetchOptions.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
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

export function fetchStaffStagesRequest({ signal } = {}) {
  return apiFetch("/api/staff/stages", { signal });
}

export function fetchStaffDepartmentsRequest({ signal } = {}) {
  return apiFetch("/api/staff/departments", { signal });
}

export function fetchStaffQueueRequest({
  stageId,
  tab = "waiting",
  search = "",
  departmentId = "all",
  sort = "oldest",
  page = 1,
  pageSize = 10,
  signal,
}) {
  const params = new URLSearchParams();
  params.set("tab", tab);
  params.set("page", String(page));
  params.set("pageSize", String(pageSize));
  if (sort) {
    params.set("sort", sort);
  }
  const trimmedSearch = String(search || "").trim();
  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }
  if (departmentId && departmentId !== "all") {
    params.set("departmentId", String(departmentId));
  }
  return apiFetch(
    `/api/staff/stages/${encodeURIComponent(stageId)}/students?${params.toString()}`,
    { signal },
  );
}

export function fetchStaffJourneyRequest(trackingId, { signal } = {}) {
  return apiFetch(
    `/api/staff/journeys/${encodeURIComponent(String(trackingId || "").trim().toUpperCase())}`,
    { signal },
  );
}

export function fetchStaffCategoriesRequest({ signal } = {}) {
  return apiFetch("/api/staff/categories", { signal });
}

export function completeStaffStageRequest({
  trackingId,
  stageId,
  referenceNumber,
}) {
  const body = {};
  if (referenceNumber !== undefined && referenceNumber !== null) {
    // Trim whitespace without altering case so receipt identifiers remain exact.
    body.referenceNumber = String(referenceNumber).trim();
  }
  return apiFetch(
    `/api/staff/journeys/${encodeURIComponent(String(trackingId || "").trim().toUpperCase())}/stages/${encodeURIComponent(stageId)}/complete`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
}

export function correctStaffStageRequest({ trackingId, stageId, reason }) {
  return apiFetch(
    `/api/staff/journeys/${encodeURIComponent(String(trackingId || "").trim().toUpperCase())}/stages/${encodeURIComponent(stageId)}/correct`,
    {
      method: "POST",
      body: JSON.stringify({ reason: String(reason || "").trim() }),
    },
  );
}

export function updateJourneyCategoryRequest({ trackingId, categoryId }) {
  return apiFetch(
    `/api/staff/journeys/${encodeURIComponent(String(trackingId || "").trim().toUpperCase())}/category`,
    {
      method: "PATCH",
      body: JSON.stringify({ categoryId: Number(categoryId) }),
    },
  );
}

export function fetchStaffFeeCategoriesRequest({ signal } = {}) {
  return apiFetch("/api/staff/fee-categories", { signal });
}

export function updateJourneyFeeCategoryRequest({ trackingId, feeCategoryId }) {
  return apiFetch(
    `/api/staff/journeys/${encodeURIComponent(String(trackingId || "").trim().toUpperCase())}/fee-category`,
    {
      method: "PATCH",
      body: JSON.stringify({ feeCategoryId: Number(feeCategoryId) }),
    },
  );
}

export function submitStage3DocumentsRequest({ trackingId, categoryId, items }) {
  return apiFetch(
    `/api/staff/journeys/${encodeURIComponent(String(trackingId || "").trim().toUpperCase())}/document-submission`,
    {
      method: "POST",
      body: JSON.stringify({
        categoryId: Number(categoryId),
        items: (items || []).map((item) => ({
          documentId: Number(item.documentId),
          submitted: Boolean(item.submitted),
          copyType: item.submitted ? item.copyType : null,
        })),
      }),
    },
  );
}

export function fetchAdminOverviewRequest({ signal } = {}) {
  return apiFetch("/api/admin/overview", { signal });
}

export function fetchAdminStaffReportRequest({ signal } = {}) {
  return apiFetch("/api/admin/staff-report", { signal });
}

export function fetchAdminDepartmentsRequest({ signal } = {}) {
  return apiFetch("/api/admin/departments", { signal });
}

export function fetchAdminCategoriesRequest({ signal } = {}) {
  return apiFetch("/api/admin/categories", { signal });
}

export function fetchAdminStudentsRequest({
  search = "",
  departmentId = "",
  categoryId = "",
  status = "",
  stageOrder = "",
  sort = "trackingId",
  page = 1,
  pageSize = 10,
  signal,
} = {}) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("pageSize", String(pageSize));
  if (sort) params.set("sort", sort);
  const trimmedSearch = String(search || "").trim();
  if (trimmedSearch) params.set("search", trimmedSearch);
  if (departmentId) params.set("departmentId", String(departmentId));
  if (categoryId) params.set("categoryId", String(categoryId));
  if (status) params.set("status", status);
  if (stageOrder) params.set("stageOrder", String(stageOrder));
  return apiFetch(`/api/admin/students?${params.toString()}`, { signal });
}

export async function exportAdminStudentsCsvRequest({
  search = "",
  departmentId = "",
  categoryId = "",
  status = "",
  stageOrder = "",
  sort = "trackingId",
} = {}) {
  if (!API_BASE_URL) {
    throw new ApiError("VITE_API_URL is not configured", {
      status: 0,
      code: "CONFIG_ERROR",
    });
  }

  const params = new URLSearchParams();
  if (sort) params.set("sort", sort);
  const trimmedSearch = String(search || "").trim();
  if (trimmedSearch) params.set("search", trimmedSearch);
  if (departmentId) params.set("departmentId", String(departmentId));
  if (categoryId) params.set("categoryId", String(categoryId));
  if (status) params.set("status", status);
  if (stageOrder) params.set("stageOrder", String(stageOrder));

  const token = getStoredToken();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/students/export?${params.toString()}`, {
      headers,
    });
  } catch {
    throw new ApiError(
      "Can't reach the server. Check your connection and try again.",
      { status: 0, code: "NETWORK_ERROR" },
    );
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    if (response.status === 401) {
      setStoredToken(null);
      unauthorizedHandler?.();
    }
    throw new ApiError(
      data?.error?.message || `Export failed (${response.status})`,
      {
        status: response.status,
        code: data?.error?.code || "REQUEST_FAILED",
      },
    );
  }

  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const match = /filename="([^"]+)"/.exec(disposition);
  return {
    blob,
    filename: match ? match[1] : "campus-flow-students.csv",
  };
}

export function fetchAdminJourneyRequest(trackingId, { signal } = {}) {
  return apiFetch(
    `/api/admin/journeys/${encodeURIComponent(String(trackingId || "").trim().toUpperCase())}`,
    { signal },
  );
}

export function fetchAdminActivityRequest({
  action = "",
  staffId = "",
  stageOrder = "",
  from = "",
  to = "",
  correctionsOnly = false,
  page = 1,
  pageSize = 20,
  signal,
} = {}) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("pageSize", String(pageSize));
  if (correctionsOnly) {
    params.set("correctionsOnly", "true");
  } else if (action) {
    params.set("action", action);
  }
  if (staffId) params.set("staffId", String(staffId));
  if (stageOrder) params.set("stageOrder", String(stageOrder));
  // Plain YYYY-MM-DD strings only; never convert through Date.toISOString().
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  return apiFetch(`/api/admin/activity?${params.toString()}`, { signal });
}

export function fetchAdminStaffListRequest({ signal } = {}) {
  return apiFetch("/api/admin/staff", { signal });
}

export function createAdminStaffRequest(payload) {
  return apiFetch("/api/admin/staff", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAdminStaffRequest(userId, payload) {
  return apiFetch(`/api/admin/staff/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function resetAdminStaffPasswordRequest(userId, password) {
  return apiFetch(
    `/api/admin/staff/${encodeURIComponent(userId)}/reset-password`,
    {
      method: "POST",
      body: JSON.stringify({ password }),
    },
  );
}

export function updateAdminStaffStatusRequest(userId, isActive) {
  return apiFetch(`/api/admin/staff/${encodeURIComponent(userId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
}

export function fetchAdminManageStagesRequest({ signal } = {}) {
  return apiFetch("/api/admin/stages", { signal });
}

export function updateAdminStageRequest(stageId, payload) {
  return apiFetch(`/api/admin/stages/${encodeURIComponent(stageId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function fetchAdminLocationsRequest({ signal } = {}) {
  return apiFetch("/api/admin/locations", { signal });
}

export function updateAdminStageLocationRequest(payload) {
  return apiFetch("/api/admin/stage-locations", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function updateDepartmentPhoneRequest(departmentId, coordinatorPhone) {
  return apiFetch(
    `/api/admin/departments/${encodeURIComponent(departmentId)}/coordinator-phone`,
    {
      method: "PATCH",
      body: JSON.stringify({ coordinatorPhone }),
    },
  );
}

export function updateGlobalPhoneRequest(value) {
  return apiFetch("/api/admin/settings/coordinator-phone", {
    method: "PATCH",
    body: JSON.stringify({ value }),
  });
}

export function fetchAdminManageCategoriesRequest({ signal } = {}) {
  return apiFetch("/api/admin/manage/categories", { signal });
}

export function createAdminCategoryRequest(name) {
  return apiFetch("/api/admin/categories", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export function updateAdminCategoryRequest(categoryId, payload) {
  return apiFetch(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function fetchAdminDocumentsRequest({ signal } = {}) {
  return apiFetch("/api/admin/documents", { signal });
}

export function createAdminDocumentRequest(payload) {
  return apiFetch("/api/admin/documents", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAdminDocumentRequest(documentId, payload) {
  return apiFetch(`/api/admin/documents/${encodeURIComponent(documentId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function updateAdminCategoryDocumentsRequest(categoryId, items) {
  return apiFetch(
    `/api/admin/categories/${encodeURIComponent(categoryId)}/documents`,
    {
      method: "PUT",
      body: JSON.stringify({ items }),
    },
  );
}

export function fetchAdminAuditLogsRequest({ page = 1, pageSize = 20, signal } = {}) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("pageSize", String(pageSize));
  return apiFetch(`/api/admin/audit-logs?${params.toString()}`, { signal });
}

export function previewStudentImportRequest(file) {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch("/api/admin/students/import/preview", {
    method: "POST",
    body: formData,
  });
}

export function confirmStudentImportRequest(file) {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch("/api/admin/students/import", {
    method: "POST",
    body: formData,
  });
}

export function unlockAdminStudentRequest(studentId) {
  return apiFetch(`/api/admin/students/${encodeURIComponent(studentId)}/unlock`, {
    method: "POST",
  });
}
