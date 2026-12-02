import { describe, expect, it } from "vitest";
import { parseMemberRosterCsv } from "./csv";

describe("parseMemberRosterCsv", () => {
  it("parses valid rows and strictly defaults open_to_contact to false", () => {
    const csv = [
      "email,full_name,membership_status,major,grad_term,initiation_term",
      'alice@umich.edu,"Alice, Jr.",active,Electrical Engineering,Spring 2027,Fall 2025',
      "bob@umich.edu,Bob Chen,electee,Computer Engineering,Fall 2027,Fall 2026",
      "carol@ieee.org,Carol Patel,alumni,Computer Science,Spring 2022,Winter 2020",
    ].join("\n");

    const result = parseMemberRosterCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(3);
    expect(result.rows[0]).toEqual({
      email: "alice@umich.edu",
      uniqname: "alice",
      full_name: "Alice, Jr.",
      membership_status: "active_member",
      major: "Electrical Engineering",
      grad_term: "Spring 2027",
      initiation_term: "Fall 2025",
      open_to_contact: false,
    });
    expect(result.rows[1].membership_status).toBe("electee");
    expect(result.rows[1].open_to_contact).toBe(false);
    expect(result.rows[2].uniqname).toBeNull();
    expect(result.rows[2].membership_status).toBe("alumni");
    expect(result.rows[2].open_to_contact).toBe(false);
  });

  it("rejects invalid emails, duplicate emails, and unknown statuses", () => {
    const csv = [
      "email,full_name,status",
      "not-an-email,Bad User,electee",
      "dup@umich.edu,First,active",
      "DUP@umich.edu,Second,active",
      "unknown@umich.edu,Third,president",
    ].join("\n");

    const result = parseMemberRosterCsv(csv);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].email).toBe("dup@umich.edu");
    expect(result.errors).toHaveLength(3);
  });

  it("reports missing email header", () => {
    const result = parseMemberRosterCsv("name,status\nAlice,active");
    expect(result.rows).toHaveLength(0);
    expect(result.errors[0].message).toContain("Missing required");
  });
});
