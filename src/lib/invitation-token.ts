import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

export function createInvitationToken() {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: createHash("sha256").update(token).digest("hex"),
  };
}

export function getConfiguredOwnerEmail() {
  const parsed = z.string().trim().email().safeParse(process.env.OWNER_EMAIL);
  if (!parsed.success) throw new Error("Set OWNER_EMAIL to the designated owner account email.");
  return parsed.data.toLowerCase();
}
