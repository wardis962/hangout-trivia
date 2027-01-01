import { NICKNAME_MAX_LENGTH } from "../shared/types";

export function normalizeNickname(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const nickname = raw.trim().replace(/\s+/g, " ");
  return nickname.length >= 1 && nickname.length <= NICKNAME_MAX_LENGTH ? nickname : null;
}

export function isPlayerId(raw: unknown): raw is string {
  return typeof raw === "string" && raw.length >= 8 && raw.length <= 64;
}
