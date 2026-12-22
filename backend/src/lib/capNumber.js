// Real CAP format is unconfirmed (letters and digits), so validate loosely after normalizing.
export const CAP_NUMBER_REGEX = /^[A-Z0-9]{6,20}$/;

export function normalizeCapNumber(value) {
  return String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

export function isValidCapNumber(normalizedCap) {
  return CAP_NUMBER_REGEX.test(normalizedCap);
}
