/**
 * Sort staff/users by lowest assigned stage order ascending (unassigned/admin last),
 * full assigned stage-order tie-breakers, natural numeric name ("staff2" < "staff10"),
 * and numeric id.
 */
export function sortStaffEntries(entries, getStageOrders, getId = (e) => e.id ?? e.staffId ?? 0) {
  return [...entries].sort((a, b) => {
    const stagesA = getStageOrders(a);
    const stagesB = getStageOrders(b);
    const maxLen = Math.max(stagesA.length, stagesB.length);

    if (stagesA.length === 0 && stagesB.length > 0) return 1;
    if (stagesB.length === 0 && stagesA.length > 0) return -1;

    for (let i = 0; i < maxLen; i += 1) {
      const ordA = stagesA[i] ?? Number.POSITIVE_INFINITY;
      const ordB = stagesB[i] ?? Number.POSITIVE_INFINITY;
      if (ordA !== ordB) return ordA - ordB;
    }

    const nameCmp = String(a.name || "").localeCompare(String(b.name || ""), undefined, {
      numeric: true,
      sensitivity: "base",
    });
    if (nameCmp !== 0) return nameCmp;

    return Number(getId(a)) - Number(getId(b));
  });
}
