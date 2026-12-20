import type { AmountType, SourceType, VerificationStatus } from "./types";

/**
 * Formats an INR currency amount with Indian digit grouping (e.g., ₹1,25,000).
 */
export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? "-" : "";
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return `${sign}₹${formatted}`;
}

export function formatAmountTypeLabel(type: AmountType): string {
  switch (type) {
    case "billed_amount":
      return "Billed amount";
    case "package_rate":
      return "Package rate";
    case "provider_quote":
      return "Provider quote";
    case "estimate":
      return "Indicative estimate";
  }
}

export function formatSourceTypeLabel(type: SourceType): string {
  switch (type) {
    case "official":
      return "Official source";
    case "provider_supplied":
      return "Provider-supplied";
    case "user_uploaded":
      return "User-uploaded";
    case "model_inferred":
      return "Model-inferred";
    case "synthetic":
      return "Synthetic demo data";
  }
}

export function formatVerificationLabel(status: VerificationStatus): string {
  switch (status) {
    case "verified":
      return "Verified";
    case "provisional":
      return "Provisional";
    case "unverified":
      return "Unverified";
    case "stale":
      return "Stale — verify before relying";
  }
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
