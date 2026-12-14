import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function signAuthToken({ id, role }) {
  return jwt.sign({ sub: String(id), role }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
  });
}
