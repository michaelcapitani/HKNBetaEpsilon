import { sanitizeExternalUrl } from "@/lib/auth/policy";
import type { LeadershipEntry } from "./types";

export interface ProfileAvatarLookupRow {
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  major?: string | null;
  grad_term?: string | null;
}

export function normalizeLookupKey(value: string | null | undefined): string {
  if (!value) return "";
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Matches each leadership entry to a member's personal `profiles` row so
 * headshots, display name, major, and graduation term stay synced automatically.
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
      profile_major: entry.profile_major ?? null,
      profile_grad_term: entry.profile_grad_term ?? null,
      profile_matched: entry.profile_matched ?? false,
    }));
  }

  const profileByEmail = new Map<string, ProfileAvatarLookupRow>();
  const profileByName = new Map<
    string,
    { profile: ProfileAvatarLookupRow | null; count: number }
  >();

  for (const profile of profiles) {
    const emailKey = normalizeLookupKey(profile.email);
    if (emailKey && !profileByEmail.has(emailKey)) {
      profileByEmail.set(emailKey, profile);
    }

    const nameKey = normalizeLookupKey(profile.full_name);
    if (nameKey) {
      const existing = profileByName.get(nameKey);
      if (existing) {
        existing.count += 1;
        existing.profile = null;
      } else {
        profileByName.set(nameKey, { profile, count: 1 });
      }
    }
  }

  return entries.map((entry) => {
    const emailKey = normalizeLookupKey(entry.email);
    let matched: ProfileAvatarLookupRow | null = emailKey
      ? (profileByEmail.get(emailKey) ?? null)
      : null;

    if (!matched) {
      const nameKey = normalizeLookupKey(entry.full_name);
      const nameMatch = nameKey ? profileByName.get(nameKey) : undefined;
      if (nameMatch && nameMatch.count === 1 && nameMatch.profile) {
        matched = nameMatch.profile;
      }
    }

    if (!matched) {
      return {
        ...entry,
        profile_avatar_url: null,
        profile_major: null,
        profile_grad_term: null,
        profile_matched: false,
      };
    }

    const syncedName = matched.full_name?.trim();
    return {
      ...entry,
      full_name: syncedName || entry.full_name,
      profile_avatar_url: sanitizeExternalUrl(matched.avatar_url),
      profile_major: matched.major?.trim() || null,
      profile_grad_term: matched.grad_term?.trim() || null,
      profile_matched: true,
    };
  });
}

/**
 * Returns the effective image URL for a leadership card:
 * the member's personal profile avatar first, falling back to any legacy
 * leadership `photo_url` if the entry isn't linked to a profile with a photo yet.
 */
export function resolveLeadershipPhotoUrl(
  entry: Pick<LeadershipEntry, "photo_url" | "profile_avatar_url">
): string | null {
  return (
    sanitizeExternalUrl(entry.profile_avatar_url) ??
    sanitizeExternalUrl(entry.photo_url) ??
    null
  );
}
