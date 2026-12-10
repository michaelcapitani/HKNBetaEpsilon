import { redirect } from "next/navigation";

export default function InvitationRequirementsRedirect() {
  redirect("/requirements?tab=invitation");
}
