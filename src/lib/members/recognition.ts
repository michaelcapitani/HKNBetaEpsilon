import { createServiceRoleClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { normalizeLookupKey } from "@/lib/cms/leadership-photos";

export interface MemberAwardRow {
  id: string;
  profile_id: string;
  title: string;
  term: string;
  description: string;
  created_at: string;
}

export interface OfficerHistoryItem {
  id: string;
  role_title: string;
  term: string;
  notes: string;
  source: "manual" | "leadership";
}

export interface MemberRecognitionBundle {
  awards: MemberAwardRow[];
  officerHistory: OfficerHistoryItem[];
}

/**
 * Loads awards and officer history (manual `member_officer_history` merged with
 * auto-matched `leadership_entries` across all semesters) for one or more profiles.
 */
export async function loadRecognitionForProfiles(
  profiles: ReadonlyArray<{ id: string; full_name: string; email?: string | null }>
): Promise<Map<string, MemberRecognitionBundle>> {
  const result = new Map<string, MemberRecognitionBundle>();
  for (const p of profiles) {
    result.set(p.id, { awards: [], officerHistory: [] });
  }
  if (profiles.length === 0) return result;

  try {
    const supabase = await createServerSupabaseClient();
    const client = createServiceRoleClient() ?? supabase;
    if (!client) return result;

    const profileIds = profiles.map((p) => p.id);

    let leadershipQuery = client
      .from("leadership_entries")
      .select("id, full_name, role_title, role_description, email, semester_id");

    if (profiles.length === 1) {
      const target = profiles[0];
      const filters: string[] = [];
      const email = target.email?.trim();
      const name = target.full_name?.trim();
      if (email) {
        filters.push(`email.ilike.${JSON.stringify(email)}`);
      }
      if (name) {
        filters.push(`full_name.ilike.${JSON.stringify(name)}`);
      }
      if (filters.length > 0) {
        leadershipQuery = leadershipQuery.or(filters.join(","));
      }
    }

    const [
      { data: awardRows },
      { data: manualHistoryRows },
      { data: leadershipRows },
      { data: semesterRows },
    ] = await Promise.all([
      client
        .from("member_awards")
        .select("id, profile_id, title, term, description, created_at")
        .in("profile_id", profileIds)
        .order("created_at", { ascending: false }),
      client
        .from("member_officer_history")
        .select("id, profile_id, role_title, term, notes, created_at")
        .in("profile_id", profileIds)
        .order("created_at", { ascending: false }),
      leadershipQuery,
      client.from("semesters").select("id, name"),
    ]);

    const semesterNameById = new Map<string, string>(
      (semesterRows ?? []).map((s) => [s.id as string, s.name as string])
    );

    for (const row of (awardRows ?? []) as MemberAwardRow[]) {
      const bundle = result.get(row.profile_id);
      if (bundle) bundle.awards.push(row);
    }

    const seenRoleTerm = new Map<string, Set<string>>();
    for (const pid of profileIds) seenRoleTerm.set(pid, new Set());

    for (const row of manualHistoryRows ?? []) {
      const pid = row.profile_id as string;
      const bundle = result.get(pid);
      if (!bundle) continue;
      const roleTitle = (row.role_title as string) || "";
      const term = (row.term as string) || "";
      const key = `${normalizeLookupKey(roleTitle)}::${normalizeLookupKey(term)}`;
      seenRoleTerm.get(pid)?.add(key);
      bundle.officerHistory.push({
        id: row.id as string,
        role_title: roleTitle,
        term,
        notes: (row.notes as string) || "",
        source: "manual",
      });
    }

    // Index profiles by normalized email and unambiguous full_name
    const profileByEmail = new Map<string, string>();
    const profileByName = new Map<string, { id: string; count: number }>();
    for (const p of profiles) {
      const emailKey = normalizeLookupKey(p.email);
      if (emailKey) profileByEmail.set(emailKey, p.id);
      const nameKey = normalizeLookupKey(p.full_name);
      if (nameKey) {
        const existing = profileByName.get(nameKey);
        if (existing) {
          existing.count += 1;
        } else {
          profileByName.set(nameKey, { id: p.id, count: 1 });
        }
      }
    }

    for (const entry of leadershipRows ?? []) {
      const emailKey = normalizeLookupKey(entry.email as string | null);
      let matchedId = emailKey ? profileByEmail.get(emailKey) : undefined;
      if (!matchedId) {
        const nameKey = normalizeLookupKey(entry.full_name as string | null);
        const nameMatch = nameKey ? profileByName.get(nameKey) : undefined;
        if (nameMatch && nameMatch.count === 1) {
          matchedId = nameMatch.id;
        }
      }
      if (!matchedId) continue;

      const bundle = result.get(matchedId);
      if (!bundle) continue;

      const roleTitle = (entry.role_title as string) || "";
      const term = entry.semester_id
        ? (semesterNameById.get(entry.semester_id as string) ?? "Chapter Leadership")
        : "Ongoing / Chapter Leadership";
      const key = `${normalizeLookupKey(roleTitle)}::${normalizeLookupKey(term)}`;
      if (seenRoleTerm.get(matchedId)?.has(key)) continue;
      seenRoleTerm.get(matchedId)?.add(key);

      bundle.officerHistory.push({
        id: `leadership-${entry.id as string}`,
        role_title: roleTitle,
        term,
        notes: (entry.role_description as string) || "",
        source: "leadership",
      });
    }

    return result;
  } catch {
    return result;
  }
}
