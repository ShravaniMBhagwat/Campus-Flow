import {
  SlidersHorizontal,
  UserCheck,
} from "lucide-react";
import { Navigate, Route, Routes } from "react-router";
import { ProtectedRoute } from "./components/auth/ProtectedRoute.jsx";
import { AdminLayout } from "./components/layout/AdminLayout.jsx";
import { StudentDashboardLayout } from "./components/layout/StudentDashboardLayout.jsx";
import { StaffLayout } from "./components/layout/StaffLayout.jsx";
import AdminActivityPage from "./pages/admin/AdminActivityPage.jsx";
import AdminOverviewPage from "./pages/admin/AdminOverviewPage.jsx";
import { AdminSectionPage } from "./pages/admin/AdminSectionPage.jsx";
import AdminStudentsPage from "./pages/admin/AdminStudentsPage.jsx";
import DesignSystemPage from "./pages/DesignSystemPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import AdminOverviewPreviewPage from "./pages/preview/AdminOverviewPreviewPage.jsx";
import PreviewIndexPage from "./pages/preview/PreviewIndexPage.jsx";
import StaffQueuePreviewPage from "./pages/preview/StaffQueuePreviewPage.jsx";
import StudentJourneyPreviewPage from "./pages/preview/StudentJourneyPreviewPage.jsx";
import StaffQueuePage from "./pages/StaffQueuePage.jsx";
import StudentEntryPage from "./pages/StudentEntryPage.jsx";
import StudentJourneyPage from "./pages/StudentJourneyPage.jsx";
import StudentDashboardPage from "./pages/student/StudentDashboardPage.jsx";
import StudentLoginPage from "./pages/student/StudentLoginPage.jsx";
import StudentEntryPreviewPage from "./pages/preview/StudentEntryPreviewPage.jsx";

const STAFF_COLUMNS = [
  { key: "name", label: "Staff member", sortable: true },
  { key: "email", label: "Email", sortable: true, mono: true },
  { key: "stages", label: "Assigned stages" },
  { key: "department", label: "Default department", sortable: true },
  { key: "status", label: "Status", sortable: true },
];

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<StudentEntryPage />} />
      <Route path="/journey" element={<StudentJourneyPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/student/login" element={<StudentLoginPage />} />
      <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />
      <Route
        path="/student/*"
        element={
          <StudentDashboardLayout>
            <StudentDashboardPage />
          </StudentDashboardLayout>
        }
      />

      <Route
        path="/staff"
        element={
          <ProtectedRoute allowedRoles={["STAFF"]}>
            <StaffLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<StaffQueuePage />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverviewPage />} />
        <Route path="students" element={<AdminStudentsPage />} />
        <Route path="activity" element={<AdminActivityPage />} />
        <Route
          path="staff"
          element={
            <AdminSectionPage
              title="Staff"
              description="Counter staff accounts, active status, and assigned stage permissions."
              icon={UserCheck}
              columns={STAFF_COLUMNS}
              emptyTitle="Staff assignment management arrives in a later module"
              emptyDescription="Administrators will create counter staff logins, map them to stages 1–10, and deactivate accounts cleanly without losing audit history."
            />
          }
        />
        <Route
          path="settings"
          element={
            <AdminSectionPage
              title="Settings"
              description="Department coordinator phone numbers and campus location instructions."
              icon={SlidersHorizontal}
              variant="settings"
              emptyTitle="Campus configuration arrives in a later module"
              emptyDescription="Coordinators will edit department phone numbers, stage room locations, and student instructions shown along the 10-stage route."
            />
          }
        />
      </Route>

      {import.meta.env.DEV && (
        <>
          <Route path="/design-system" element={<DesignSystemPage />} />
          <Route path="/preview" element={<PreviewIndexPage />} />
          <Route path="/preview/student" element={<StudentJourneyPreviewPage />} />
          <Route path="/preview/student-entry" element={<StudentEntryPreviewPage />} />
          <Route path="/preview/staff" element={<StaffQueuePreviewPage />} />
          <Route path="/preview/admin" element={<AdminOverviewPreviewPage />} />
        </>
      )}

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
