import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/supabase/server";
import {
  getPublicTutoringShifts,
  getTutoringQueueAndDemand,
} from "@/lib/events/tutoring";

export const dynamic = "force-dynamic";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      {
        canManageQueue: false,
        canViewDemandHeatmap: false,
        queueCountsByShift: {},
        signupsByShift: {},
        demandHeatmap: [],
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const canManageQueue = Boolean(
    profile.is_officer ||
      profile.is_admin ||
      profile.is_advisor ||
      profile.membership_status === "active_member" ||
      profile.membership_status === "electee"
  );
  const canViewDemandHeatmap = Boolean(profile.is_officer || profile.is_admin);

  if (!canManageQueue && !canViewDemandHeatmap) {
    return NextResponse.json(
      {
        canManageQueue: false,
        canViewDemandHeatmap: false,
        queueCountsByShift: {},
        signupsByShift: {},
        demandHeatmap: [],
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const shifts = await getPublicTutoringShifts();
  const queueData = await getTutoringQueueAndDemand(
    shifts.map((s) => s.shift_id),
    {
      includeStudentDetails: canManageQueue,
      includeDemandHeatmap: canViewDemandHeatmap,
    }
  );

  return NextResponse.json(
    {
      canManageQueue,
      canViewDemandHeatmap,
      queueCountsByShift: queueData.queueCountsByShift,
      signupsByShift: queueData.signupsByShift,
      demandHeatmap: queueData.demandHeatmap,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
