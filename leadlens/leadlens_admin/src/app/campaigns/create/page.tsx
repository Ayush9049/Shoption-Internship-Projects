import { redirect } from "next/navigation";

export default function CreateCampaignRedirect() {
  redirect("/auto-dialer/campaigns/create");
}
