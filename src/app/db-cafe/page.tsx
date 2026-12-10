import { MarkdownContent } from "@/components/ui/markdown-content";
import { DbCafeClient } from "@/components/services/db-cafe-client";
import { getSiteContentMap } from "@/lib/cms/queries";
import { getDbCafeHours, getDbCafeMenuItems } from "@/lib/cms/db-cafe";

export const revalidate = 60;

export const metadata = {
  title: "The dB Cafe",
  description:
    "Hours and current menu with student-friendly prices at the IEEE-HKN Beta Epsilon dB Cafe in the EECS Building on North Campus.",
  alternates: { canonical: "/db-cafe" },
};

export default async function DbCafePage() {
  const [content, hours, menuItems] = await Promise.all([
    getSiteContentMap(["services_db_cafe"]),
    getDbCafeHours(false),
    getDbCafeMenuItems(false, false),
  ]);

  const doc = content.services_db_cafe;

  return (
    <DbCafeClient
      hours={hours}
      menuItems={menuItems}
      locationSummaryHtml={
        doc?.body_md ? <MarkdownContent source={doc.body_md} /> : null
      }
    />
  );
}
