import { AdminStudentsView } from "../../components/admin/AdminStudentsView.jsx";
import { useAdminStudents } from "../../hooks/useAdminStudents.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

export default function AdminStudentsPage() {
  useDocumentTitle("Students");
  const students = useAdminStudents();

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
    />
  );
}
