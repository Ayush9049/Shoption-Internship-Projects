import { redirect } from "next/navigation";

export default function BreakScheduleRedirectPage() {
  redirect("/auto-dialer/time-pause?tab=reasons");
}

