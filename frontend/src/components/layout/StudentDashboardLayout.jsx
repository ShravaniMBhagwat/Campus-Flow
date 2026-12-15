import {
  Bell,
  CircleHelp,
  ClipboardCheck,
  LayoutDashboard,
  Upload,
  UserRound,
  FileText,
} from "lucide-react";
import { Outlet } from "react-router";
import { SidebarShell } from "./SidebarShell.jsx";

const STUDENT_SECTIONS = [
  {
    label: "STUDENT",
    items: [
      {
        label: "Dashboard",
        to: "/student/dashboard",
        end: true,
        icon: LayoutDashboard,
      },
      {
        label: "My Application",
        to: "/student/application",
        icon: FileText,
      },
      {
        label: "Document Upload",
        to: "/student/documents",
        icon: Upload,
      },
      {
        label: "Application Status",
        to: "/student/status",
        icon: ClipboardCheck,
      },
      {
        label: "Notifications",
        to: "/student/notifications",
        icon: Bell,
      },
      {
        label: "Profile",
        to: "/student/profile",
        icon: UserRound,
      },
      {
        label: "Help & Support",
        to: "/student/help",
        icon: CircleHelp,
      },
    ],
  },
];

export function StudentDashboardLayout({ children = null }) {
  return (
    <SidebarShell
      sections={STUDENT_SECTIONS}
      navLabel="Student dashboard navigation"
      topBarTitle="Student Dashboard"
      previewUser={{
        name: "Aarav Kulkarni",
        role: "STUDENT",
      }}
      previewSignOutTo="/"
    >
      {children || <Outlet />}
    </SidebarShell>
  );
}
