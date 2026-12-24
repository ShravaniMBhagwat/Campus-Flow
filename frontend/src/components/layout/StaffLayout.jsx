import { ListChecks } from "lucide-react";
import { Outlet } from "react-router";
import { SidebarShell } from "./SidebarShell.jsx";

export const STAFF_SECTIONS = [
  {
    label: "WORK",
    items: [
      {
        label: "Queue",
        to: "/staff",
        end: true,
        icon: ListChecks,
      },
    ],
  },
];

export function StaffLayout({ children = null }) {
  return (
    <SidebarShell
      sections={STAFF_SECTIONS}
      navLabel="Staff navigation"
      topBarTitle="Counter Queue"
    >
      {children || <Outlet />}
    </SidebarShell>
  );
}
