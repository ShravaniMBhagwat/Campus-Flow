import { useState } from "react";
import { AdminStaffView } from "../../components/admin/AdminStaffView.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAdminStaff } from "../../hooks/useAdminStaff.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

export default function AdminStaffPage() {
  useDocumentTitle("Staff");
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const staff = useAdminStaff({ pausePolling: editing });

  async function handleCreateStaff(payload) {
    const res = await staff.createStaff(payload);
    if (res.ok) {
      showToast({
        variant: "success",
        title: "Staff account created",
        message: `${payload.name} can now sign in with the initial password.`,
      });
      if (res.warnings?.length) {
        showToast({
          variant: "info",
          title: "Stage staffing notice",
          message: res.warnings.map((w) => w.message).join(" "),
        });
      }
    }
    return res;
  }

  async function handleUpdateStaff(userId, payload) {
    const res = await staff.updateStaff(userId, payload);
    if (res.ok) {
      showToast({
        variant: "success",
        title: "Staff details updated",
        message: `Saved changes for ${payload.name}.`,
      });
      if (res.warnings?.length) {
        showToast({
          variant: "info",
          title: "Stage staffing notice",
          message: res.warnings.map((w) => w.message).join(" "),
        });
      }
    }
    return res;
  }

  async function handleResetPassword(userId, newPassword) {
    const res = await staff.resetPassword(userId, newPassword);
    if (res.ok) {
      if (res.selfReset) {
        showToast({
          variant: "info",
          title: "Password updated",
          message: "Please sign in again with your new password.",
        });
      } else {
        showToast({
          variant: "success",
          title: "Password reset",
          message: "Previous sessions for this account were signed out.",
        });
      }
    }
    return res;
  }

  async function handleUpdateStatus(userId, isActive) {
    const res = await staff.updateStatus(userId, isActive);
    if (res.ok) {
      if (!res.selfDeactivated) {
        showToast({
          variant: "success",
          title: isActive ? "Account activated" : "Account deactivated",
          message: isActive
            ? "The staff member can sign in again."
            : "Existing sessions for this account have been revoked.",
        });
      }
      if (res.warnings?.length) {
        showToast({
          variant: "info",
          title: "Stage staffing notice",
          message: res.warnings.map((w) => w.message).join(" "),
        });
      }
    }
    return res;
  }

  return (
    <AdminStaffView
      users={staff.users}
      stages={staff.stages}
      departments={staff.departments}
      uncoveredWarnings={staff.uncoveredWarnings}
      loading={staff.loading}
      saving={staff.saving}
      error={staff.error}
      forbidden={staff.forbidden}
      reconnecting={staff.reconnecting}
      onRetry={staff.retry}
      onEditingChange={setEditing}
      onCreateStaff={handleCreateStaff}
      onUpdateStaff={handleUpdateStaff}
      onResetPassword={handleResetPassword}
      onUpdateStatus={handleUpdateStatus}
    />
  );
}
