export const STUDENT_DASHBOARD_DATA = {
  student: {
    name: "Aarav Kulkarni",
    applicationId: "CF-2026-0004",
    capNumber: "TEST000004",
    course: "B.Tech Computer Engineering",
    department: "Computer Engineering",
    submittedAt: "18 Jun 2026",
  },
  progress: [
    {
      id: 1,
      title: "Registration",
      description: "CAP registration completed",
      status: "done",
    },
    {
      id: 2,
      title: "Application Submission",
      description: "Application submitted successfully",
      status: "done",
    },
    {
      id: 3,
      title: "Document Verification",
      description: "Documents are under review",
      status: "current",
    },
    {
      id: 4,
      title: "Application Review",
      description: "Scheduled after document verification",
      status: "locked",
    },
    {
      id: 5,
      title: "Admission Confirmation",
      description: "Final confirmation after verification",
      status: "locked",
    },
  ],
  documents: [
    {
      name: "SSC Marksheet",
      status: "Verified",
      variant: "done",
      detail: "Verified on 19 Jun 2026",
    },
    {
      name: "HSC Marksheet",
      status: "Verified",
      variant: "done",
      detail: "Verified on 19 Jun 2026",
    },
    {
      name: "Leaving Certificate",
      status: "Pending",
      variant: "current",
      detail: "Under document verification",
    },
    {
      name: "Identity Proof",
      status: "Re-upload Required",
      variant: "error",
      detail: "The uploaded image is unreadable",
    },
    {
      name: "Category Certificate",
      status: "Verified",
      variant: "done",
      detail: "Verified on 19 Jun 2026",
    },
  ],
  notifications: [
    {
      title: "Identity proof needs to be re-uploaded",
      description: "Upload a clear front-and-back copy before 22 Jun 2026.",
      time: "2 hours ago",
      variant: "danger",
    },
    {
      title: "Leaving Certificate under review",
      description: "The verification desk is reviewing your original certificate.",
      time: "Yesterday",
      variant: "current",
    },
    {
      title: "Admission desk schedule published",
      description: "Visit the campus on 24 Jun 2026 with original documents.",
      time: "18 Jun 2026",
      variant: "info",
    },
  ],
};
