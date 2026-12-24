import { Navigate } from "react-router";
import { StudentJourneyView } from "../components/student/StudentJourneyView.jsx";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { useStudentJourney } from "../hooks/useStudentJourney.js";

export default function StudentJourneyPage() {
  useDocumentTitle("My Admission Journey");
  const {
    hasToken,
    journey,
    loading,
    error,
    reconnecting,
    flashKey,
    statusAnnouncement,
    retry,
    signOut,
  } = useStudentJourney();

  if (!hasToken) {
    return <Navigate to="/" replace />;
  }

  return (
    <StudentJourneyView
      student={journey?.student}
      feeSummary={journey?.feeSummary || null}
      completed={journey?.completed || false}
      currentStageOrder={journey?.currentStageOrder || 1}
      activeStage={journey?.activeStage || null}
      stages={journey?.stages || []}
      documents={journey?.documents || null}
      categoryConfirmed={journey?.categoryConfirmed ?? false}
      coordinatorPhone={journey?.coordinatorPhone || null}
      loading={loading}
      error={error}
      reconnecting={reconnecting}
      flashKey={flashKey}
      statusAnnouncement={statusAnnouncement}
      onRetry={retry}
      onSignOut={signOut}
      brandTo="/"
    />
  );
}
