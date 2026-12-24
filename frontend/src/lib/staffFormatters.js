export function formatIstTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatIstDateTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatWaitingMinutes(isoString, nowMs = Date.now()) {
  if (!isoString) return "waiting for 0 min";
  const ts = new Date(isoString).getTime();
  if (Number.isNaN(ts)) return "waiting for 0 min";
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60000));
  return `waiting for ${diffMin} min`;
}

export function getStageFloorMeta(order) {
  if (order === 1) {
    return { floorCode: "G", locationLabel: "Ground Floor" };
  }
  if (order === 2) {
    return { floorCode: "TBC", locationLabel: "Location to be confirmed" };
  }
  if (order === 3 || order === 5) {
    return { floorCode: "DEPT", locationLabel: "Respective Department" };
  }
  if (order === 4) {
    return { floorCode: "3", locationLabel: "Third Floor" };
  }
  return { floorCode: "3", locationLabel: "Admission Centre, Third Floor" };
}

const DEPARTMENT_SHORT_LABELS = new Map([
  ["Computer Engineering", "COMP"],
  ["Information Technology", "IT"],
  ["Artificial Intelligence and Data Science", "AIDS"],
  ["Computer Science and Design", "CSD"],
  ["Electronics and Telecommunication Engineering", "EXTC"],
  ["Electrical Engineering", "ELEC"],
  ["Mechanical Engineering", "MECH"],
  ["Civil Engineering", "CIVIL"],
  ["Chemical Engineering", "CHEM"],
  ["Robotics and Automation", "ROBO"],
]);

export function getDepartmentShortLabel(name) {
  if (!name) return "—";
  return DEPARTMENT_SHORT_LABELS.get(name) || name;
}

export function maskMobileLast2(mobile) {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (digits.length < 2) return "—";
  const last2 = digits.slice(-2);
  return `${"•".repeat(Math.max(6, digits.length - 2))}${last2}`;
}

export function formatGenderLabel(value) {
  const normalized = String(value || "").trim().toLowerCase();
  if (!normalized) return "—";
  if (normalized === "m" || normalized === "male") return "Male";
  if (normalized === "f" || normalized === "female") return "Female";
  return String(value).trim();
}
