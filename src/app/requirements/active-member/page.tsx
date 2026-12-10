import { redirect } from "next/navigation";

export default function ActiveMemberRequirementsRedirect() {
  redirect("/requirements?tab=active");
}
