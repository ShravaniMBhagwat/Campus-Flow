import { useState } from "react";
import { AdminImportView } from "../../components/admin/AdminImportView.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";
import {
  confirmStudentImportRequest,
  previewStudentImportRequest,
} from "../../lib/api.js";

export default function AdminImportPage() {
  useDocumentTitle("Import Students");
  const { showToast } = useToast();
  const [checking, setChecking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);

  function handleReset() {
    setError("");
    setPreview(null);
    setResult(null);
  }

  async function handleCheckFile(file) {
    setChecking(true);
    setError("");
    setResult(null);
    try {
      const data = await previewStudentImportRequest(file);
      setPreview(data);
    } catch (err) {
      if (err?.status === 403) {
        setForbidden(true);
      } else {
        setPreview(null);
        setError(err?.message || "Could not validate the uploaded file.");
      }
    } finally {
      setChecking(false);
    }
  }

  async function handleConfirmImport(file) {
    setConfirming(true);
    setError("");
    try {
      const data = await confirmStudentImportRequest(file);
      setResult(data);
      setPreview(null);
      showToast({
        variant: "success",
        title: "Students imported",
        message: `${data.summary.newCount} added, ${data.summary.updatedCount} updated, ${data.summary.skippedCount} skipped.`,
      });
      return true;
    } catch (err) {
      if (err?.status === 403) {
        setForbidden(true);
      } else {
        setError(err?.message || "Could not complete the student import.");
      }
      return false;
    } finally {
      setConfirming(false);
    }
  }

  return (
    <AdminImportView
      forbidden={forbidden}
      checking={checking}
      confirming={confirming}
      error={error}
      preview={preview}
      result={result}
      onCheckFile={handleCheckFile}
      onConfirmImport={handleConfirmImport}
      onReset={handleReset}
    />
  );
}
