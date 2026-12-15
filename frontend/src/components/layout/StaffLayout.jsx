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

export function StaffLayout({
  // Preview-only props: pass ONLY from dev-only /preview/staff, never from protected routes.
  topBanner = null,
  previewUser = null,
  sectionsOverride = null,
  children = null,
}) {
  return (
    <SidebarShell
      sections={sectionsOverride || STAFF_SECTIONS}
      navLabel="Staff navigation"
      topBarTitle="Counter Queue"
      topBanner={topBanner}
      previewUser={previewUser}
    >
      {children || <Outlet />}
    </SidebarShell>
  );
}
