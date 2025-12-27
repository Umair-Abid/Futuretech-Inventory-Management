import jwt from "jsonwebtoken";
import { ENV } from "../config/env";

export type JwtPayload = { sub: string; role: "admin" | "staff"; permissions: string[] };

export function signJwt(payload: JwtPayload) {
  return jwt.sign(payload, ENV.JWT_SECRET, { expiresIn: ENV.JWT_EXPIRES_IN });
}

export function verifyJwt(token: string): JwtPayload {
  return jwt.verify(token, ENV.JWT_SECRET) as JwtPayload;
}
