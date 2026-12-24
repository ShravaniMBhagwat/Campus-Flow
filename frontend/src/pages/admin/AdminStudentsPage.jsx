import { AdminStudentsView } from "../../components/admin/AdminStudentsView.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAdminStudents } from "../../hooks/useAdminStudents.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

export default function AdminStudentsPage() {
  useDocumentTitle("Students");
  const { showToast } = useToast();
  const students = useAdminStudents();

  async function handleUnlockStudent(row) {
    const res = await students.unlockStudent(row.studentId);
    if (res.ok) {
      showToast({
        variant: "success",
        title: "Student unlocked",
        message: `${row.name} can enter CAP details again.`,
      });
    }
    return res;
  }

  async function handleExportCsv() {
    const res = await students.exportCsv();
    if (res.ok) {
      showToast({
        variant: "success",
        title: "CSV exported",
        message: "Downloaded all students matching the current filters.",
      });
    } else {
      showToast({
        variant: "error",
        title: "Export failed",
        message: res.message,
      });
    }
  }

  return (
    <AdminStudentsView
      departments={students.departments}
      categories={students.categories}
      searchInput={students.searchInput}
      onSearchChange={students.setSearchInput}
      departmentId={students.departmentId}
      onDepartmentChange={students.setDepartmentId}
      categoryId={students.categoryId}
      onCategoryChange={students.setCategoryId}
      status={students.status}
      onStatusChange={students.setStatus}
      stageOrder={students.stageOrder}
      onStageOrderChange={students.setStageOrder}
      sort={students.sort}
      onSortChange={students.setSort}
      onClearFilters={students.clearFilters}
      page={students.page}
      pageSize={students.pageSize}
      totalRows={students.totalRows}
      totalPages={students.totalPages}
      onPageChange={students.setPage}
      rows={students.rows}
      loading={students.loading}
      error={students.error}
      forbidden={students.forbidden}
      reconnecting={students.reconnecting}
      onRetry={students.retry}
      selectedTrackingId={students.selectedTrackingId}
      detail={students.detail}
      detailLoading={students.detailLoading}
      detailError={students.detailError}
      onOpenJourney={students.openJourney}
      onCloseJourney={students.closeJourney}
      onRetryDetail={students.retryDetail}
      unlocking={students.unlocking}
      onUnlockStudent={handleUnlockStudent}
      exporting={students.exporting}
      onExportCsv={handleExportCsv}
    />
  );
}
