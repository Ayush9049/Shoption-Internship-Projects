import { redirect } from "next/navigation";

export default function GroupSettingsRedirectPage() {
  redirect("/settings/organisation-settings?tab=group");
}
