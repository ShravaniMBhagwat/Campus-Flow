import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import {
  createAdminCategoryRequest,
  createAdminDocumentRequest,
  fetchAdminAuditLogsRequest,
  fetchAdminDocumentsRequest,
  fetchAdminLocationsRequest,
  fetchAdminManageCategoriesRequest,
  fetchAdminManageStagesRequest,
  updateAdminCategoryDocumentsRequest,
  updateAdminCategoryRequest,
  updateAdminDocumentRequest,
  updateAdminStageLocationRequest,
  updateAdminStageRequest,
  updateDepartmentPhoneRequest,
  updateGlobalPhoneRequest,
} from "../lib/api.js";
import { formatIstDateTime } from "../lib/staffFormatters.js";
import { useAdminPolling } from "./useAdminPolling.js";

const AUDIT_PAGE_SIZE = 20;

export function useAdminSettings({ pausePolling = false } = {}) {
  const { token, user } = useAuth();
  const isAdminAuthenticated = Boolean(token && user && user.role === "ADMIN");

  const [stages, setStages] = useState([]);
  const [locationsData, setLocationsData] = useState({
    departments: [],
    departmentSpecificStages: [],
    stageLocations: [],
    globalCoordinatorPhone: "To be confirmed",
  });
  const [categories, setCategories] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [auditRows, setAuditRows] = useState([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const hasLoadedRef = useRef(false);
  const controllerRef = useRef(null);
  const seqRef = useRef(0);

  useEffect(() => {
    if (!isAdminAuthenticated) {
      controllerRef.current?.abort();
      hasLoadedRef.current = false;
      setStages([]);
      setLocationsData({
        departments: [],
        departmentSpecificStages: [],
        stageLocations: [],
        globalCoordinatorPhone: "To be confirmed",
      });
      setCategories([]);
      setDocuments([]);
      setAuditRows([]);
      setAuditTotal(0);
      setError("");
      setForbidden(false);
      setReconnecting(false);
      setLoading(false);
    }
  }, [isAdminAuthenticated]);

  const loadAll = useCallback(
    async ({ background = false } = {}) => {
      if (!isAdminAuthenticated) return false;

      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      const seq = ++seqRef.current;

      if (!background && !hasLoadedRef.current) {
        setLoading(true);
      }
      if (!background) {
        setError("");
        setForbidden(false);
      }

      try {
        const [stagesRes, locRes, catRes, docRes, auditRes] = await Promise.all([
          fetchAdminManageStagesRequest({ signal: controller.signal }),
          fetchAdminLocationsRequest({ signal: controller.signal }),
          fetchAdminManageCategoriesRequest({ signal: controller.signal }),
          fetchAdminDocumentsRequest({ signal: controller.signal }),
          fetchAdminAuditLogsRequest({
            page: auditPage,
            pageSize: AUDIT_PAGE_SIZE,
            signal: controller.signal,
          }),
        ]);

        if (seq !== seqRef.current) return true;

        hasLoadedRef.current = true;
        setStages(Array.isArray(stagesRes?.stages) ? stagesRes.stages : []);
        setLocationsData({
          departments: Array.isArray(locRes?.departments) ? locRes.departments : [],
          departmentSpecificStages: Array.isArray(locRes?.departmentSpecificStages)
            ? locRes.departmentSpecificStages
            : [],
          stageLocations: Array.isArray(locRes?.stageLocations)
            ? locRes.stageLocations
            : [],
          globalCoordinatorPhone: locRes?.globalCoordinatorPhone || "To be confirmed",
        });
        setCategories(Array.isArray(catRes?.categories) ? catRes.categories : []);
        setDocuments(Array.isArray(docRes?.documents) ? docRes.documents : []);
        setAuditRows(Array.isArray(auditRes?.rows) ? auditRes.rows : []);
        setAuditTotal(Number(auditRes?.total || 0));
        setError("");
        setForbidden(false);
        setReconnecting(false);
        return true;
      } catch (err) {
        if (err?.name === "AbortError" || seq !== seqRef.current) {
          return true;
        }
        if (err?.status === 401) {
          setStages([]);
          return false;
        }
        if (err?.status === 403) {
          setForbidden(true);
          setError(
            err?.message ||
              "You do not have administrator access to manage settings.",
          );
          setReconnecting(false);
          return false;
        }
        if (hasLoadedRef.current) {
          setReconnecting(true);
        } else {
          setError(err?.message || "Could not load configuration settings.");
        }
        return true;
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
        }
      }
    },
    [isAdminAuthenticated, auditPage],
  );

  useEffect(() => {
    if (!isAdminAuthenticated) return undefined;
    loadAll({ background: false });
    return () => controllerRef.current?.abort();
  }, [isAdminAuthenticated, loadAll]);

  useAdminPolling({
    enabled: isAdminAuthenticated && !forbidden && !pausePolling,
    intervalMs: 30000,
    onPoll: () => loadAll({ background: true }),
  });

  const runMutation = useCallback(
    async (fn, fallbackMsg) => {
      setSaving(true);
      try {
        const res = await fn();
        await loadAll({ background: true });
        return { ok: true, data: res };
      } catch (err) {
        return {
          ok: false,
          code: err?.code,
          message: err?.message || fallbackMsg,
        };
      } finally {
        setSaving(false);
      }
    },
    [loadAll],
  );

  const formattedAuditRows = useMemo(
    () =>
      auditRows.map((entry) => ({
        ...entry,
        timeLabel: formatIstDateTime(entry.createdAt),
        performedByName: entry.performedBy?.name || "Admin",
      })),
    [auditRows],
  );

  const auditTotalPages = Math.max(1, Math.ceil(auditTotal / AUDIT_PAGE_SIZE));

  return {
    stages,
    locationsData,
    categories,
    documents,
    auditRows: formattedAuditRows,
    auditTotal,
    auditPage,
    auditPageSize: AUDIT_PAGE_SIZE,
    auditTotalPages,
    setAuditPage,
    loading,
    saving,
    error,
    forbidden,
    reconnecting,
    retry: () => {
      hasLoadedRef.current = false;
      loadAll({ background: false });
    },
    updateStage: (stageId, payload) =>
      runMutation(
        () => updateAdminStageRequest(stageId, payload),
        "Could not update stage.",
      ),
    updateDepartmentLocationAndPhone: async ({
      departmentId,
      coordinatorPhone,
      stageUpdates,
    }) =>
      runMutation(async () => {
        await updateDepartmentPhoneRequest(departmentId, coordinatorPhone);
        for (const item of stageUpdates) {
          await updateAdminStageLocationRequest(item);
        }
      }, "Could not update department settings."),
    updateGlobalPhone: (value) =>
      runMutation(
        () => updateGlobalPhoneRequest(value),
        "Could not update fallback coordinator phone.",
      ),
    createCategory: (name) =>
      runMutation(
        () => createAdminCategoryRequest(name),
        "Could not create category.",
      ),
    updateCategory: (categoryId, payload) =>
      runMutation(
        () => updateAdminCategoryRequest(categoryId, payload),
        "Could not update category.",
      ),
    createDocument: (payload) =>
      runMutation(
        () => createAdminDocumentRequest(payload),
        "Could not create document item.",
      ),
    updateDocument: (documentId, payload) =>
      runMutation(
        () => updateAdminDocumentRequest(documentId, payload),
        "Could not update document item.",
      ),
    updateCategoryDocuments: (categoryId, items) =>
      runMutation(
        () => updateAdminCategoryDocumentsRequest(categoryId, items),
        "Could not update category checklist mappings.",
      ),
  };
}
