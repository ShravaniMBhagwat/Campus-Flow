import { AdminActivityView } from "../../components/admin/AdminActivityView.jsx";
import { useAdminActivity } from "../../hooks/useAdminActivity.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

export default function AdminActivityPage() {
  useDocumentTitle("Activity");
  const activity = useAdminActivity();

  return (
    <AdminActivityView
      staffOptions={activity.staffOptions}
      action={activity.action}
      onActionChange={activity.setAction}
      staffId={activity.staffId}
      onStaffIdChange={activity.setStaffId}
      stageOrder={activity.stageOrder}
      onStageOrderChange={activity.setStageOrder}
      from={activity.from}
      onFromChange={activity.setFrom}
      to={activity.to}
      onToChange={activity.setTo}
      dateRangeError={activity.dateRangeError}
      correctionsOnly={activity.correctionsOnly}
      onCorrectionsOnlyChange={activity.setCorrectionsOnly}
      onClearFilters={activity.clearFilters}
      page={activity.page}
      pageSize={activity.pageSize}
      totalRows={activity.totalRows}
      totalPages={activity.totalPages}
      onPageChange={activity.setPage}
      rows={activity.rows}
      loading={activity.loading}
      error={activity.error}
      forbidden={activity.forbidden}
      reconnecting={activity.reconnecting}
      onRetry={activity.retry}
    />
  );
}
