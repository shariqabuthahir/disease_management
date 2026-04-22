import jwt from "jsonwebtoken";
import { env } from "../env.js";

export type JwtPayload = {
  sub: string;
};

export function signJwt(userId: string) {
  return jwt.sign({ sub: userId } satisfies JwtPayload, env.JWT_SECRET, {
    expiresIn: "7d"
  });
}

export function verifyJwt(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
}

