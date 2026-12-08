/**
 * Returns Tailwind CSS classes for Call Outcome badge chips based on label
 * - green for Connected, Interested and Converted;
 * - red for Missed, Failed and Not Interested;
 * - orange for Callback Requested, Callback and Dropped;
 * - red outline for Do Not Call;
 * - grey for No Answer and Other
 */
export function getOutcomeStyle(label: string | null | undefined): {
  container: string;
  dot: string;
} {
  if (!label) {
    return {
      container: "bg-slate-800/60 text-slate-300 border border-slate-700/60",
      dot: "bg-slate-400",
    };
  }

  const clean = label.trim().toLowerCase();

  // Red outline: Do Not Call
  if (clean === "do not call" || clean === "dnc") {
    return {
      container: "bg-rose-950/20 text-rose-400 border border-rose-500/80 shadow-sm",
      dot: "bg-rose-500",
    };
  }

  // Green: Connected, Interested, Converted
  if (
    clean.includes("connected") ||
    clean.includes("interested") ||
    clean.includes("converted")
  ) {
    // If it's "not interested", handle as red!
    if (clean.includes("not interested")) {
      return {
        container: "bg-red-950/40 text-red-400 border border-red-500/30",
        dot: "bg-red-500",
      };
    }
    return {
      container: "bg-emerald-950/40 text-emerald-400 border border-emerald-500/30",
      dot: "bg-emerald-400",
    };
  }

  // Red: Missed, Failed, Not Interested
  if (
    clean.includes("missed") ||
    clean.includes("fail") ||
    clean.includes("not interested")
  ) {
    return {
      container: "bg-red-950/40 text-red-400 border border-red-500/30",
      dot: "bg-red-500",
    };
  }

  // Orange: Callback Requested, Callback, Dropped
  if (clean.includes("callback") || clean.includes("dropped")) {
    return {
      container: "bg-amber-950/40 text-amber-400 border border-amber-500/30",
      dot: "bg-amber-400",
    };
  }

  // Grey: No Answer, Other, Busy, etc.
  return {
    container: "bg-slate-800/60 text-slate-300 border border-slate-700/60",
    dot: "bg-slate-400",
  };
}

/**
 * Returns Tailwind CSS classes for overall sentiment chip:
 * positive green, neutral grey, negative red, mixed amber, anything else a neutral chip
 */
export function getSentimentStyle(sentiment?: string | null): {
  container: string;
  badgeText: string;
} {
  if (!sentiment || !sentiment.trim()) {
    return {
      container: "bg-slate-800/60 text-slate-300 border border-slate-700/60",
      badgeText: "Unknown",
    };
  }

  const s = sentiment.trim().toLowerCase();
  if (s === "positive") {
    return {
      container: "bg-emerald-950/60 text-emerald-300 border border-emerald-500/40",
      badgeText: "Positive",
    };
  }
  if (s === "negative") {
    return {
      container: "bg-red-950/60 text-red-300 border border-red-500/40",
      badgeText: "Negative",
    };
  }
  if (s === "mixed") {
    return {
      container: "bg-amber-950/60 text-amber-300 border border-amber-500/40",
      badgeText: "Mixed",
    };
  }
  if (s === "neutral") {
    return {
      container: "bg-slate-800/80 text-slate-300 border border-slate-700/70",
      badgeText: "Neutral",
    };
  }

  // Anything else: neutral chip with the raw text
  return {
    container: "bg-slate-800/60 text-slate-300 border border-slate-700/60",
    badgeText: sentiment.trim(),
  };
}

/**
 * Formats speaker_mode with underscores replaced and title case
 * e.g. "mono_single_channel" -> "Mono single channel"
 */
export function formatSpeakerMode(speaker_mode?: string | null): string {
  if (!speaker_mode || !speaker_mode.trim()) return "—";
  const cleaned = speaker_mode.trim().replace(/_/g, " ");
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Shortens system_call_id for UI display, e.g. "CL-20261016-01429"
 */
export function formatShortCallId(system_call_id?: string | null, fallbackId?: number): string {
  if (!system_call_id || !system_call_id.trim()) {
    return fallbackId ? `CL-${fallbackId}` : "—";
  }
  const idStr = system_call_id.trim();
  if (idStr.length <= 16) return idStr;
  return `${idStr.slice(0, 8)}...${idStr.slice(-6)}`;
}

/**
 * Checks if a string has a non-blank value after trimming
 */
export function cleanTrim(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}


/**
 * Resolves effective status for a call.
 * A call should only show as 'missed' if it was not picked up (duration_seconds <= 0).
 * If the member received/answered the call and spoke (duration_seconds > 0),
 * it is considered 'completed' (answered).
 */
export function resolveEffectiveCallStatus(
  status: string | null | undefined,
  durationSeconds: number | null | undefined
): string {
  const normStatus = (status || "").trim().toLowerCase();
  const dur = Number(durationSeconds) || 0;
  if (normStatus === "missed" && dur > 0) {
    return "completed";
  }
  return normStatus;
}

/**
 * Resolves effective outcome object for call logs.
 * If outcome was 'Missed' but duration > 0 (picked up), maps it to 'Connected'.
 */
export function resolveEffectiveOutcome<
  T extends { key?: string; label?: string; group?: string } | null | undefined
>(outcome: T, durationSeconds: number | null | undefined): T {
  if (!outcome) return outcome;
  const dur = Number(durationSeconds) || 0;
  const isMissed =
    outcome.label?.trim().toLowerCase() === "missed" ||
    outcome.key?.trim().toLowerCase() === "missed";
  if (isMissed && dur > 0) {
    return {
      ...outcome,
      key: "completed",
      label: "Connected",
    };
  }
  return outcome;
}

/**
 * Normalizes any CallLogItem so that a call only shows as missed if not picked up.
 */
export function normalizeCallLogItem<
  T extends {
    status?: any;
    duration_seconds?: number | null;
    outcome?: any;
    direction?: any;
  }
>(item: T): T {
  if (!item) return item;
  const dur = Number(item.duration_seconds) || 0;
  const isMissedStatus = (item.status || "").trim().toLowerCase() === "missed";
  const isMissedOutcome =
    item.outcome?.label?.trim().toLowerCase() === "missed" ||
    item.outcome?.key?.trim().toLowerCase() === "missed";

  if (dur > 0) {
    if (isMissedStatus) {
      item.status = "completed";
    }
    if (item.outcome && isMissedOutcome) {
      item.outcome = {
        ...item.outcome,
        key: "completed",
        label: "Connected",
      };
    }
  }

  // Handle case where direction was marked 'missed' on some telephony clients
  if (item.direction && (item.direction as string).toLowerCase() === "missed") {
    item.direction = "incoming";
  }

  return item;
}

export interface ContactTagInfo {
  displayName: string | null;
  tag: "Company Number" | "Personal Number" | "Lead" | "Unknown";
  badgeClass: string;
  textClass: string;
}

/**
 * Parses contact name returned by employee service (e.g. "Full Name (Company Number)",
 * "Full Name (Personal Number)", "Full Name (Lead)", or raw contact name) into clean
 * display name and categorisation badge styling.
 */
export function parseEmployeeContactTag(contactName: string | null | undefined): ContactTagInfo {
  if (!contactName || !contactName.trim()) {
    return {
      displayName: null,
      tag: "Unknown",
      badgeClass: "bg-slate-700/40 text-slate-400 border border-slate-600/30",
      textClass: "text-slate-200",
    };
  }

  const trimmed = contactName.trim();
  if (trimmed.endsWith("(Company Number)")) {
    return {
      displayName: trimmed.replace(/\s*\(Company Number\)$/, "").trim(),
      tag: "Company Number",
      badgeClass: "bg-sky-500/20 text-sky-300 border border-sky-500/30",
      textClass: "text-sky-200",
    };
  }

  if (trimmed.endsWith("(Personal Number)")) {
    return {
      displayName: trimmed.replace(/\s*\(Personal Number\)$/, "").trim(),
      tag: "Personal Number",
      badgeClass: "bg-purple-500/20 text-purple-300 border border-purple-500/30",
      textClass: "text-purple-200",
    };
  }

  if (trimmed.endsWith("(Lead)")) {
    return {
      displayName: trimmed.replace(/\s*\(Lead\)$/, "").trim(),
      tag: "Lead",
      badgeClass: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
      textClass: "text-emerald-200",
    };
  }

  return {
    displayName: trimmed,
    tag: "Lead",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
    textClass: "text-emerald-200",
  };
}

/**
 * Resolves contact categorisation tag and badge style for CallLogItem
 * (which contains structured colleague, lead, campaign, and contact_type fields).
 */
export function getCallLogContactTag(call: {
  colleague?: { phone_type?: string | null; full_name?: string | null } | null;
  lead?: { name?: string | null } | null;
  campaign?: { name?: string | null } | null;
  contact_type?: string | null;
  phone_number?: string | null;
}): ContactTagInfo {
  if (call.colleague) {
    const isPersonal = call.colleague.phone_type === "personal";
    return {
      displayName: call.colleague.full_name || null,
      tag: isPersonal ? "Personal Number" : "Company Number",
      badgeClass: isPersonal
        ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
        : "bg-sky-500/20 text-sky-300 border border-sky-500/30",
      textClass: isPersonal ? "text-purple-200" : "text-sky-200",
    };
  }

  if (call.contact_type === "lead" || call.lead || call.campaign) {
    return {
      displayName: call.lead?.name || null,
      tag: "Lead",
      badgeClass: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
      textClass: "text-emerald-200",
    };
  }

  return {
    displayName: null,
    tag: "Unknown",
    badgeClass: "bg-slate-700/40 text-slate-400 border border-slate-600/30",
    textClass: "text-slate-200",
  };
}
