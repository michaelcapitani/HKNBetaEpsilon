import Link from "next/link";
import { Mail } from "lucide-react";
import { HairlineSection } from "@/components/ui/hairline-section";
import { getActiveSemester, getLeadershipEntries } from "@/lib/cms/queries";
import { loadSemesters } from "@/lib/progress/queries";
import {
  findSharedGroupEmail,
  groupAdvisors,
  groupCommitteeChairs,
  LEADERSHIP_GROUP_META,
  sortLeadershipGroup,
  type LeadershipSubgroup,
} from "@/lib/cms/sorting";
import { resolveLeadershipPhotoUrl } from "@/lib/cms/leadership-photos";
import type { LeadershipEntry } from "@/lib/cms/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Leadership",
  description:
    "Executive Board, Committee Chairs, Faculty Advisor, and Chapter Advisors of the IEEE-Eta Kappa Nu Beta Epsilon Chapter at the University of Michigan.",
  alternates: { canonical: "/leadership" },
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function SharedEmailBadge({ email }: { email: string }) {
  return (
    <a
      href={`mailto:${email}`}
      className="inline-flex min-h-[36px] items-center gap-2 border px-3 py-1 font-tech text-xs font-semibold transition-colors hover:opacity-80"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-surface)",
        color: "var(--brand-ieee-blue)",
      }}
    >
      <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
      <span>{email}</span>
    </a>
  );
}

function LeadershipCard({
  entry,
  suppressEmail,
}: {
  entry: LeadershipEntry;
  suppressEmail?: string | null;
}) {
  const entryEmail = entry.email?.trim() || null;
  const photoUrl = resolveLeadershipPhotoUrl(entry);
  const showCardEmail =
    Boolean(entryEmail) &&
    (!suppressEmail ||
      entryEmail!.toLowerCase() !== suppressEmail.trim().toLowerCase());

  return (
    <article
      className="flex flex-col justify-between border p-5 space-y-4"
      style={{
        borderColor: "var(--border-rule)",
        backgroundColor: "var(--bg-canvas)",
        borderTop: "3px solid #002855",
      }}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl}
              alt={entry.full_name}
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 border object-cover"
              style={{ borderColor: "var(--border-rule)" }}
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center bg-[#002855] font-tech text-sm font-bold text-[#FFC72C]"
            >
              {getInitials(entry.full_name)}
            </div>
          )}

          <div className="min-w-0">
            <div
              className="font-tech text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              {entry.role_title}
            </div>
            <h3 className="font-editorial text-lg leading-snug truncate">
              {entry.full_name}
            </h3>
          </div>
        </div>

        {entry.role_description && (
          <p
            className="text-sm leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            {entry.role_description}
          </p>
        )}
      </div>

      {showCardEmail && entryEmail && (
        <div
          className="border-t pt-3"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <a
            href={`mailto:${entryEmail}`}
            className="inline-flex min-h-[44px] items-center gap-2 font-tech text-xs font-semibold hover:underline"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            <Mail className="h-3.5 w-3.5" aria-hidden={true} />
            <span>{entryEmail}</span>
          </a>
        </div>
      )}
    </article>
  );
}

function SubgroupBlock({ subgroup }: { subgroup: LeadershipSubgroup }) {
  return (
    <div className="space-y-4">
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b pb-2.5"
        style={{ borderColor: "var(--border-rule)" }}
      >
        <div className="flex items-baseline gap-2.5">
          <h3 className="font-editorial text-xl font-normal">
            {subgroup.label}
          </h3>
          {subgroup.members.length > 1 && (
            <span
              className="font-tech text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              {subgroup.members.length} members
            </span>
          )}
        </div>
        {subgroup.sharedEmail && (
          <SharedEmailBadge email={subgroup.sharedEmail} />
        )}
      </div>

      <div
        className={
          subgroup.members.length === 2
            ? "grid gap-5 sm:grid-cols-2"
            : subgroup.members.length === 4
              ? "grid gap-5 sm:grid-cols-2"
              : "grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        }
      >
        {subgroup.members.map((entry) => (
          <LeadershipCard
            key={entry.id}
            entry={entry}
            suppressEmail={subgroup.sharedEmail}
          />
        ))}
      </div>
    </div>
  );
}

export default async function LeadershipPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string }>;
}) {
  const [{ semester: semesterSlug }, activeSemester, semesters, allEntries] =
    await Promise.all([
      searchParams,
      getActiveSemester(),
      loadSemesters(),
      getLeadershipEntries(),
    ]);

  const selectedSemester =
    semesters.find((s) => s.slug === semesterSlug) ??
    semesters.find((s) => s.id === activeSemester.id) ??
    activeSemester;

  const semestersWithOfficers = semesters.filter((s) =>
    allEntries.some((e) => e.semester_id === s.id)
  );

  // Show entries linked to the selected semester + ongoing (semester_id === null)
  // Fall back to all active entries if none are linked to the selected semester yet
  const semesterLinked = allEntries.filter(
    (e) => e.semester_id === selectedSemester.id
  );
  const entries =
    semesterLinked.length > 0
      ? allEntries.filter(
          (e) => e.semester_id === selectedSemester.id || !e.semester_id
        )
      : allEntries;

  return (
    <div>
      <section className="bg-[#002855] text-white">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-6 lg:px-10 space-y-4">
          <div className="font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
            Chapter Leadership · {selectedSemester.name}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Officers &amp; Advisors
          </h1>
          <p className="max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
            Meet the student officers, faculty advisor, and chapter advisors
            guiding the IEEE-Eta Kappa Nu Beta Epsilon Chapter.
          </p>

          {semestersWithOfficers.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {semestersWithOfficers.map((sem) => {
                const isSelected = sem.id === selectedSemester.id;
                return (
                  <Link
                    key={sem.id}
                    href={`/leadership?semester=${sem.slug}`}
                    className="inline-flex min-h-[38px] items-center border px-3 font-tech text-xs font-bold uppercase tracking-wider transition-colors"
                    style={{
                      borderColor: isSelected
                        ? "#FFC72C"
                        : "rgba(255,255,255,0.3)",
                      backgroundColor: isSelected
                        ? "rgba(255,199,44,0.15)"
                        : "transparent",
                      color: isSelected ? "#FFC72C" : "#E2E8F0",
                    }}
                  >
                    {sem.name}
                    {sem.is_active ? " · Current" : ""}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {LEADERSHIP_GROUP_META.map((group) => {
        if (group.key === "committee_chairs") {
          const committees = groupCommitteeChairs(entries);
          if (committees.length === 0) return null;

          return (
            <HairlineSection
              key={group.key}
              eyebrow={group.eyebrow}
              eyebrowTone={group.tone}
              title={group.title}
            >
              <div className="space-y-10">
                {committees.map((committee) => (
                  <SubgroupBlock key={committee.label} subgroup={committee} />
                ))}
              </div>
            </HairlineSection>
          );
        }

        if (group.key === "faculty_advisors") {
          const advisorGroups = groupAdvisors(entries);
          if (advisorGroups.length === 0) return null;

          // If only a single advisor subgroup exists, hoist its shared email right into the section header
          if (advisorGroups.length === 1) {
            const only = advisorGroups[0];
            return (
              <HairlineSection
                key={group.key}
                eyebrow={group.eyebrow}
                eyebrowTone={group.tone}
                title={group.title}
                action={
                  only.sharedEmail ? (
                    <SharedEmailBadge email={only.sharedEmail} />
                  ) : undefined
                }
              >
                <div
                  className={
                    only.members.length === 4
                      ? "grid gap-5 sm:grid-cols-2"
                      : "grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
                  }
                >
                  {only.members.map((entry) => (
                    <LeadershipCard
                      key={entry.id}
                      entry={entry}
                      suppressEmail={only.sharedEmail}
                    />
                  ))}
                </div>
              </HairlineSection>
            );
          }

          return (
            <HairlineSection
              key={group.key}
              eyebrow={group.eyebrow}
              eyebrowTone={group.tone}
              title={group.title}
            >
              <div className="space-y-10">
                {advisorGroups.map((subgroup) => (
                  <SubgroupBlock key={subgroup.label} subgroup={subgroup} />
                ))}
              </div>
            </HairlineSection>
          );
        }

        // Executive Board (hoist shared email if 2+ board members share one)
        const items = sortLeadershipGroup(entries, group.key);
        if (items.length === 0) return null;
        const sharedEmail = findSharedGroupEmail(items);

        return (
          <HairlineSection
            key={group.key}
            eyebrow={group.eyebrow}
            eyebrowTone={group.tone}
            title={group.title}
            action={
              sharedEmail ? <SharedEmailBadge email={sharedEmail} /> : undefined
            }
          >
            <div
              className={
                items.length === 4
                  ? "grid gap-5 sm:grid-cols-2"
                  : "grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
              }
            >
              {items.map((entry) => (
                <LeadershipCard
                  key={entry.id}
                  entry={entry}
                  suppressEmail={sharedEmail}
                />
              ))}
            </div>
          </HairlineSection>
        );
      })}
    </div>
  );
}
