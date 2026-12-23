import { Route, Routes } from "react-router";
import { ProtectedRoute } from "./components/auth/ProtectedRoute.jsx";
import { AdminLayout } from "./components/layout/AdminLayout.jsx";
import { StaffLayout } from "./components/layout/StaffLayout.jsx";
import AdminActivityPage from "./pages/admin/AdminActivityPage.jsx";
import AdminImportPage from "./pages/admin/AdminImportPage.jsx";
import AdminOverviewPage from "./pages/admin/AdminOverviewPage.jsx";
import AdminSettingsPage from "./pages/admin/AdminSettingsPage.jsx";
import AdminStaffPage from "./pages/admin/AdminStaffPage.jsx";
import AdminStudentsPage from "./pages/admin/AdminStudentsPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import StaffQueuePage from "./pages/StaffQueuePage.jsx";
import StudentEntryPage from "./pages/StudentEntryPage.jsx";
import StudentJourneyPage from "./pages/StudentJourneyPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<StudentEntryPage />} />
      <Route path="/journey" element={<StudentJourneyPage />} />
      <Route path="/login" element={<LoginPage />} />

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
        <Route path="staff" element={<AdminStaffPage />} />
        <Route path="import" element={<AdminImportPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
