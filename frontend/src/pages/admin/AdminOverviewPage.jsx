import { AdminOverviewView } from "../../components/admin/AdminOverviewView.jsx";
import { useAdminOverview } from "../../hooks/useAdminOverview.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

export default function AdminOverviewPage() {
  useDocumentTitle("Overview");
  const { data, loading, error, forbidden, reconnecting, retry } =
    useAdminOverview();

  return (
    <AdminOverviewView
      kpis={data?.kpis}
      busiestStage={data?.busiestStage}
      pipelineStages={data?.pipelineStages || []}
      departmentRows={data?.departmentRows || []}
      totalsRow={data?.totalsRow}
      staffCompletions={data?.staffCompletions || []}
      recentActivity={data?.recentActivity || []}
      loading={loading}
      error={error}
      forbidden={forbidden}
      reconnecting={reconnecting}
      onRetry={retry}
    />
  );
}
