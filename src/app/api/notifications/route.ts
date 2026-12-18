import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isMissingNotificationsTable(error: {
  code?: string;
  message?: string;
}): boolean {
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("user_notifications")
  );
}

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ notifications: [], unreadCount: 0 });
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { notifications: [], unreadCount: 0 },
        { status: 401 }
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json({ notifications: [], unreadCount: 0 });
    }

    const [listResult, countResult] = await Promise.all([
      supabase
        .from("user_notifications")
        .select("id, kind, title, body, href, read_at, created_at")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(25),
      supabase
        .from("user_notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", profile.id)
        .is("read_at", null),
    ]);

    if (listResult.error) {
      if (isMissingNotificationsTable(listResult.error)) {
        return NextResponse.json({ notifications: [], unreadCount: 0 });
      }
      return NextResponse.json(
        { notifications: [], unreadCount: 0, error: "Failed to load notifications." },
        { status: 500 }
      );
    }

    const unreadCount = countResult.error
      ? (listResult.data ?? []).filter((n) => !n.read_at).length
      : (countResult.count ?? 0);

    return NextResponse.json({
      notifications: listResult.data ?? [],
      unreadCount,
    });
  } catch {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ ok: true });
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json({ ok: false, error: "Profile not found" }, { status: 404 });
    }

    let body: { id?: unknown; markAll?: unknown } = {};
    try {
      body = (await request.json()) as { id?: unknown; markAll?: unknown };
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
    }

    const nowIso = new Date().toISOString();

    if (body.markAll === true) {
      const { error } = await supabase
        .from("user_notifications")
        .update({ read_at: nowIso })
        .eq("user_id", profile.id)
        .is("read_at", null);

      if (error && !isMissingNotificationsTable(error)) {
        return NextResponse.json(
          { ok: false, error: "Could not mark notifications as read." },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, read_at: nowIso });
    }

    if (typeof body.id === "string" && UUID_RE.test(body.id)) {
      const { error } = await supabase
        .from("user_notifications")
        .update({ read_at: nowIso })
        .eq("id", body.id)
        .eq("user_id", profile.id)
        .is("read_at", null);

      if (error && !isMissingNotificationsTable(error)) {
        return NextResponse.json(
          { ok: false, error: "Could not mark notification as read." },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, read_at: nowIso });
    }

    return NextResponse.json(
      { ok: false, error: "Provide a valid notification id or markAll: true." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Request failed." },
      { status: 500 }
    );
  }
}
