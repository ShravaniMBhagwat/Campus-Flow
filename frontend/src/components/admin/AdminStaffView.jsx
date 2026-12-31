import {
  Edit3,
  KeyRound,
  Plus,
  ShieldAlert,
  UserCheck,
  UserMinus,
} from "lucide-react";
import { useState } from "react";
import { Alert } from "../ui/Alert.jsx";
import { Button } from "../ui/Button.jsx";
import { DataTable } from "../ui/DataTable.jsx";
import { ErrorState } from "../ui/ErrorState.jsx";
import { ModalDialog } from "../ui/ModalDialog.jsx";
import { MonoTag } from "../ui/MonoTag.jsx";
import { PageHeader } from "../ui/PageHeader.jsx";
import { Select } from "../ui/Select.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";
import { TextField } from "../ui/TextField.jsx";
import { formatDepartmentLabel } from "../../lib/staffFormatters.js";

function validatePasswordClient(password) {
  if (!password || password.length < 10) {
    return "Password must be at least 10 characters.";
  }
  if (new TextEncoder().encode(password).length > 72) {
    return "Password must not exceed 72 bytes.";
  }
  return "";
}

export function AdminStaffView({
  users = [],
  stages = [],
  departments = [],
  uncoveredWarnings = [],
  loading = false,
  saving = false,
  error = "",
  forbidden = false,
  reconnecting = false,
  onRetry,
  onEditingChange,
  onCreateStaff,
  onUpdateStaff,
  onResetPassword,
  onUpdateStatus,
}) {
  const [modal, setModal] = useState(null); // { type: "create" | "edit" | "reset" | "status", user?: object }
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [selectedStageIds, setSelectedStageIds] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");

  function closeModal() {
    if (saving) return;
    setModal(null);
    setPassword("");
    setFieldErrors({});
    setFormError("");
    onEditingChange?.(false);
  }

  function openCreate() {
    setName("");
    setEmail("");
    setPassword("");
    setDepartmentId("");
    setSelectedStageIds([]);
    setFieldErrors({});
    setFormError("");
    setModal({ type: "create" });
    onEditingChange?.(true);
  }

  function openEdit(targetUser) {
    setName(targetUser.name || "");
    setEmail(targetUser.email || "");
    setPassword("");
    setDepartmentId(
      targetUser.departmentId ? String(targetUser.departmentId) : "",
    );
    setSelectedStageIds((targetUser.stages || []).map((s) => s.id));
    setFieldErrors({});
    setFormError("");
    setModal({ type: "edit", user: targetUser });
    onEditingChange?.(true);
  }

  function openReset(targetUser) {
    setPassword("");
    setFieldErrors({});
    setFormError("");
    setModal({ type: "reset", user: targetUser });
    onEditingChange?.(true);
  }

  function openStatusConfirm(targetUser) {
    setFormError("");
    setModal({
      type: "status",
      user: targetUser,
      nextActive: !targetUser.isActive,
    });
    onEditingChange?.(true);
  }

  function toggleStageId(stageId) {
    setSelectedStageIds((prev) =>
      prev.includes(stageId)
        ? prev.filter((id) => id !== stageId)
        : [...prev, stageId],
    );
  }

  async function handleSaveStaff(event) {
    event.preventDefault();
    if (saving) return;
    const errs = {};
    if (name.trim().length < 2) errs.name = "Enter a name (at least 2 characters).";
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errs.email = "Enter a valid email address.";
    }
    if (modal?.type === "create") {
      const pwErr = validatePasswordClient(password);
      if (pwErr) errs.password = pwErr;
    }

    setFieldErrors(errs);
    setFormError("");
    if (Object.keys(errs).length > 0) return;

    const payload = {
      name: name.trim(),
      email: cleanEmail,
      departmentId: departmentId ? Number(departmentId) : null,
      stageIds: selectedStageIds,
      ...(modal?.type === "create" ? { password } : {}),
    };

    const res =
      modal?.type === "create"
        ? await onCreateStaff(payload)
        : await onUpdateStaff(modal.user.id, payload);

    if (!res.ok) {
      if (res.code === "EMAIL_TAKEN") {
        setFieldErrors({ email: res.message });
      } else {
        setFormError(res.message);
      }
      return;
    }

    setPassword("");
    setModal(null);
    onEditingChange?.(false);
  }

  async function handleConfirmReset(event) {
    event.preventDefault();
    if (saving || !modal?.user) return;
    const pwErr = validatePasswordClient(password);
    if (pwErr) {
      setFieldErrors({ password: pwErr });
      return;
    }
    setFieldErrors({});
    setFormError("");

    const res = await onResetPassword(modal.user.id, password);
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setPassword("");
    setModal(null);
    onEditingChange?.(false);
  }

  async function handleConfirmStatus() {
    if (saving || !modal?.user) return;
    setFormError("");
    const res = await onUpdateStatus(modal.user.id, modal.nextActive);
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
          title="Staff Management"
          description="Counter staff accounts, assigned stages, and access status."
        />
        <ErrorState title="Administrator access required" message={error} />
      </div>
    );
  }

  const columns = [
    {
      key: "name",
      label: "Account",
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-ink">{row.name}</p>
          <p className="font-mono text-[11px] text-muted">{row.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      label: "Role",
      render: (row) => (
        <MonoTag variant={row.role === "ADMIN" ? "info" : "neutral"}>
          {row.role}
        </MonoTag>
      ),
    },
    {
      key: "stageLabel",
      label: "Assigned stages",
      render: (row) => (
        <span className="text-xs text-ink">
          {row.role === "ADMIN" ? "All admin reports (read-only)" : row.stageLabel}
        </span>
      ),
    },
    {
      key: "departmentName",
      label: "Default department",
      render: (row) => (
        <span className="text-xs text-ink whitespace-nowrap">
          {row.role === "ADMIN" ? "—" : formatDepartmentLabel(row.departmentName)}
        </span>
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
          {row.role === "STAFF" && (
            <>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => openEdit(row)}
              >
                <Edit3 size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Edit</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => openReset(row)}
              >
                <KeyRound size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Reset password</span>
              </Button>
            </>
          )}
          <Button
            type="button"
            size="sm"
            variant={row.isActive ? "ghost" : "secondary"}
            onClick={() => openStatusConfirm(row)}
          >
            {row.isActive ? (
              <UserMinus size={14} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <UserCheck size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{row.isActive ? "Deactivate" : "Activate"}</span>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff Management"
        description="Create counter staff logins, assign verification stages 1–10, reset passwords, or deactivate access."
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <MonoTag variant="live">ACCESS CONTROL</MonoTag>
            {reconnecting && (
              <MonoTag variant="warn" aria-live="polite">
                Reconnecting...
              </MonoTag>
            )}
          </div>
        }
        actions={
          <Button type="button" variant="primary" onClick={openCreate}>
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Add staff member</span>
          </Button>
        }
      />

      {uncoveredWarnings.length > 0 && (
        <Alert variant="info" title="Stage coverage warning">
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink">
            {uncoveredWarnings.map((w) => (
              <li key={w.stageOrder}>{w.message}</li>
            ))}
          </ul>
        </Alert>
      )}

      {error ? (
        <ErrorState
          title="Could not load staff accounts"
          message={error}
          retryLabel="Try again"
          onRetry={onRetry}
        />
      ) : (
        <DataTable
          caption="Staff and administrator accounts"
          columns={columns}
          rows={users}
          rowKey="id"
          loading={loading}
          minWidthClass="min-w-[860px]"
          emptyIcon={UserCheck}
          emptyTitle="No staff accounts found"
          emptyDescription="Add counter staff accounts and assign their verification stages."
        />
      )}

      {/* Create / Edit Staff Modal (STAFF only, no role selector) */}
      <ModalDialog
        open={modal?.type === "create" || modal?.type === "edit"}
        onClose={closeModal}
        disableClose={saving}
        title={
          modal?.type === "create" ? "Add staff member" : "Edit staff member"
        }
        subtitle={
          modal?.type === "create"
            ? "Creates a counter staff account with STAFF permissions."
            : "Update name, email, department, or assigned verification stages."
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveStaff} className="space-y-4" noValidate>
          {formError && <Alert variant="error">{formError}</Alert>}

          <TextField
            label="Full name"
            value={name}
            disabled={saving}
            onChange={(e) => {
              setName(e.target.value);
              if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
            }}
            error={fieldErrors.name}
          />

          <TextField
            label="Email address"
            type="email"
            autoComplete="off"
            value={email}
            disabled={saving}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            error={fieldErrors.email}
          />

          {modal?.type === "create" && (
            <TextField
              label="Initial password"
              type="password"
              autoComplete="new-password"
              value={password}
              disabled={saving}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((p) => ({ ...p, password: undefined }));
                }
              }}
              hint="10 to 72 characters. Staff can sign in immediately with this password."
              error={fieldErrors.password}
            />
          )}

          <Select
            id="staff-department-select"
            label="Default department filter (optional)"
            value={departmentId}
            disabled={saving}
            onChange={(e) => setDepartmentId(e.target.value)}
            options={[
              { value: "", label: "All / no default department" },
              ...departments.map((d) => ({
                value: String(d.id),
                label: formatDepartmentLabel(d.name, d.code),
              })),
            ]}
          />

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-ink">
              Assigned stages (1–10)
            </legend>
            <div className="max-h-52 overflow-y-auto rounded-control border border-border bg-surface-subtle divide-y divide-border">
              {stages.map((st) => {
                const checked = selectedStageIds.includes(st.id);
                return (
                  <label
                    key={st.id}
                    className="flex min-h-[44px] cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-surface"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={saving}
                      onChange={() => toggleStageId(st.id)}
                      className="h-4 w-4 shrink-0 accent-brand cursor-pointer"
                    />
                    <span className="min-w-0 flex-1 text-xs text-ink">
                      <span className="font-mono text-muted mr-1.5">
                        {String(st.order).padStart(2, "0")}
                      </span>
                      {st.name}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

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
              {modal?.type === "create" ? "Create staff account" : "Save changes"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Confirm & Execute Password Reset Modal */}
      <ModalDialog
        open={modal?.type === "reset"}
        onClose={closeModal}
        disableClose={saving}
        title="Confirm password reset"
        subtitle={
          modal?.user
            ? `Reset password for ${modal.user.name} (${modal.user.email}).`
            : ""
        }
      >
        <form onSubmit={handleConfirmReset} className="space-y-4" noValidate>
          <Alert variant="info">
            Resetting the password immediately signs out any active sessions for
            this staff account.
          </Alert>

          {formError && <Alert variant="error">{formError}</Alert>}

          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            value={password}
            disabled={saving}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) {
                setFieldErrors((p) => ({ ...p, password: undefined }));
              }
            }}
            hint="10 to 72 bytes."
            error={fieldErrors.password}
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
            <Button type="submit" variant="danger" loading={saving}>
              Confirm password reset
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Confirm Activate / Deactivate Modal */}
      <ModalDialog
        open={modal?.type === "status"}
        onClose={closeModal}
        disableClose={saving}
        title={
          modal?.nextActive ? "Activate account?" : "Deactivate account?"
        }
        subtitle={
          modal?.user ? `${modal.user.name} (${modal.user.email})` : ""
        }
      >
        <div className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}

          <div className="rounded-control border border-border bg-surface-subtle p-3.5 text-xs text-ink flex items-start gap-2.5">
            <ShieldAlert
              size={16}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-current"
              aria-hidden="true"
            />
            <p>
              {modal?.nextActive
                ? "Reactivating restores sign-in access with this account's existing stage assignments."
                : "Deactivating blocks sign-in and immediately rejects any existing session token for this account. Historical audit logs stay untouched."}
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
              onClick={handleConfirmStatus}
            >
              {modal?.nextActive ? "Confirm activation" : "Confirm deactivation"}
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
