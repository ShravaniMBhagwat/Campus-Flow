import { DataTable } from "../../components/ui/DataTable.jsx";
import { EmptyState } from "../../components/ui/EmptyState.jsx";
import { MonoTag } from "../../components/ui/MonoTag.jsx";
import { PageHeader } from "../../components/ui/PageHeader.jsx";
import { SectionTitle } from "../../components/ui/SectionTitle.jsx";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

export function AdminSectionPage({
  title,
  description,
  emptyTitle,
  emptyDescription,
  icon,
  columns = [],
  variant = "table",
}) {
  useDocumentTitle(title);

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        badge={<MonoTag variant="soon">SOON</MonoTag>}
      />

      {variant === "table" ? (
        <DataTable
          caption={`${title} table preview`}
          columns={columns}
          rows={[]}
          emptyIcon={icon}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
        />
      ) : (
        <div className="space-y-5">
          <div className="rounded-panel border border-border bg-surface p-5 sm:p-6 shadow-card space-y-4">
            <SectionTitle
              title="Department coordinator & stage locations"
              description="Campus location text and coordinator contact fields will be editable here."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-control border border-border bg-surface-subtle p-4 space-y-2">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-5 w-48" />
              </div>
              <div className="rounded-control border border-border bg-surface-subtle p-4 space-y-2">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-5 w-44" />
              </div>
            </div>
          </div>

          <EmptyState
            icon={icon}
            title={emptyTitle}
            description={emptyDescription}
          />
        </div>
      )}
    </div>
  );
}
