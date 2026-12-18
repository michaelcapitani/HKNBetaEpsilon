import type { UserProfile } from "@/lib/auth/policy";
import { canAccessAdminConsole, isHknMember } from "@/lib/auth/policy";

export interface CommandItem {
  id: string;
  label: string;
  description: string;
  group: "Public" | "Member Portal" | "Admin Console" | "Actions";
  href?: string;
  shortcut?: string;
  keywords?: string[];
  actionId?: "toggle-theme" | "open-shortcuts" | "report-bug";
}

export interface ShortcutEntry {
  keys: string[];
  label: string;
  group: "General" | "Navigation (G then key)";
}

export const SHORTCUT_ENTRIES: ShortcutEntry[] = [
  { keys: ["D"], label: "Toggle Light / Dark mode", group: "General" },
  { keys: ["⌘K", "/"], label: "Open Quick Jump command palette", group: "General" },
  { keys: ["?"], label: "Show keyboard shortcuts", group: "General" },
  { keys: ["Esc"], label: "Close menus, dialogs, or drawers", group: "General" },
  { keys: ["G", "H"], label: "Go to Home", group: "Navigation (G then key)" },
  { keys: ["G", "S"], label: "Go to Advising & Peer Tutoring", group: "Navigation (G then key)" },
  { keys: ["G", "R"], label: "Go to Requirements", group: "Navigation (G then key)" },
  { keys: ["G", "E"], label: "Go to Events", group: "Navigation (G then key)" },
  { keys: ["G", "L"], label: "Go to Leadership", group: "Navigation (G then key)" },
  { keys: ["G", "C"], label: "Go to Companies & Sponsors", group: "Navigation (G then key)" },
  { keys: ["G", "M"], label: "Go to Member Directory", group: "Navigation (G then key)" },
  { keys: ["G", "P"], label: "Go to My Progress", group: "Navigation (G then key)" },
  { keys: ["G", "V"], label: "Go to Elections & Voting", group: "Navigation (G then key)" },
  { keys: ["G", "A"], label: "Go to Admin Console", group: "Navigation (G then key)" },
];

/**
 * Returns true if the event target is an interactive text-entry element
 * where single-key shortcuts must never fire.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
  };
  const tag = el.tagName?.toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  if (el.isContentEditable) return true;
  if (el.getAttribute?.("role") === "textbox") return true;
  return false;
}

export function getCommandItems(profile: UserProfile | null): CommandItem[] {
  const items: CommandItem[] = [
    {
      id: "home",
      label: "Home",
      description: "IEEE-HKN Beta Epsilon Chapter overview",
      group: "Public",
      href: "/",
      shortcut: "G H",
      keywords: ["landing", "start", "index"],
    },
    {
      id: "tutoring",
      label: "Advising & Peer Tutoring",
      description: "Free drop-in EECS advising, coursework help & career chats",
      group: "Public",
      href: "/tutoring",
      shortcut: "G S",
      keywords: ["tutoring", "advising", "career", "services", "eecs", "office hours", "help"],
    },
    {
      id: "db-cafe",
      label: "The dB Cafe",
      description: "EECS Building lounge hours & student menu",
      group: "Public",
      href: "/db-cafe",
      keywords: ["cafe", "food", "snacks", "coffee", "ramen"],
    },
    {
      id: "photocomp",
      label: "Photocomp",
      description: "Chapter photography contest gallery, voting & submissions",
      group: "Public",
      href: "/photocomp",
      keywords: ["photo", "photography", "contest", "gallery", "vote"],
    },
    {
      id: "requirements",
      label: "Requirements",
      description: "Invitation criteria, electee tracks & active standing",
      group: "Public",
      href: "/requirements",
      shortcut: "G R",
      keywords: ["electing", "invitation", "active", "credits"],
    },
    {
      id: "events",
      label: "Events",
      description: "Chapter schedule, shifts, RSVP & calendar feeds",
      group: "Public",
      href: "/events",
      shortcut: "G E",
      keywords: ["calendar", "rsvp", "shifts", "schedule"],
    },
    {
      id: "leadership",
      label: "Leadership & Bylaws",
      description: "Executive Board, advisors & chapter governance",
      group: "Public",
      href: "/leadership",
      shortcut: "G L",
      keywords: ["officers", "advisors", "board", "bylaws"],
    },
    {
      id: "awards",
      label: "Awards & Traditions",
      description: "Chapter honors, Professor of the Year & Faculty Mixer",
      group: "Public",
      href: "/awards",
      keywords: ["awards", "professor", "mixer", "key", "outstanding"],
    },
    {
      id: "companies",
      label: "Companies & Events",
      description: "Corporate events, recruiting mixers & partners",
      group: "Public",
      href: "/companies",
      shortcut: "G C",
      keywords: ["sponsors", "recruiting", "corporate"],
    },
    {
      id: "documents",
      label: "Documents & Bylaws",
      description: "Chapter bylaws, constitution & governance docs",
      group: "Public",
      href: "/leadership#governance",
      keywords: ["bylaws", "constitution", "governance", "docs", "documents"],
    },
  ];

  if (profile) {
    items.push(
      {
        id: "members",
        label: "Member Directory",
        description: "Browse chapter members, majors & contact preferences",
        group: "Member Portal",
        href: "/members",
        shortcut: "G M",
        keywords: ["directory", "roster", "people"],
      },
      {
        id: "profile",
        label: "My Profile",
        description: "Edit profile info, résumé upload & contact settings",
        group: "Member Portal",
        href: "/profile",
        keywords: ["account", "resume", "settings"],
      }
    );

    if (isHknMember(profile)) {
      items.push(
        {
          id: "progress",
          label: "My Progress",
          description: "Track approved & projected credits and requirements",
          group: "Member Portal",
          href: "/progress",
          shortcut: "G P",
          keywords: ["credits", "hours", "standing", "electee"],
        },
        {
          id: "elections",
          label: "Elections",
          description: "Officer nominations & secret ballot voting",
          group: "Member Portal",
          href: "/elections",
          shortcut: "G V",
          keywords: ["vote", "ballot", "nominations"],
        },
        {
          id: "reimbursements",
          label: "Reimbursements",
          description: "Submit expense receipts & confirm past event financials",
          group: "Member Portal",
          href: "/reimbursements",
          keywords: ["finance", "treasury", "receipt", "expense", "venmo", "zelle"],
        }
      );
    }

    if (canAccessAdminConsole(profile)) {
      items.push(
        {
          id: "admin-overview",
          label: "Admin · Overview",
          description: "Officer & admin console dashboard",
          group: "Admin Console",
          href: "/admin",
          shortcut: "G A",
          keywords: ["console", "officer", "dashboard"],
        },
        {
          id: "admin-members",
          label: "Admin · Members & Roles",
          description: "Manage roles, CSV imports & electee requests",
          group: "Admin Console",
          href: "/admin/members",
          keywords: ["csv", "permissions", "roles", "electee"],
        },
        {
          id: "admin-events",
          label: "Admin · Events & Shifts",
          description: "Create events, QR check-ins & attendance credits",
          group: "Admin Console",
          href: "/admin/events",
          keywords: ["qr", "attendance", "shifts"],
        },
        {
          id: "admin-progress",
          label: "Admin · Progress Matrix",
          description: "Chapter-wide standings, checklists & CSV export",
          group: "Admin Console",
          href: "/admin/progress",
          keywords: ["matrix", "export", "checklist"],
        },
        {
          id: "admin-semesters",
          label: "Admin · Semesters",
          description: "Configure active semester & requirement rules",
          group: "Admin Console",
          href: "/admin/semesters",
          keywords: ["rules", "term", "semester"],
        },
        {
          id: "admin-resumes",
          label: "Admin · Resume Book",
          description: "Download résumé ZIP packets & recruiter links",
          group: "Admin Console",
          href: "/admin/resumes",
          keywords: ["recruiter", "zip", "pdf"],
        },
        {
          id: "admin-elections",
          label: "Admin · Elections",
          description: "Manage nomination windows, ballots & tallies",
          group: "Admin Console",
          href: "/admin/elections",
          keywords: ["tally", "ballot", "nominations"],
        },
        {
          id: "admin-announcements",
          label: "Admin · Announcements",
          description: "Send targeted chapter email broadcasts",
          group: "Admin Console",
          href: "/admin/announcements",
          keywords: ["email", "broadcast", "mailer"],
        },
        {
          id: "admin-content",
          label: "Admin · Content CMS",
          description: "Edit public site Markdown copy & metrics",
          group: "Admin Console",
          href: "/admin/content",
          keywords: ["markdown", "cms", "copy"],
        },
        {
          id: "admin-leadership",
          label: "Admin · Leadership",
          description: "Manage Executive Board & Advisors roster",
          group: "Admin Console",
          href: "/admin/leadership",
          keywords: ["officers", "advisors", "headshots"],
        },
        {
          id: "admin-sponsors",
          label: "Admin · Sponsors",
          description: "Manage corporate sponsor tiers & logos",
          group: "Admin Console",
          href: "/admin/sponsors",
          keywords: ["corporate", "partners", "tiers"],
        },
        {
          id: "admin-finance",
          label: "Admin · Treasury & Finance",
          description: "Budgets, ledger, dB Cafe revenue & reimbursement queue",
          group: "Admin Console",
          href: "/admin/finance",
          keywords: ["treasurer", "budget", "reimbursements", "soas", "pnl"],
        },
        {
          id: "db-cafe-pos",
          label: "dB Cafe · POS Register",
          description: "Launch point-of-sale register for cafe shifts",
          group: "Admin Console",
          href: "/db-cafe/pos",
          keywords: ["pos", "register", "checkout", "cafe", "sales"],
        },
        {
          id: "admin-db-cafe",
          label: "Admin · dB Cafe & Inventory",
          description: "Edit cafe hours, menu pricing, inventory & register settings",
          group: "Admin Console",
          href: "/admin/db-cafe",
          keywords: ["cafe", "menu", "inventory", "stock", "pos"],
        },
        {
          id: "admin-photocomp",
          label: "Admin · Photocomp",
          description: "Manage photo rounds, moderation, winners & ZIP exports",
          group: "Admin Console",
          href: "/admin/photocomp",
          keywords: ["photo", "contest", "moderation", "winners"],
        },
        {
          id: "admin-nationals",
          label: "Admin · Nationals Hub",
          description: "14-day Activity Reports, Annual Rollup, Induction CSV & vTools",
          group: "Admin Console",
          href: "/admin/nationals",
          keywords: ["nationals", "vtools", "induction", "report", "activity"],
        },
        {
          id: "admin-feedback",
          label: "Admin · Feedback & Issues",
          description: "Triage bug reports, suggestions & site feedback",
          group: "Admin Console",
          href: "/admin/feedback",
          keywords: ["feedback", "issues", "bugs", "triage", "support"],
        }
      );
    }
  } else {
    items.push({
      id: "login",
      label: "Sign In (@umich.edu)",
      description: "Authenticate with University of Michigan Google",
      group: "Actions",
      href: "/login",
      keywords: ["auth", "login", "google"],
    });
  }

  items.push(
    {
      id: "action-theme",
      label: "Toggle Dark / Light Mode",
      description: "Switch between Light and Dark Navy themes",
      group: "Actions",
      shortcut: "D",
      actionId: "toggle-theme",
      keywords: ["dark", "light", "theme", "appearance"],
    },
    {
      id: "action-shortcuts",
      label: "Keyboard Shortcuts",
      description: "View all available keyboard shortcuts",
      group: "Actions",
      shortcut: "?",
      actionId: "open-shortcuts",
      keywords: ["help", "keys", "hotkeys"],
    },
    {
      id: "action-bug",
      label: "Submit Feedback / Report Issue",
      description: "Report a bug, share feedback, or suggest a feature",
      group: "Actions",
      actionId: "report-bug",
      keywords: ["issue", "feedback", "bug", "feature"],
    }
  );

  return items;
}

export function filterCommandItems(items: CommandItem[], query: string): CommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;

  const tokens = q.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const haystack = [
      item.label,
      item.description,
      item.group,
      item.href ?? "",
      ...(item.keywords ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

export function resolveGoChordRoute(
  key: string,
  profile: UserProfile | null
): string | null {
  switch (key.toLowerCase()) {
    case "h":
      return "/";
    case "s":
      return "/tutoring";
    case "r":
      return "/requirements";
    case "e":
      return "/events";
    case "l":
      return "/leadership";
    case "c":
      return "/companies";
    case "m":
      return profile ? "/members" : null;
    case "p":
      return isHknMember(profile) ? "/progress" : null;
    case "v":
      return isHknMember(profile) ? "/elections" : null;
    case "a":
      return canAccessAdminConsole(profile) ? "/admin" : null;
    default:
      return null;
  }
}
