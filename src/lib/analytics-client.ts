import type { AnalyticsEventName, UserRole } from "./types";

/**
 * Fires minimized product analytics without raw health details (PRD Section 15.2 & 17.2).
 */
export async function trackEvent(params: {
  name: AnalyticsEventName;
  route: string;
  role?: UserRole;
  meta?: Record<string, string | number | boolean>;
}) {
  try {
    await fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: params.name,
        route: params.route,
        role: params.role ?? "patient",
        meta: params.meta ?? {},
      }),
    });
  } catch {
    // Non-blocking telemetry: fail silently without disrupting UX
  }
}
