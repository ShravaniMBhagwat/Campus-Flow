export const CAP_ROUNDS = [
  "CAP Round 1",
  "CAP Round 2",
  "CAP Round 3",
  "CAP Round 4",
];

// Choice codes observed in docs/campus-flow-dummy-merit-list-5-departments.xlsx.
// Departments absent from that file fall back to their own Department.code.
const MERIT_LIST_DEPT_CODES = {
  "Information Technology": "522624610",
  "Electrical Department": "522629310",
  "Electrical Engineering": "522629310",
  "Mechanical Engineering": "522661210",
  "Civil Department": "522619110",
  "Civil Engineering": "522619110",
  "Chemical Department": "522650710",
  "Chemical Engineering": "522650710",
};

// SeatType patterns observed in docs/campus-flow-dummy-merit-list-5-departments.xlsx.
// Ladies codes (NL...) are restricted strictly to female students ("F").
// VJ/DT, SBC, EWS, female NT-A, and male NT-C use plain open seat codes (NGOPENH / NLOPENH).
const SEAT_CODES_BY_CATEGORY = {
  Open: {
    M: ["NGOPENH", "^ NGOPENH"],
    F: ["NGOPENH", "^ NGOPENH", "^ NLOPENH"],
  },
  OBC: {
    M: ["NGOBCH", "NGOBCO", "^ NGOBCH", "NGOPENH", "^ NGOPENH"],
    F: ["NGOBCH", "^ NGOBCH", "NLOBCO", "NLOPENH", "NGOPENH"],
  },
  SC: {
    M: ["NGSCH", "NGSCO", "^ NGSCH", "^ NGOPENH"],
    F: ["NGSCH", "NLSCH", "NGOPENH"],
  },
  ST: {
    M: ["NGSTH", "^ NGSTH", "NGOPENH"],
    F: ["NLSTH", "^ NLOPENH", "NGSTH"],
  },
  "NT-A": {
    M: ["NGNTAH", "NGNTAO"],
    F: ["NLOPENH"],
  },
  "NT-B": {
    M: ["NGNTBH"],
    F: ["NGNTBH", "^ NLNTBH"],
  },
  "NT-C": {
    M: ["NGOPENH"],
    F: ["NLNTCH", "^ NGOPENH"],
  },
  "NT-D": {
    M: ["* NGNTDH", "^ NGOPENH"],
    F: ["* NGNTDH", "^ NGOPENH", "^ NLOPENH"],
  },
  "VJ/DT": {
    M: ["NGOPENH"],
    F: ["NLOPENH"],
  },
  SBC: {
    M: ["NGOPENH"],
    F: ["NLOPENH"],
  },
  EWS: {
    M: ["NGOPENH"],
    F: ["NLOPENH"],
  },
  SEBC: {
    M: ["NGSEBCH", "NGSEBCO", "NGOPENO", "^ NGOPENH"],
    F: ["NLSEBCH", "NLOPENH"],
  },
};

export function resolveDummyGender(counter) {
  // Align with FIRST_NAMES in seed.js (indices 0..9 male, 10..19 female).
  return (counter - 1) % 20 < 10 ? "M" : "F";
}

export function resolveDummyDeptCode(department) {
  if (!department) return "";
  return MERIT_LIST_DEPT_CODES[department.name] || department.code;
}

export function resolveDummySeatCode(categoryName, gender, counter) {
  const genderKey = gender === "F" ? "F" : "M";
  const options =
    SEAT_CODES_BY_CATEGORY[categoryName]?.[genderKey] ||
    (genderKey === "F" ? ["NLOPENH"] : ["NGOPENH"]);
  return options[(counter - 1) % options.length];
}

export function resolveDummyMeritNo(counter, usedMeritNos = null) {
  const slot = (counter * 73) % 1200;
  let candidate = 1500 + slot * 70 + (counter % 67);
  if (usedMeritNos) {
    while (usedMeritNos.has(candidate)) {
      candidate += 1;
    }
    usedMeritNos.add(candidate);
  }
  return candidate;
}

export function resolveDummyMeritPercent(counter) {
  const spread = ((counter * 37) % 1200) / 1200;
  return Number((98.9 - spread * 53.89).toFixed(2));
}

export function buildDummyStudentFields({
  counter,
  categoryName,
  department,
  genderOverride = null,
  usedMeritNos = null,
}) {
  const gender = genderOverride || resolveDummyGender(counter);
  return {
    gender,
    meritNo: resolveDummyMeritNo(counter, usedMeritNos),
    meritPercent: resolveDummyMeritPercent(counter),
    admissionCategory: resolveDummySeatCode(categoryName, gender, counter),
    technical: "N",
    deptCode: resolveDummyDeptCode(department),
    admissionRound: CAP_ROUNDS[(counter - 1) % CAP_ROUNDS.length],
  };
}
