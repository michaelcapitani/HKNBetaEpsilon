import { sanitizeExternalUrl } from "@/lib/auth/policy";
import type { LeadershipEntry } from "./types";

export interface ProfileAvatarLookupRow {
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
}

export function normalizeLookupKey(value: string | null | undefined): string {
  if (!value) return "";
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Matches each leadership entry to a member profile's avatar_url so leadership
 * cards default to the person's profile photo when no custom photo_url is set.
 *
 * Matching precedence:
 * 1. Exact case-insensitive email match against profiles.email
 * 2. Exact case/whitespace-insensitive full_name match against profiles.full_name
 *    (only when unambiguous — skipped if multiple profiles share that name)
 */
export function attachProfileAvatars(
  entries: readonly LeadershipEntry[],
  profiles: readonly ProfileAvatarLookupRow[]
): LeadershipEntry[] {
  if (entries.length === 0 || profiles.length === 0) {
    return entries.map((entry) => ({
      ...entry,
      profile_avatar_url: entry.profile_avatar_url ?? null,
    }));
  }

  const avatarByEmail = new Map<string, string>();
  const profileByName = new Map<
    string,
    { avatarUrl: string | null; count: number }
  >();

  for (const profile of profiles) {
    const safeAvatar = sanitizeExternalUrl(profile.avatar_url);
    const emailKey = normalizeLookupKey(profile.email);
    if (emailKey && safeAvatar && !avatarByEmail.has(emailKey)) {
      avatarByEmail.set(emailKey, safeAvatar);
    }

    const nameKey = normalizeLookupKey(profile.full_name);
    if (nameKey) {
      const existing = profileByName.get(nameKey);
      if (existing) {
        existing.count += 1;
        existing.avatarUrl = null;
      } else {
        profileByName.set(nameKey, { avatarUrl: safeAvatar, count: 1 });
      }
    }
  }

  return entries.map((entry) => {
    const emailKey = normalizeLookupKey(entry.email);
    let matchedAvatar: string | null = emailKey
      ? (avatarByEmail.get(emailKey) ?? null)
      : null;

    if (!matchedAvatar) {
      const nameKey = normalizeLookupKey(entry.full_name);
      const nameMatch = nameKey ? profileByName.get(nameKey) : undefined;
      if (nameMatch && nameMatch.count === 1 && nameMatch.avatarUrl) {
        matchedAvatar = nameMatch.avatarUrl;
      }
    }

    return {
      ...entry,
      profile_avatar_url: matchedAvatar,
    };
  });
}

/**
 * Returns the effective image URL for a leadership card:
 * custom leadership photo_url override first, otherwise the person's profile avatar.
 */
export function resolveLeadershipPhotoUrl(
  entry: Pick<LeadershipEntry, "photo_url" | "profile_avatar_url">
): string | null {
  return (
    sanitizeExternalUrl(entry.photo_url) ??
    sanitizeExternalUrl(entry.profile_avatar_url) ??
    null
  );
}
