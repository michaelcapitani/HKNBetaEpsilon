import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/supabase/server";
import {
  canEditSiteContent,
  canManageDbCafe,
  isHknMember,
} from "@/lib/auth/policy";
import {
  getDbCafeMenuItems,
  getDbCafePosAccess,
  type DbCafePosAccess,
} from "@/lib/cms/db-cafe";

export const dynamic = "force-dynamic";

const EMPTY_POS_ACCESS: DbCafePosAccess = {
  canUseRegister: false,
  canManage: false,
  hasActiveShift: false,
  activeShiftSummary: null,
};

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      {
        showHknPrices: false,
        canEdit: false,
        posAccess: EMPTY_POS_ACCESS,
        hknPricesById: {} as Record<string, number>,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const showHknPrices = isHknMember(profile);
  const canEdit = canEditSiteContent(profile) || canManageDbCafe(profile);

  const [posAccess, memberMenu] = await Promise.all([
    getDbCafePosAccess(profile),
    showHknPrices ? getDbCafeMenuItems(false, true) : Promise.resolve([]),
  ]);

  const hknPricesById: Record<string, number> = {};
  for (const item of memberMenu) {
    if (item.hkn_price_cents !== null) {
      hknPricesById[item.id] = item.hkn_price_cents;
    }
  }

  return NextResponse.json(
    {
      showHknPrices,
      canEdit,
      posAccess,
      hknPricesById,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
