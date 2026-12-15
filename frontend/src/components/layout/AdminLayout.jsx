import {
  ClipboardList,
  LayoutDashboard,
  SlidersHorizontal,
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
        tag: "SOON",
      },
      {
        label: "Activity",
        to: "/admin/activity",
        icon: ClipboardList,
        tag: "SOON",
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
        tag: "SOON",
      },
      {
        label: "Settings",
        to: "/admin/settings",
        icon: SlidersHorizontal,
        tag: "SOON",
      },
    ],
  },
];

const ROUTE_BREADCRUMBS = {
  "/admin": { parent: "Monitoring", current: "Overview" },
  "/admin/students": { parent: "Monitoring", current: "Students" },
  "/admin/activity": { parent: "Monitoring", current: "Activity" },
  "/admin/staff": { parent: "Management", current: "Staff" },
  "/admin/settings": { parent: "Management", current: "Settings" },
};

export function AdminLayout() {
  const location = useLocation();
  const topBarTitle = ROUTE_BREADCRUMBS[location.pathname] || {
    parent: "Admin",
    current: "Overview",
  };

  return (
    <SidebarShell
      sections={ADMIN_SECTIONS}
      navLabel="Admin navigation"
      topBarTitle={topBarTitle}
    >
      <Outlet />
    </SidebarShell>
  );
}
