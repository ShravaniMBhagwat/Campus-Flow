import {
  ClipboardList,
  LayoutDashboard,
  SlidersHorizontal,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import { Outlet, useLocation } from "react-router";
import { SidebarShell } from "./SidebarShell.jsx";

export const ADMIN_SECTIONS = [
  {
    label: "MONITORING",
    items: [
      {
        label: "Overview",
        to: "/admin",
        end: true,
        icon: LayoutDashboard,
      },
      {
        label: "Students",
        to: "/admin/students",
        icon: Users,
      },
      {
        label: "Activity",
        to: "/admin/activity",
        icon: ClipboardList,
      },
    ],
  },
  {
    label: "MANAGEMENT",
    items: [
      {
        label: "Staff",
        to: "/admin/staff",
        icon: UserCheck,
      },
      {
        label: "Import Students",
        to: "/admin/import",
        icon: Upload,
      },
      {
        label: "Settings",
        to: "/admin/settings",
        icon: SlidersHorizontal,
      },
    ],
  },
];

const ROUTE_BREADCRUMBS = {
  "/admin": { parent: "Monitoring", current: "Overview" },
  "/admin/students": { parent: "Monitoring", current: "Students" },
  "/admin/activity": { parent: "Monitoring", current: "Activity" },
  "/admin/staff": { parent: "Management", current: "Staff" },
  "/admin/import": { parent: "Management", current: "Import Students" },
  "/admin/settings": { parent: "Management", current: "Settings" },
};

export function AdminLayout({ children = null }) {
  const location = useLocation();
  const topBarTitle = ROUTE_BREADCRUMBS[location.pathname] || {
    parent: "Monitoring",
    current: "Overview",
  };

  return (
    <SidebarShell
      sections={ADMIN_SECTIONS}
      navLabel="Admin navigation"
      topBarTitle={topBarTitle}
    >
      {children || <Outlet />}
    </SidebarShell>
  );
}
