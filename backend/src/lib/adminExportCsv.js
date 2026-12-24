const FORMULA_PREFIX_RE = /^[\t\r ]*[=+\-@]/;

export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  const safe = FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatIstDateTimeCsv(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}

export function buildAdminStudentsCsv(students) {
  const headers = [
    "MeritNo",
    "Merit %",
    "Application ID",
    "Name of the Candidate",
    "Gender",
    "Technical",
    "Category",
    "SeatType",
    "Dept Code",
    "Department",
    "Admission Round",
    "Fee Category",
    "Amount to Pay",
    "Tracking ID",
    "Overall Status",
    "Current Stage",
    ...Array.from({ length: 10 }, (_, idx) => `Step ${idx + 1} Completed (IST)`),
    "DTE Receipt Number",
  ];

  const lines = [headers.map(sanitizeCsvCell).join(",")];

  for (const student of students) {
    const journey = student.journey;
    const categoryName = journey?.category?.name ?? student.category?.name ?? "";
    const feeCat = journey?.feeCategory || null;
    const amountToPay = feeCat
      ? Number(feeCat.tuitionFee) +
        Number(feeCat.developmentFee) +
        Number(feeCat.otherFee) +
        Number(feeCat.insuranceFee)
      : "To be confirmed";

    const stagesByOrder = new Map();
    for (const js of journey?.journeyStages || []) {
      stagesByOrder.set(js.stage.order, js);
    }

    let overallStatus = "Not started";
    let currentStage = "";
    if (journey) {
      if (journey.status === "COMPLETED") {
        overallStatus = "Completed";
      } else {
        overallStatus = "In progress";
        const pending = (journey.journeyStages || []).find((js) => js.status === "PENDING");
        currentStage = pending ? `Step ${pending.stage.order}` : "";
      }
    }

    const stageTimestamps = Array.from({ length: 10 }, (_, idx) => {
      const js = stagesByOrder.get(idx + 1);
      return js?.status === "COMPLETED" && js.completedAt
        ? formatIstDateTimeCsv(js.completedAt)
        : "";
    });

    const stage8Ref = stagesByOrder.get(8)?.referenceNumber || "";

    const row = [
      student.meritNo ?? "",
      student.meritPercent !== null && student.meritPercent !== undefined
        ? Number(student.meritPercent)
        : "",
      student.capNumber,
      student.name,
      student.gender ?? "",
      student.technical ?? "",
      categoryName,
      student.admissionCategory ?? "",
      student.deptCode ?? "",
      student.department?.name ?? "",
      student.admissionRound,
      feeCat ? feeCat.name : "To be confirmed",
      amountToPay,
      journey?.trackingId ?? "",
      overallStatus,
      currentStage,
      ...stageTimestamps,
      stage8Ref,
    ];

    lines.push(row.map(sanitizeCsvCell).join(","));
  }

  // Prepend UTF-8 BOM so Excel opens Indian candidate names cleanly.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
