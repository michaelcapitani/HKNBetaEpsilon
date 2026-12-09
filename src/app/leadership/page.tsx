import Link from "next/link";
import { Mail } from "lucide-react";
import { HairlineSection } from "@/components/ui/hairline-section";
import { getLeadershipEntries } from "@/lib/cms/queries";
import { DEFAULT_ACTIVE_SEMESTER } from "@/lib/cms/defaults";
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

export const revalidate = 300;

export const metadata = {
  title: "Leadership",
  description:
    "Executive Board, Committee Chairs, Faculty Advisor, and Chapter Advisors of the IEEE-Eta Kappa Nu Beta Epsilon Chapter at the University of Michigan.",
  alternates: { canonical: "/leadership" },
};

function getInitials(name: string): string {
  return name
    .replace(/&/g, " ")
    .split(/\s+/)
    .filter((part) => /^[A-Za-z0-9]/.test(part))
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function SharedEmailBadge({ email }: { email: string }) {
  return (
    <a
      href={`mailto:${email}`}
      className="inline-flex min-h-[44px] items-center gap-2 border px-3.5 font-tech text-xs font-semibold transition-colors hover:opacity-80"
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
      className="flex flex-col justify-between border-t-2 pt-5 space-y-3"
      style={{
        borderColor: "var(--brand-ieee-blue)",
      }}
    >
      <div className="space-y-3">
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
              className="font-tech text-xs font-semibold uppercase tracking-wider truncate"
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
  const [{ semester: semesterSlug }, semesters, allEntries] = await Promise.all([
    searchParams,
    loadSemesters(),
    getLeadershipEntries(),
  ]);

  const activeSemester =
    semesters.find((s) => s.is_active) ?? semesters[0] ?? DEFAULT_ACTIVE_SEMESTER;

  const selectedSemester =
    semesters.find((s) => s.slug === semesterSlug) ?? activeSemester;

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
      <section
        className="border-b"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-rule)",
        }}
      >
        <div className="mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-14 space-y-4">
          <div
            className="font-tech text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            Chapter Leadership · {selectedSemester.name}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            Officers &amp; Advisors
          </h1>
          <p
            className="max-w-2xl text-sm sm:text-base leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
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
                    className="inline-flex min-h-[44px] items-center border px-3.5 font-ui text-xs font-semibold transition-colors"
                    style={{
                      borderColor: isSelected
                        ? "var(--brand-ieee-blue)"
                        : "var(--border-rule)",
                      backgroundColor: isSelected
                        ? "#002855"
                        : "var(--bg-canvas)",
                      color: isSelected ? "#FFFFFF" : "var(--text-primary)",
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

          const allSingleMember = committees.every((c) => c.members.length === 1);
          if (allSingleMember) {
            const flatChairs = committees.flatMap((c) => c.members);
            const sharedEmail = findSharedGroupEmail(flatChairs);
            return (
              <HairlineSection
                key={group.key}
                title={group.title}
                action={
                  sharedEmail ? <SharedEmailBadge email={sharedEmail} /> : undefined
                }
              >
                <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-4">
                  {flatChairs.map((entry) => (
                    <LeadershipCard
                      key={entry.id}
                      entry={entry}
                      suppressEmail={sharedEmail}
                    />
                  ))}
                </div>
              </HairlineSection>
            );
          }

          return (
            <HairlineSection
              key={group.key}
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
                    only.members.length === 1
                      ? "grid gap-8 lg:grid-cols-12 lg:items-start"
                      : only.members.length === 4
                        ? "grid gap-8 sm:grid-cols-2 xl:grid-cols-4"
                        : "grid gap-8 sm:grid-cols-2 lg:grid-cols-3"
                  }
                >
                  {only.members.length === 1 ? (
                    <>
                      <div className="lg:col-span-5">
                        <LeadershipCard
                          entry={only.members[0]}
                          suppressEmail={only.sharedEmail}
                        />
                      </div>
                      <aside
                        className="border-t-2 pt-5 space-y-2 lg:col-span-7"
                        style={{ borderColor: "var(--border-rule)" }}
                      >
                        <div
                          className="font-tech text-xs font-semibold uppercase tracking-wider"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Advisory Continuity
                        </div>
                        <p
                          className="text-sm leading-relaxed"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          Faculty and chapter advisors provide multi-year
                          continuity across semester officer transitions,
                          supporting IEEE-HKN Beta Epsilon governance, national
                          reporting, and student initiatives within the Michigan
                          EECS department.
                        </p>
                      </aside>
                    </>
                  ) : (
                    only.members.map((entry) => (
                      <LeadershipCard
                        key={entry.id}
                        entry={entry}
                        suppressEmail={only.sharedEmail}
                      />
                    ))
                  )}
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
                  ? "grid gap-8 sm:grid-cols-2 xl:grid-cols-4"
                  : "grid gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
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
