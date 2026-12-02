import { CLIPBOARD_APPLIED_PLAN_LIMIT } from "./codec.js";

/** Plan ID sequence plus a bounded memory of applied plans for duplicate protection. */
export function createPlanRegistry() {
  let planSequence = 0;
  const appliedPlans = new Set<number>();

  function markApplied(planId: number): void {
    appliedPlans.add(planId);

    while (appliedPlans.size > CLIPBOARD_APPLIED_PLAN_LIMIT) {
      const oldestPlanId = appliedPlans.values().next().value;

      if (oldestPlanId === undefined) {
        break;
      }

      appliedPlans.delete(oldestPlanId);
    }
  }

  function nextId(): number {
    planSequence += 1;
    return planSequence;
  }

  function hasApplied(planId: number): boolean {
    return appliedPlans.has(planId);
  }

  return { markApplied, nextId, hasApplied };
}
