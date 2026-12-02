import {
  extractUniqname,
  isValidEmailFormat,
  normalizeEmail,
  type MembershipStatus,
} from "@/lib/auth/policy";
import type { CsvImportRow, CsvParseError, CsvParseResult } from "./types";

const STATUS_ALIASES: Record<string, MembershipStatus> = {
  umich_user: "umich_user",
  umich: "umich_user",
  electee: "electee",
  electees: "electee",
  active_member: "active_member",
  active: "active_member",
  actives: "active_member",
  member: "active_member",
  inactive_member: "inactive_member",
  inactive: "inactive_member",
  alumni: "alumni",
  alum: "alumni",
};

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function normalizeHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function normalizeStatus(raw: string | undefined): MembershipStatus | null {
  if (!raw || !raw.trim()) return "active_member";
  const key = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return STATUS_ALIASES[key] ?? null;
}

/**
 * Parses a chapter roster CSV into pre-seeded profile rows.
 * All imported rows strictly default to `open_to_contact: false` (Do Not Contact)
 * so members must explicitly opt in after signing in and claiming their profile.
 */
export function parseMemberRosterCsv(csvText: string): CsvParseResult {
  const rawLines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) {
    return {
      rows: [],
      errors: [{ line: 1, message: "CSV input is empty." }],
    };
  }

  const headerFields = parseCsvLine(rawLines[0]).map(normalizeHeader);
  const emailIdx = headerFields.findIndex((h) => h === "email" || h === "umich_email");
  const nameIdx = headerFields.findIndex(
    (h) => h === "full_name" || h === "name" || h === "member_name"
  );
  const statusIdx = headerFields.findIndex(
    (h) => h === "membership_status" || h === "status" || h === "role"
  );
  const majorIdx = headerFields.findIndex((h) => h === "major" || h === "department");
  const gradIdx = headerFields.findIndex(
    (h) => h === "grad_term" || h === "graduation" || h === "graduation_term"
  );
  const initIdx = headerFields.findIndex(
    (h) => h === "initiation_term" || h === "initiation" || h === "initiation_semester"
  );

  if (emailIdx === -1) {
    return {
      rows: [],
      errors: [
        {
          line: 1,
          message:
            'Missing required "email" column header. Expected headers like: email,full_name,membership_status,major,grad_term,initiation_term',
        },
      ],
    };
  }

  const rows: CsvImportRow[] = [];
  const errors: CsvParseError[] = [];
  const seenEmails = new Set<string>();

  for (let i = 1; i < rawLines.length; i += 1) {
    const lineNum = i + 1;
    const cols = parseCsvLine(rawLines[i]);
    const rawEmail = cols[emailIdx] ?? "";
    const email = normalizeEmail(rawEmail);

    if (!email || !isValidEmailFormat(email)) {
      errors.push({
        line: lineNum,
        message: `Invalid email address "${rawEmail || "(empty)"}".`,
      });
      continue;
    }

    if (seenEmails.has(email)) {
      errors.push({
        line: lineNum,
        message: `Duplicate email "${email}" skipped.`,
      });
      continue;
    }

    const status = normalizeStatus(statusIdx >= 0 ? cols[statusIdx] : undefined);
    if (!status) {
      errors.push({
        line: lineNum,
        message: `Unrecognized membership_status "${cols[statusIdx]}". Use electee, active_member, inactive_member, alumni, or umich_user.`,
      });
      continue;
    }

    seenEmails.add(email);

    rows.push({
      email,
      uniqname: extractUniqname(email),
      full_name: nameIdx >= 0 ? (cols[nameIdx] ?? "").trim() : "",
      membership_status: status,
      major: majorIdx >= 0 && cols[majorIdx] ? cols[majorIdx].trim() : null,
      grad_term: gradIdx >= 0 && cols[gradIdx] ? cols[gradIdx].trim() : null,
      initiation_term: initIdx >= 0 && cols[initIdx] ? cols[initIdx].trim() : null,
      open_to_contact: false,
    });
  }

  return { rows, errors };
}
