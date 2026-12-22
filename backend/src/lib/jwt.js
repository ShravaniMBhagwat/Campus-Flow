import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const STAFF_TOKEN_AUDIENCE = "campus-flow:staff";
export const STUDENT_TOKEN_AUDIENCE = "campus-flow:student";

export function signAuthToken({ id, role, tokenVersion = 0 }) {
  return jwt.sign({ sub: String(id), role, tokenVersion }, env.JWT_SECRET, {
    algorithm: "HS256",
    audience: STAFF_TOKEN_AUDIENCE,
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
    audience: STAFF_TOKEN_AUDIENCE,
  });
}

export function signStudentToken({ journeyId }) {
  return jwt.sign({ sub: String(journeyId), role: "STUDENT" }, env.JWT_SECRET, {
    algorithm: "HS256",
    audience: STUDENT_TOKEN_AUDIENCE,
    expiresIn: env.STUDENT_JWT_EXPIRES_IN,
  });
}

export function verifyStudentToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
    audience: STUDENT_TOKEN_AUDIENCE,
  });
}
