import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileText,
  ListChecks,
  Lock,
  MapPin,
  Phone,
  Plus,
  Power,
  SlidersHorizontal,
} from "lucide-react";
import { useState } from "react";
import { Alert } from "../ui/Alert.jsx";
import { Button } from "../ui/Button.jsx";
import { DataTable } from "../ui/DataTable.jsx";
import { ErrorState } from "../ui/ErrorState.jsx";
import { ModalDialog } from "../ui/ModalDialog.jsx";
import { MonoTag } from "../ui/MonoTag.jsx";
import { PageHeader } from "../ui/PageHeader.jsx";
import { SectionTitle } from "../ui/SectionTitle.jsx";
import { SegmentedControl } from "../ui/SegmentedControl.jsx";
import { Select } from "../ui/Select.jsx";
import { Skeleton } from "../ui/Skeleton.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";
import { TextField } from "../ui/TextField.jsx";
import { formatDepartmentLabel } from "../../lib/staffFormatters.js";

const SETTINGS_TABS = [
  { value: "stages", label: "Stages" },
  { value: "locations", label: "Locations & Phones" },
  { value: "checklists", label: "Categories & Checklists" },
  { value: "audit", label: "Change Log" },
];

export function AdminSettingsView({
  stages = [],
  locationsData,
  categories = [],
  documents = [],
  auditRows = [],
  auditTotal = 0,
  auditPage = 1,
  auditPageSize = 20,
  auditTotalPages = 1,
  onAuditPageChange,
  loading = false,
  saving = false,
  error = "",
  forbidden = false,
  reconnecting = false,
  onRetry,
  onEditingChange,
  onUpdateStage,
  onUpdateDepartment,
  onUpdateGlobalPhone,
  onCreateCategory,
  onUpdateCategory,
  onCreateDocument,
  onUpdateDocument,
  onUpdateCategoryDocuments,
}) {
  const [activeTab, setActiveTab] = useState("stages");
  const [docKindFilter, setDocKindFilter] = useState("ALL");
  const [modal, setModal] = useState(null);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  // Draft form fields used inside active modal only (never overwritten by background polling)
  const [stageDraft, setStageDraft] = useState({});
  const [deptDraft, setDeptDraft] = useState({});
  const [globalPhoneDraft, setGlobalPhoneDraft] = useState("");
  const [categoryNameDraft, setCategoryNameDraft] = useState("");
  const [docDraft, setDocDraft] = useState({});
  const [checklistLinksDraft, setChecklistLinksDraft] = useState({});

  function closeModal() {
    if (saving) return;
    setModal(null);
    setFormError("");
    setFieldErrors({});
    onEditingChange?.(false);
  }

  function openStageEdit(stage) {
    setStageDraft({
      name: stage.name || "",
      defaultLocation: stage.defaultLocation || "",
      instructions: stage.instructions || "",
      requiresReference: Boolean(stage.requiresReference),
      referenceLabel: stage.referenceLabel || "",
    });
    setFormError("");
    setFieldErrors({});
    setModal({ type: "stage", stage });
    onEditingChange?.(true);
  }

  function openGlobalPhoneEdit() {
    setGlobalPhoneDraft(locationsData?.globalCoordinatorPhone || "To be confirmed");
    setFormError("");
    setFieldErrors({});
    setModal({ type: "globalPhone" });
    onEditingChange?.(true);
  }

  function openDeptEdit(dept) {
    const locMap = {};
    for (const st of locationsData?.departmentSpecificStages || []) {
      const existing = (locationsData?.stageLocations || []).find(
        (sl) => sl.departmentId === dept.id && sl.stageId === st.id,
      );
      locMap[st.id] = existing?.text || "To be confirmed";
    }
    setDeptDraft({
      coordinatorPhone: dept.coordinatorPhone || "",
      stageLocations: locMap,
    });
    setFormError("");
    setFieldErrors({});
    setModal({ type: "department", dept });
    onEditingChange?.(true);
  }

  function openCategoryCreate() {
    setCategoryNameDraft("");
    setFormError("");
    setFieldErrors({});
    setModal({ type: "categoryCreate" });
    onEditingChange?.(true);
  }

  function openCategoryRename(category) {
    setCategoryNameDraft(category.name || "");
    setFormError("");
    setFieldErrors({});
    setModal({ type: "categoryRename", category });
    onEditingChange?.(true);
  }

  function openCategoryStatusConfirm(category) {
    setFormError("");
    setModal({
      type: "categoryStatus",
      category,
      nextActive: !category.isActive,
    });
    onEditingChange?.(true);
  }

  function openCategoryChecklist(category) {
    const initialMap = {};
    for (const link of category.documents || []) {
      initialMap[link.documentId] = {
        selected: true,
        overrideMode:
          link.isConditionalOverride === true
            ? "true"
            : link.isConditionalOverride === false
              ? "false"
              : "default",
        noteOverride: link.noteOverride || "",
      };
    }
    setChecklistLinksDraft(initialMap);
    setFormError("");
    setModal({ type: "categoryChecklist", category });
    onEditingChange?.(true);
  }

  function openDocumentCreate() {
    const nextOrder =
      documents.reduce((max, d) => Math.max(max, Number(d.sortOrder || 0)), 0) +
      1;
    setDocDraft({
      name: "",
      kind: "ADMISSION",
      appliesToAll: false,
      isConditional: false,
      note: "",
      sortOrder: String(nextOrder),
    });
    setFormError("");
    setFieldErrors({});
    setModal({ type: "docCreate" });
    onEditingChange?.(true);
  }

  function openDocumentEdit(doc) {
    setDocDraft({
      name: doc.name || "",
      kind: doc.kind || "ADMISSION",
      appliesToAll: Boolean(doc.appliesToAll),
      isConditional: Boolean(doc.isConditional),
      note: doc.note || "",
      sortOrder: String(doc.sortOrder || 1),
    });
    setFormError("");
    setFieldErrors({});
    setModal({ type: "docEdit", doc });
    onEditingChange?.(true);
  }

  function openDocumentStatusConfirm(doc) {
    setFormError("");
    setModal({
      type: "docStatus",
      doc,
      nextActive: !doc.isActive,
    });
    onEditingChange?.(true);
  }

  // Form submit handlers
  async function handleStageSubmit(e) {
    e.preventDefault();
    if (saving || !modal?.stage) return;
    const errs = {};
    if (stageDraft.name.trim().length < 2) {
      errs.name = "Stage name must be at least 2 characters.";
    }
    const effectiveReqRef =
      modal.stage.order === 8 ? true : Boolean(stageDraft.requiresReference);
    if (effectiveReqRef && !stageDraft.referenceLabel.trim()) {
      errs.referenceLabel = "Reference label is required.";
    }
    setFieldErrors(errs);
    setFormError("");
    if (Object.keys(errs).length > 0) return;

    const res = await onUpdateStage(modal.stage.id, {
      name: stageDraft.name.trim(),
      defaultLocation: stageDraft.defaultLocation.trim() || null,
      instructions: stageDraft.instructions.trim() || null,
      requiresReference: effectiveReqRef,
      referenceLabel: effectiveReqRef ? stageDraft.referenceLabel.trim() : null,
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setModal(null);
    onEditingChange?.(false);
  }

  async function handleGlobalPhoneSubmit(e) {
    e.preventDefault();
    if (saving) return;
    if (!globalPhoneDraft.trim()) {
      setFieldErrors({ value: "Enter a fallback phone number or 'To be confirmed'." });
      return;
    }
    const res = await onUpdateGlobalPhone(globalPhoneDraft.trim());
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setModal(null);
    onEditingChange?.(false);
  }

  async function handleDeptSubmit(e) {
    e.preventDefault();
    if (saving || !modal?.dept) return;
    const stageUpdates = (locationsData?.departmentSpecificStages || []).map(
      (st) => ({
        stageId: st.id,
        departmentId: modal.dept.id,
        text: (deptDraft.stageLocations?.[st.id] || "").trim() || "To be confirmed",
      }),
    );

    const res = await onUpdateDepartment({
      departmentId: modal.dept.id,
      coordinatorPhone: deptDraft.coordinatorPhone.trim() || null,
      stageUpdates,
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setModal(null);
    onEditingChange?.(false);
  }

  async function handleCategoryNameSubmit(e) {
    e.preventDefault();
    if (saving) return;
    const clean = categoryNameDraft.trim();
    if (!clean) {
      setFieldErrors({ name: "Category name is required." });
      return;
    }
    setFieldErrors({});
    setFormError("");
    const res =
      modal?.type === "categoryCreate"
        ? await onCreateCategory(clean)
        : await onUpdateCategory(modal.category.id, { name: clean });

    if (!res.ok) {
      if (res.code === "CATEGORY_EXISTS") {
        setFieldErrors({ name: res.message });
      } else {
        setFormError(res.message);
      }
      return;
    }
    setModal(null);
    onEditingChange?.(false);
  }

  async function handleCategoryStatusConfirm() {
    if (saving || !modal?.category) return;
    const res = await onUpdateCategory(modal.category.id, {
      isActive: modal.nextActive,
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setModal(null);
    onEditingChange?.(false);
  }

  async function handleChecklistSubmit(e) {
    e.preventDefault();
    if (saving || !modal?.category) return;
    const items = Object.entries(checklistLinksDraft)
      .filter(([, cfg]) => cfg.selected)
      .map(([docIdStr, cfg]) => ({
        documentId: Number(docIdStr),
        isConditionalOverride:
          cfg.overrideMode === "true"
            ? true
            : cfg.overrideMode === "false"
              ? false
              : null,
        noteOverride: cfg.noteOverride.trim() || null,
      }));

    const res = await onUpdateCategoryDocuments(modal.category.id, items);
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setModal(null);
    onEditingChange?.(false);
  }

  async function handleDocSubmit(e) {
    e.preventDefault();
    if (saving) return;
    const errs = {};
    if (!docDraft.name.trim()) errs.name = "Document name is required.";
    const parsedOrder = Number(docDraft.sortOrder);
    if (!Number.isInteger(parsedOrder) || parsedOrder < 1 || parsedOrder > 999) {
      errs.sortOrder = "Enter a sort order from 1 to 999.";
    }
    setFieldErrors(errs);
    setFormError("");
    if (Object.keys(errs).length > 0) return;

    const payload = {
      name: docDraft.name.trim(),
      kind: docDraft.kind,
      appliesToAll: Boolean(docDraft.appliesToAll),
      isConditional: Boolean(docDraft.isConditional),
      note: docDraft.note.trim() || null,
      sortOrder: parsedOrder,
    };

    const res =
      modal?.type === "docCreate"
        ? await onCreateDocument(payload)
        : await onUpdateDocument(modal.doc.id, payload);

    if (!res.ok) {
      if (res.code === "DOCUMENT_EXISTS") {
        setFieldErrors({ name: res.message });
      } else {
        setFormError(res.message);
      }
      return;
    }
    setModal(null);
    onEditingChange?.(false);
  }

  async function handleDocStatusConfirm() {
    if (saving || !modal?.doc) return;
    const res = await onUpdateDocument(modal.doc.id, {
      isActive: modal.nextActive,
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setModal(null);
    onEditingChange?.(false);
  }

  if (forbidden) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Campus Settings"
          description="Stages, department locations, coordinator phones, categories, and document checklists."
        />
        <ErrorState title="Administrator access required" message={error} />
      </div>
    );
  }

  if (loading && stages.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Campus Settings"
          description="Loading campus configuration..."
        />
        <Skeleton className="h-12 w-full rounded-panel" />
        <Skeleton className="h-72 w-full rounded-panel" />
      </div>
    );
  }

  if (error && stages.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Campus Settings" />
        <ErrorState
          title="Could not load settings"
          message={error}
          retryLabel="Try again"
          onRetry={onRetry}
        />
      </div>
    );
  }

  const stageColumns = [
    {
      key: "order",
      label: "Step",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap font-semibold">
          Step {String(row.order).padStart(2, "0")}
        </span>
      ),
    },
    { key: "name", label: "Stage name" },
    {
      key: "defaultLocation",
      label: "Default location",
      render: (row) => (
        <span className="text-xs text-ink">
          {row.isDepartmentSpecific
            ? "Per department (Locations tab)"
            : row.defaultLocation || "—"}
        </span>
      ),
    },
    {
      key: "requiresReference",
      label: "Receipt / Ref",
      render: (row) =>
        row.requiresReference ? (
          <div className="space-y-0.5">
            <MonoTag variant="info">
              {row.order === 8 ? "REQUIRED (LOCKED)" : "REQUIRED"}
            </MonoTag>
            {row.referenceLabel && (
              <p className="text-xs text-muted">{row.referenceLabel}</p>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted">Not required</span>
        ),
    },
    {
      key: "actions",
      label: "Action",
      align: "right",
      render: (row) => (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => openStageEdit(row)}
        >
          <Edit3 size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Edit</span>
        </Button>
      ),
    },
  ];

  const deptSpecificStages = locationsData?.departmentSpecificStages || [];
  const locationMap = new Map(
    (locationsData?.stageLocations || []).map((sl) => [
      `${sl.departmentId}:${sl.stageId}`,
      sl.text,
    ]),
  );

  const deptColumns = [
    {
      key: "name",
      label: "Department",
      render: (row) => (
        <p className="font-medium text-ink">
          {formatDepartmentLabel(row.name, row.code)}
        </p>
      ),
    },
    {
      key: "coordinatorPhone",
      label: "Coordinator phone",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">
          {row.coordinatorPhone || "Uses global fallback"}
        </span>
      ),
    },
    ...deptSpecificStages.map((st) => ({
      key: `stage_${st.id}`,
      label: `Step ${st.order} location`,
      render: (row) => (
        <span className="text-xs text-ink">
          {locationMap.get(`${row.id}:${st.id}`) || "To be confirmed"}
        </span>
      ),
    })),
    {
      key: "actions",
      label: "Action",
      align: "right",
      render: (row) => (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => openDeptEdit(row)}
        >
          <Edit3 size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Edit</span>
        </Button>
      ),
    },
  ];

  const categoryColumns = [
    { key: "name", label: "Category" },
    {
      key: "studentCount",
      label: "Students",
      mono: true,
      align: "right",
    },
    {
      key: "isActive",
      label: "Status",
      render: (row) =>
        row.isActive ? (
          <StatusBadge variant="done" label="Active" />
        ) : (
          <StatusBadge variant="locked" label="Inactive" />
        ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => openCategoryRename(row)}
          >
            <Edit3 size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Rename</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => openCategoryChecklist(row)}
          >
            <ListChecks size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Checklist</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={row.isActive ? "ghost" : "secondary"}
            onClick={() => openCategoryStatusConfirm(row)}
          >
            <Power size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{row.isActive ? "Deactivate" : "Activate"}</span>
          </Button>
        </div>
      ),
    },
  ];

  const filteredDocuments = documents.filter(
    (doc) => docKindFilter === "ALL" || doc.kind === docKindFilter,
  );

  const documentColumns = [
    {
      key: "sortOrder",
      label: "Order",
      mono: true,
    },
    {
      key: "name",
      label: "Document",
      render: (row) => (
        <div className="space-y-0.5">
          <p className="font-medium text-ink">{row.name}</p>
          {row.note && <p className="text-xs text-muted">{row.note}</p>}
        </div>
      ),
    },
    {
      key: "kind",
      label: "Kind",
      render: (row) => (
        <MonoTag variant={row.kind === "SCHOLARSHIP" ? "info" : "neutral"}>
          {row.kind}
        </MonoTag>
      ),
    },
    {
      key: "appliesToAll",
      label: "Scope",
      render: (row) => (
        <span className="text-xs text-ink">
          {row.appliesToAll ? "Common (all)" : "Category-linked"}
        </span>
      ),
    },
    {
      key: "isConditional",
      label: "Condition",
      render: (row) =>
        row.isConditional ? (
          <MonoTag variant="neutral">If applicable</MonoTag>
        ) : (
          <span className="text-xs text-ink">Required</span>
        ),
    },
    {
      key: "isActive",
      label: "Status",
      render: (row) =>
        row.isActive ? (
          <StatusBadge variant="done" label="Active" />
        ) : (
          <StatusBadge variant="locked" label="Inactive" />
        ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => openDocumentEdit(row)}
          >
            <Edit3 size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Edit</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={row.isActive ? "ghost" : "secondary"}
            onClick={() => openDocumentStatusConfirm(row)}
          >
            <Power size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{row.isActive ? "Deactivate" : "Activate"}</span>
          </Button>
        </div>
      ),
    },
  ];

  const auditColumns = [
    {
      key: "timeLabel",
      label: "Time (IST)",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">{row.timeLabel}</span>
      ),
    },
    { key: "performedByName", label: "Admin" },
    {
      key: "action",
      label: "Action",
      render: (row) => <MonoTag variant="info">{row.action}</MonoTag>,
    },
    {
      key: "target",
      label: "Target",
      mono: true,
      render: (row) => (
        <span className="whitespace-nowrap">
          {row.targetType}:{row.targetId}
        </span>
      ),
    },
    { key: "summary", label: "Summary" },
  ];

  const categorySpecificDocs = documents.filter((d) => !d.appliesToAll);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Settings"
        description="Manage stage names, department locations, coordinator phones, admission categories, and document checklists."
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <MonoTag variant="live">CONFIGURATION</MonoTag>
            {reconnecting && (
              <MonoTag variant="warn" aria-live="polite">
                Reconnecting...
              </MonoTag>
            )}
          </div>
        }
      />

      <div className="overflow-x-auto pb-1">
        <SegmentedControl
          label="Settings sections"
          options={SETTINGS_TABS}
          value={activeTab}
          onChange={setActiveTab}
        />
      </div>

      {activeTab === "stages" && (
        <section aria-label="Stage configuration" className="space-y-4">
          <SectionTitle
            title="Admission stages (Steps 1–10)"
            description="Edit stage titles, default locations, instructions, and receipt requirements. Stage order is read-only."
          />
          <DataTable
            caption="Campus admission stages configuration"
            columns={stageColumns}
            rows={stages}
            rowKey="id"
            minWidthClass="min-w-[740px]"
          />
        </section>
      )}

      {activeTab === "locations" && (
        <div className="space-y-6">
          <section
            aria-label="Global coordinator phone fallback"
            className="rounded-panel border border-border bg-surface p-5 shadow-card flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Phone size={16} strokeWidth={1.75} className="text-brand" aria-hidden="true" />
                <h2 className="text-base font-semibold text-ink">
                  Global fallback coordinator phone
                </h2>
              </div>
              <p className="text-xs text-muted">
                Used on student journeys when a department-specific coordinator
                phone is not set.
              </p>
              <p className="font-mono text-sm font-medium text-ink pt-1">
                {locationsData?.globalCoordinatorPhone || "To be confirmed"}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={openGlobalPhoneEdit}
            >
              <Edit3 size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Edit fallback</span>
            </Button>
          </section>

          <section aria-label="Department locations and phones" className="space-y-4">
            <SectionTitle
              title="Department locations (Steps 3 & 5) and coordinator phones"
              description="Configure department-specific directions and phone numbers."
            />
            <DataTable
              caption="Department locations and coordinator phones"
              columns={deptColumns}
              rows={locationsData?.departments || []}
              rowKey="id"
              minWidthClass="min-w-[800px]"
            />
          </section>
        </div>
      )}

      {activeTab === "checklists" && (
        <div className="space-y-8">
          <section aria-label="Admission categories" className="space-y-4">
            <SectionTitle
              title="Admission categories"
              description="Deactivate unused categories instead of deleting records so existing student journeys remain intact."
              actions={
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={openCategoryCreate}
                >
                  <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Add category</span>
                </Button>
              }
            />
            <DataTable
              caption="Admission categories"
              columns={categoryColumns}
              rows={categories}
              rowKey="id"
              minWidthClass="min-w-[680px]"
            />
          </section>

          <section aria-label="Document checklist items" className="space-y-4">
            <SectionTitle
              title="Document checklist items"
              description="Common and category-linked documents shown on Step 3 and Step 4 checklists. Deactivate items instead of deleting."
              actions={
                <div className="flex flex-wrap items-center gap-2.5">
                  <Select
                    id="settings-doc-kind-filter"
                    aria-label="Filter documents by kind"
                    value={docKindFilter}
                    onChange={(e) => setDocKindFilter(e.target.value)}
                    options={[
                      { value: "ALL", label: "All kinds" },
                      { value: "ADMISSION", label: "Admission only" },
                      { value: "SCHOLARSHIP", label: "Scholarship only" },
                    ]}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={openDocumentCreate}
                  >
                    <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
                    <span>Add document</span>
                  </Button>
                </div>
              }
            />
            <DataTable
              caption="Document checklist items"
              columns={documentColumns}
              rows={filteredDocuments}
              rowKey="id"
              minWidthClass="min-w-[820px]"
            />
          </section>
        </div>
      )}

      {activeTab === "audit" && (
        <section aria-label="Admin configuration audit log" className="space-y-4">
          <SectionTitle
            title="Admin change log"
            description="Append-only record of staff account and campus settings updates (IST)."
          />
          <DataTable
            caption="Admin management audit logs"
            columns={auditColumns}
            rows={auditRows}
            rowKey="id"
            minWidthClass="min-w-[780px]"
            emptyIcon={SlidersHorizontal}
            emptyTitle="No configuration changes recorded yet"
            emptyDescription="Staff account updates, stage edits, and checklist changes appear here."
          />

          {auditTotal > 0 && (
            <nav
              aria-label="Audit log pagination"
              className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-surface px-4 py-3 shadow-card"
            >
              <p className="font-mono text-xs tabular-nums text-muted">
                Showing{" "}
                <strong className="text-ink">
                  {(auditPage - 1) * auditPageSize + 1}
                </strong>
                –
                <strong className="text-ink">
                  {Math.min(auditTotal, auditPage * auditPageSize)}
                </strong>{" "}
                of <strong className="text-ink">{auditTotal}</strong>
              </p>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={auditPage <= 1}
                  onClick={() => onAuditPageChange(auditPage - 1)}
                >
                  <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <span className="px-2 font-mono text-xs tabular-nums text-ink">
                  Page {auditPage} of {auditTotalPages}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={auditPage >= auditTotalPages}
                  onClick={() => onAuditPageChange(auditPage + 1)}
                >
                  <span>Next</span>
                  <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            </nav>
          )}
        </section>
      )}

      {/* Stage Edit Modal */}
      <ModalDialog
        open={modal?.type === "stage"}
        onClose={closeModal}
        disableClose={saving}
        title={
          modal?.stage ? `Edit Step ${modal.stage.order}` : "Edit stage"
        }
        subtitle="Stage order is fixed and cannot be modified."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleStageSubmit} className="space-y-4" noValidate>
          {formError && <Alert variant="error">{formError}</Alert>}

          <div className="flex items-center justify-between rounded-control border border-border bg-surface-subtle px-3.5 py-2.5 text-xs">
            <span className="font-medium text-muted">Stage order (read-only)</span>
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-ink">
              <Lock size={12} strokeWidth={1.75} aria-hidden="true" />
              Step {modal?.stage?.order}
            </span>
          </div>

          <TextField
            label="Stage name"
            value={stageDraft.name || ""}
            disabled={saving}
            onChange={(e) => {
              setStageDraft((d) => ({ ...d, name: e.target.value }));
              if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
            }}
            error={fieldErrors.name}
          />

          {!modal?.stage?.isDepartmentSpecific && (
            <TextField
              label="Default location"
              value={stageDraft.defaultLocation || ""}
              disabled={saving}
              onChange={(e) =>
                setStageDraft((d) => ({ ...d, defaultLocation: e.target.value }))
              }
              hint="Example: Ground Floor, or Admission Centre, Third Floor"
            />
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="stage-instructions-input"
              className="block text-sm font-medium text-ink"
            >
              Student instructions
            </label>
            <textarea
              id="stage-instructions-input"
              rows={3}
              disabled={saving}
              value={stageDraft.instructions || ""}
              onChange={(e) =>
                setStageDraft((d) => ({ ...d, instructions: e.target.value }))
              }
              className="block w-full rounded-control border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand"
            />
          </div>

          <div className="space-y-2 rounded-control border border-border bg-surface-subtle p-3.5">
            <label className="flex min-h-[44px] items-center gap-3 cursor-pointer text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={
                  modal?.stage?.order === 8
                    ? true
                    : Boolean(stageDraft.requiresReference)
                }
                disabled={saving || modal?.stage?.order === 8}
                onChange={(e) =>
                  setStageDraft((d) => ({
                    ...d,
                    requiresReference: e.target.checked,
                  }))
                }
                className="h-4 w-4 shrink-0 accent-brand"
              />
              <span>Require receipt / reference number at completion</span>
            </label>

            {modal?.stage?.order === 8 && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-current">
                <Lock size={12} strokeWidth={1.75} aria-hidden="true" />
                Locked: Step 8 (DTE Confirmation) receipt requirement stays enabled.
              </p>
            )}

            {(modal?.stage?.order === 8 || stageDraft.requiresReference) && (
              <TextField
                label="Reference field label"
                value={stageDraft.referenceLabel || ""}
                disabled={saving}
                onChange={(e) => {
                  setStageDraft((d) => ({
                    ...d,
                    referenceLabel: e.target.value,
                  }));
                  if (fieldErrors.referenceLabel) {
                    setFieldErrors((p) => ({ ...p, referenceLabel: undefined }));
                  }
                }}
                error={fieldErrors.referenceLabel}
              />
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={closeModal}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save stage
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Global Phone Fallback Modal */}
      <ModalDialog
        open={modal?.type === "globalPhone"}
        onClose={closeModal}
        disableClose={saving}
        title="Edit fallback coordinator phone"
      >
        <form onSubmit={handleGlobalPhoneSubmit} className="space-y-4" noValidate>
          {formError && <Alert variant="error">{formError}</Alert>}
          <TextField
            label="Global coordinator phone"
            value={globalPhoneDraft}
            disabled={saving}
            onChange={(e) => {
              setGlobalPhoneDraft(e.target.value);
              if (fieldErrors.value) setFieldErrors({});
            }}
            error={fieldErrors.value}
          />
          <div className="flex flex-wrap justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={closeModal}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save fallback
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Department Locations & Phone Modal */}
      <ModalDialog
        open={modal?.type === "department"}
        onClose={closeModal}
        disableClose={saving}
        title={modal?.dept?.name || "Department settings"}
        subtitle="Update coordinator phone and locations for Steps 3 and 5."
      >
        <form onSubmit={handleDeptSubmit} className="space-y-4" noValidate>
          {formError && <Alert variant="error">{formError}</Alert>}
          <TextField
            label="Department coordinator phone"
            value={deptDraft.coordinatorPhone || ""}
            disabled={saving}
            onChange={(e) =>
              setDeptDraft((d) => ({ ...d, coordinatorPhone: e.target.value }))
            }
            hint="Leave blank to use the global fallback."
          />

          {(locationsData?.departmentSpecificStages || []).map((st) => (
            <div key={st.id} className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                <MapPin size={13} strokeWidth={1.75} className="text-brand" aria-hidden="true" />
                <span>
                  Step {st.order}: {st.name}
                </span>
              </div>
              <TextField
                label={`Step ${st.order} location`}
                value={deptDraft.stageLocations?.[st.id] || ""}
                disabled={saving}
                onChange={(e) =>
                  setDeptDraft((d) => ({
                    ...d,
                    stageLocations: {
                      ...(d.stageLocations || {}),
                      [st.id]: e.target.value,
                    },
                  }))
                }
              />
            </div>
          ))}

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={closeModal}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save department
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Category Create / Rename Modal */}
      <ModalDialog
        open={modal?.type === "categoryCreate" || modal?.type === "categoryRename"}
        onClose={closeModal}
        disableClose={saving}
        title={
          modal?.type === "categoryCreate"
            ? "Add admission category"
            : "Rename admission category"
        }
      >
        <form onSubmit={handleCategoryNameSubmit} className="space-y-4" noValidate>
          {formError && <Alert variant="error">{formError}</Alert>}
          <TextField
            label="Category name"
            value={categoryNameDraft}
            disabled={saving}
            onChange={(e) => {
              setCategoryNameDraft(e.target.value);
              if (fieldErrors.name) setFieldErrors({});
            }}
            error={fieldErrors.name}
          />
          <div className="flex flex-wrap justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={closeModal}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save category
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Category Deactivate / Activate Confirmation Modal */}
      <ModalDialog
        open={modal?.type === "categoryStatus"}
        onClose={closeModal}
        disableClose={saving}
        title={
          modal?.nextActive
            ? "Activate category?"
            : "Deactivate category?"
        }
        subtitle={modal?.category?.name}
      >
        <div className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}
          <p className="text-sm text-muted">
            {modal?.nextActive
              ? "Active categories can be selected by Reception and Step 3 staff."
              : "Deactivating hides this category from new selection while preserving all existing student records and journey history."}
          </p>
          <div className="flex flex-wrap justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={closeModal}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={modal?.nextActive ? "primary" : "danger"}
              loading={saving}
              onClick={handleCategoryStatusConfirm}
            >
              {modal?.nextActive ? "Confirm activation" : "Confirm deactivation"}
            </Button>
          </div>
        </div>
      </ModalDialog>

      {/* Category Checklist Mapping Modal */}
      <ModalDialog
        open={modal?.type === "categoryChecklist"}
        onClose={closeModal}
        disableClose={saving}
        title={`Checklist: ${modal?.category?.name || ""}`}
        subtitle="Select category-specific documents and optional conditional/note overrides."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleChecklistSubmit} className="space-y-4" noValidate>
          {formError && <Alert variant="error">{formError}</Alert>}
          <div className="max-h-80 overflow-y-auto divide-y divide-border rounded-control border border-border">
            {categorySpecificDocs.map((doc) => {
              const draft = checklistLinksDraft[doc.id] || {
                selected: false,
                overrideMode: "default",
                noteOverride: "",
              };

              return (
                <div key={doc.id} className="p-3 space-y-2.5">
                  <label className="flex min-h-[44px] items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.selected)}
                      disabled={saving}
                      onChange={(e) =>
                        setChecklistLinksDraft((prev) => ({
                          ...prev,
                          [doc.id]: {
                            ...draft,
                            selected: e.target.checked,
                          },
                        }))
                      }
                      className="h-4 w-4 shrink-0 accent-brand"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-ink">
                          {doc.name}
                        </span>
                        <MonoTag
                          variant={doc.kind === "SCHOLARSHIP" ? "info" : "neutral"}
                        >
                          {doc.kind}
                        </MonoTag>
                        {!doc.isActive && <MonoTag variant="warn">INACTIVE</MonoTag>}
                      </span>
                    </span>
                  </label>

                  {draft.selected && (
                    <div className="grid grid-cols-1 gap-2.5 pl-7 sm:grid-cols-2">
                      <Select
                        id={`cat-doc-override-${doc.id}`}
                        label="Conditional override"
                        value={draft.overrideMode}
                        disabled={saving}
                        onChange={(e) =>
                          setChecklistLinksDraft((prev) => ({
                            ...prev,
                            [doc.id]: {
                              ...draft,
                              overrideMode: e.target.value,
                            },
                          }))
                        }
                        options={[
                          {
                            value: "default",
                            label: `Default (${doc.isConditional ? "If applicable" : "Required"})`,
                          },
                          { value: "false", label: "Required (always)" },
                          { value: "true", label: "If applicable (conditional)" },
                        ]}
                      />
                      <TextField
                        label="Note override (optional)"
                        value={draft.noteOverride}
                        disabled={saving}
                        onChange={(e) =>
                          setChecklistLinksDraft((prev) => ({
                            ...prev,
                            [doc.id]: {
                              ...draft,
                              noteOverride: e.target.value,
                            },
                          }))
                        }
                        placeholder={doc.note || "No note"}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={closeModal}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save category checklist
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Document Create / Edit Modal */}
      <ModalDialog
        open={modal?.type === "docCreate" || modal?.type === "docEdit"}
        onClose={closeModal}
        disableClose={saving}
        title={
          modal?.type === "docCreate"
            ? "Add checklist document"
            : "Edit checklist document"
        }
      >
        <form onSubmit={handleDocSubmit} className="space-y-4" noValidate>
          {formError && <Alert variant="error">{formError}</Alert>}
          <TextField
            label="Document name"
            value={docDraft.name || ""}
            disabled={saving}
            onChange={(e) => {
              setDocDraft((d) => ({ ...d, name: e.target.value }));
              if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
            }}
            error={fieldErrors.name}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              id="doc-kind-select"
              label="Checklist kind"
              value={docDraft.kind || "ADMISSION"}
              disabled={saving}
              onChange={(e) => setDocDraft((d) => ({ ...d, kind: e.target.value }))}
              options={[
                { value: "ADMISSION", label: "Admission" },
                { value: "SCHOLARSHIP", label: "Scholarship" },
              ]}
            />
            <TextField
              label="Sort order"
              type="number"
              min={1}
              max={999}
              value={docDraft.sortOrder || ""}
              disabled={saving}
              onChange={(e) => {
                setDocDraft((d) => ({ ...d, sortOrder: e.target.value }));
                if (fieldErrors.sortOrder) {
                  setFieldErrors((p) => ({ ...p, sortOrder: undefined }));
                }
              }}
              error={fieldErrors.sortOrder}
            />
          </div>

          <TextField
            label="Note (optional)"
            value={docDraft.note || ""}
            disabled={saving}
            onChange={(e) => setDocDraft((d) => ({ ...d, note: e.target.value }))}
          />

          <div className="space-y-1 rounded-control border border-border bg-surface-subtle p-3">
            <label className="flex min-h-[44px] items-center gap-3 cursor-pointer text-sm text-ink">
              <input
                type="checkbox"
                checked={Boolean(docDraft.appliesToAll)}
                disabled={saving}
                onChange={(e) =>
                  setDocDraft((d) => ({ ...d, appliesToAll: e.target.checked }))
                }
                className="h-4 w-4 shrink-0 accent-brand"
              />
              <span>Applies to all categories (common document)</span>
            </label>
            <label className="flex min-h-[44px] items-center gap-3 cursor-pointer text-sm text-ink">
              <input
                type="checkbox"
                checked={Boolean(docDraft.isConditional)}
                disabled={saving}
                onChange={(e) =>
                  setDocDraft((d) => ({ ...d, isConditional: e.target.checked }))
                }
                className="h-4 w-4 shrink-0 accent-brand"
              />
              <span>Mark as &ldquo;If applicable&rdquo; (conditional)</span>
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={closeModal}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {modal?.type === "docCreate" ? "Add document" : "Save document"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Document Deactivate / Activate Confirmation Modal */}
      <ModalDialog
        open={modal?.type === "docStatus"}
        onClose={closeModal}
        disableClose={saving}
        title={modal?.nextActive ? "Activate document?" : "Deactivate document?"}
        subtitle={modal?.doc?.name}
      >
        <div className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}
          <div className="flex items-start gap-2.5 rounded-control border border-border bg-surface-subtle p-3.5 text-xs text-ink">
            <FileText size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
            <p>
              {modal?.nextActive
                ? "Activating restores this item to student and staff checklists."
                : "Deactivating hides this document from checklists while keeping existing category mappings and audit records intact."}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={closeModal}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={modal?.nextActive ? "primary" : "danger"}
              loading={saving}
              onClick={handleDocStatusConfirm}
            >
              {modal?.nextActive ? "Confirm activation" : "Confirm deactivation"}
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
