import { describe, expect, it } from "vitest";
import {
  attachProfileAvatars,
  resolveLeadershipPhotoUrl,
  type ProfileAvatarLookupRow,
} from "./leadership-photos";
import type { LeadershipEntry } from "./types";

function makeEntry(overrides: Partial<LeadershipEntry> = {}): LeadershipEntry {
  return {
    id: "entry-1",
    full_name: "Michael Capitani",
    role_title: "Webmaster",
    role_group: "committee_chairs",
    role_description: "",
    email: "hkn.website@umich.edu",
    photo_url: null,
    semester_id: null,
    sort_order: 1,
    is_active: true,
    ...overrides,
  };
}

describe("attachProfileAvatars & resolveLeadershipPhotoUrl", () => {
  const profiles: ProfileAvatarLookupRow[] = [
    {
      full_name: "Michael Capitani",
      email: "mcap@umich.edu",
      avatar_url: "https://example.supabase.co/storage/v1/object/public/public-assets/avatars/mcap.jpg",
    },
    {
      full_name: "Albert Chen",
      email: "chenalb@umich.edu",
      avatar_url: "https://lh3.googleusercontent.com/a/albert-avatar",
    },
    {
      full_name: "Jordan Lee",
      email: "jlee1@umich.edu",
      avatar_url: "https://example.supabase.co/avatars/jlee1.jpg",
    },
    {
      full_name: "Jordan Lee",
      email: "jlee2@umich.edu",
      avatar_url: null,
    },
    {
      full_name: "Unsafe User",
      email: "unsafe@umich.edu",
      avatar_url: "javascript:alert(1)",
    },
  ];

  it("defaults to profile avatar matched by full name when entry uses a shared committee email", () => {
    const [entry] = attachProfileAvatars([makeEntry()], profiles);
    expect(entry.profile_avatar_url).toBe(
      "https://example.supabase.co/storage/v1/object/public/public-assets/avatars/mcap.jpg"
    );
    expect(resolveLeadershipPhotoUrl(entry)).toBe(entry.profile_avatar_url);
  });

  it("matches case-insensitively and ignores extra whitespace in full_name", () => {
    const [entry] = attachProfileAvatars(
      [makeEntry({ full_name: "  albert   CHEN  " })],
      profiles
    );
    expect(resolveLeadershipPhotoUrl(entry)).toBe(
      "https://lh3.googleusercontent.com/a/albert-avatar"
    );
  });

  it("prefers custom photo_url override over profile avatar", () => {
    const [entry] = attachProfileAvatars(
      [makeEntry({ photo_url: "https://example.supabase.co/leadership/custom.jpg" })],
      profiles
    );
    expect(entry.profile_avatar_url).toBe(
      "https://example.supabase.co/storage/v1/object/public/public-assets/avatars/mcap.jpg"
    );
    expect(resolveLeadershipPhotoUrl(entry)).toBe(
      "https://example.supabase.co/leadership/custom.jpg"
    );
  });

  it("matches by personal email even when full_name differs or is ambiguous", () => {
    const [entry] = attachProfileAvatars(
      [
        makeEntry({
          full_name: "Jordan Lee",
          email: "JLEE1@umich.edu",
        }),
      ],
      profiles
    );
    expect(resolveLeadershipPhotoUrl(entry)).toBe(
      "https://example.supabase.co/avatars/jlee1.jpg"
    );
  });

  it("does not guess an avatar when multiple profiles share the same full_name and email does not match", () => {
    const [entry] = attachProfileAvatars(
      [
        makeEntry({
          full_name: "Jordan Lee",
          email: "hkn-events@umich.edu",
        }),
      ],
      profiles
    );
    expect(entry.profile_avatar_url).toBeNull();
    expect(resolveLeadershipPhotoUrl(entry)).toBeNull();
  });

  it("rejects unsafe avatar URLs", () => {
    const [entry] = attachProfileAvatars(
      [makeEntry({ full_name: "Unsafe User", email: "unsafe@umich.edu" })],
      profiles
    );
    expect(entry.profile_avatar_url).toBeNull();
    expect(resolveLeadershipPhotoUrl(entry)).toBeNull();
  });
});
