import { redirect } from "next/navigation";

export default function ElectingRequirementsRedirect() {
  redirect("/requirements?tab=electing");
}
