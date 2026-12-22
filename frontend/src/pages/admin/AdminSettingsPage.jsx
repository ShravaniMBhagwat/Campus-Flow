import { useState } from "react";
import { AdminSettingsView } from "../../components/admin/AdminSettingsView.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAdminSettings } from "../../hooks/useAdminSettings.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

export default function AdminSettingsPage() {
  useDocumentTitle("Settings");
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const settings = useAdminSettings({ pausePolling: editing });

  async function withToast(actionPromise, title, message) {
    const res = await actionPromise;
    if (res.ok) {
      showToast({ variant: "success", title, message });
    }
    return res;
  }

  return (
    <AdminSettingsView
      stages={settings.stages}
      locationsData={settings.locationsData}
      categories={settings.categories}
      documents={settings.documents}
      auditRows={settings.auditRows}
      auditTotal={settings.auditTotal}
      auditPage={settings.auditPage}
      auditPageSize={settings.auditPageSize}
      auditTotalPages={settings.auditTotalPages}
      onAuditPageChange={settings.setAuditPage}
      loading={settings.loading}
      saving={settings.saving}
      error={settings.error}
      forbidden={settings.forbidden}
      reconnecting={settings.reconnecting}
      onRetry={settings.retry}
      onEditingChange={setEditing}
      onUpdateStage={(stageId, payload) =>
        withToast(
          settings.updateStage(stageId, payload),
          "Stage updated",
          `Saved settings for "${payload.name}".`,
        )
      }
      onUpdateDepartment={(payload) =>
        withToast(
          settings.updateDepartmentLocationAndPhone(payload),
          "Department settings saved",
          "Updated locations and coordinator phone.",
        )
      }
      onUpdateGlobalPhone={(value) =>
        withToast(
          settings.updateGlobalPhone(value),
          "Fallback phone updated",
          "Saved global reception coordinator phone.",
        )
      }
      onCreateCategory={(name) =>
        withToast(
          settings.createCategory(name),
          "Category added",
          `Added admission category "${name}".`,
        )
      }
      onUpdateCategory={(categoryId, payload) =>
        withToast(
          settings.updateCategory(categoryId, payload),
          "Category updated",
          typeof payload.isActive === "boolean"
            ? payload.isActive
              ? "Category is now active for staff selection."
              : "Category deactivated; existing journeys stay intact."
            : `Updated category "${payload.name}".`,
        )
      }
      onCreateDocument={(payload) =>
        withToast(
          settings.createDocument(payload),
          "Document item added",
          `Added "${payload.name}" to the checklist.`,
        )
      }
      onUpdateDocument={(documentId, payload) =>
        withToast(
          settings.updateDocument(documentId, payload),
          "Document updated",
          typeof payload.isActive === "boolean"
            ? payload.isActive
              ? "Document item is now active in checklists."
              : "Document item hidden from active checklists."
            : `Saved changes to "${payload.name}".`,
        )
      }
      onUpdateCategoryDocuments={(categoryId, items) =>
        withToast(
          settings.updateCategoryDocuments(categoryId, items),
          "Checklist mapping saved",
          "Updated category-specific document requirements.",
        )
      }
    />
  );
}
