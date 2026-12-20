import type { CarePlanMilestone } from "@/lib/types";

/**
 * Care Pathway Dependency Optimiser & Duplicate Diagnostic Guard (PRD Section 13).
 * Deterministic DAG topological ordering; never orders clinical tests autonomously.
 */

export interface PathwayOptimisationResult {
  ordered_milestones: CarePlanMilestone[];
  missing_prerequisites: Array<{ milestone_id: string; missing_id: string }>;
  overdue_milestones: string[];
  cycle_detected: boolean;
  duplicate_diagnostic_signals: Array<{
    flag: "possible duplicate - clinician review";
    test_a_id: string;
    test_b_id: string;
    reason: string;
  }>;
  disclaimer: string;
}

function normalizedTestTokens(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !["pre", "post", "check", "test", "panel", "and", "for"].includes(w));
}

export function optimiseCarePathway(
  milestones: CarePlanMilestone[],
  referenceDateIso = "2026-12-20"
): PathwayOptimisationResult {
  const byId = new Map(milestones.map((m) => [m.id, m]));
  const missingPrerequisites: Array<{ milestone_id: string; missing_id: string }> = [];
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const m of milestones) {
    inDegree.set(m.id, 0);
    adj.set(m.id, []);
  }

  for (const m of milestones) {
    for (const prereq of m.prerequisiteIds ?? []) {
      if (!byId.has(prereq)) {
        missingPrerequisites.push({ milestone_id: m.id, missing_id: prereq });
        continue;
      }
      adj.get(prereq)?.push(m.id);
      inDegree.set(m.id, (inDegree.get(m.id) ?? 0) + 1);
    }
  }

  // Kahn's topological sort
  const queue: CarePlanMilestone[] = [];
  for (const m of milestones) {
    if ((inDegree.get(m.id) ?? 0) === 0) queue.push(m);
  }
  queue.sort((a, b) => a.targetDate.localeCompare(b.targetDate));

  const ordered: CarePlanMilestone[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    ordered.push(current);
    for (const nextId of adj.get(current.id) ?? []) {
      const nextDeg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg === 0) {
        const nextNode = byId.get(nextId);
        if (nextNode) queue.push(nextNode);
      }
    }
  }

  const cycleDetected = ordered.length !== milestones.length;

  const overdueMilestones = milestones
    .filter((m) => m.status !== "completed" && m.targetDate < referenceDateIso)
    .map((m) => m.id);

  // Duplicate diagnostic similarity signal (PRD 13.2)
  const tests = milestones.filter((m) => m.type === "Tests");
  const duplicates: PathwayOptimisationResult["duplicate_diagnostic_signals"] = [];
  for (let i = 0; i < tests.length; i += 1) {
    const tA = normalizedTestTokens(tests[i].title);
    for (let j = i + 1; j < tests.length; j += 1) {
      const tB = new Set(normalizedTestTokens(tests[j].title));
      const overlap = tA.filter((tok) => tB.has(tok));
      if (overlap.length >= 1) {
        duplicates.push({
          flag: "possible duplicate - clinician review",
          test_a_id: tests[i].id,
          test_b_id: tests[j].id,
          reason: `Shared diagnostic tokens (${overlap.join(", ")}). Clinician review required; never skip a test automatically.`,
        });
      }
    }
  }

  return {
    ordered_milestones: cycleDetected ? milestones : ordered,
    missing_prerequisites: missingPrerequisites,
    overdue_milestones: overdueMilestones,
    cycle_detected: cycleDetected,
    duplicate_diagnostic_signals: duplicates,
    disclaimer:
      "Scheduling & dependency organisation only. Does not autonomously order, cancel, or modify clinical care.",
  };
}
