export const DEFAULT_ACADEMIC_YEAR = "A.Y. 2025-26";
export const DEFAULT_INSURANCE_FEE = 237;

export function isGirlsQuotaFeeCategory(name) {
  return /\(for girls\)/i.test(String(name || ""));
}

export function formatFeeCategoryOption(fee) {
  const totalPayable =
    Number(fee.tuitionFee) +
    Number(fee.developmentFee) +
    Number(fee.otherFee) +
    Number(fee.insuranceFee);

  return {
    id: fee.id,
    code: fee.code,
    name: fee.name,
    academicYear: fee.academicYear,
    tuitionFee: fee.tuitionFee,
    developmentFee: fee.developmentFee,
    otherFee: fee.otherFee,
    insuranceFee: fee.insuranceFee,
    totalPayable,
    note: fee.note ?? null,
    isGirlsQuota: isGirlsQuotaFeeCategory(fee.name),
  };
}

export function buildFeeSummary(feeCategory) {
  if (!feeCategory) {
    return {
      selected: false,
      academicYear: DEFAULT_ACADEMIC_YEAR,
      statusText: "To be confirmed",
      feeCategoryId: null,
      code: null,
      name: null,
      tuitionFee: null,
      developmentFee: null,
      otherFee: null,
      insuranceFee: DEFAULT_INSURANCE_FEE,
      totalPayable: null,
      note: null,
      isGirlsQuota: false,
    };
  }

  const formatted = formatFeeCategoryOption(feeCategory);
  return {
    selected: true,
    academicYear: formatted.academicYear,
    statusText: formatted.name,
    feeCategoryId: formatted.id,
    code: formatted.code,
    name: formatted.name,
    tuitionFee: formatted.tuitionFee,
    developmentFee: formatted.developmentFee,
    otherFee: formatted.otherFee,
    insuranceFee: formatted.insuranceFee,
    totalPayable: formatted.totalPayable,
    note: formatted.note,
    isGirlsQuota: formatted.isGirlsQuota,
  };
}
