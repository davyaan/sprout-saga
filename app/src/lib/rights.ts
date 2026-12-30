export type GrantableRight =
  | "child.view"
  | "profile.view"
  | "pregnancy.view"
  | "memory.view"
  | "measurement.view"
  | "unlock.view"
  | "action.view"
  | "badge.view"
  | "history.view"
  | "memory.add"
  | "measurement.add"
  | "unlock.add"
  | "action.log"
  | "entries.moderate"
  | "members.invite";

export const GRANTABLE_RIGHT_GROUPS: ReadonlyArray<{
  label: string;
  rights: ReadonlyArray<{ key: GrantableRight; label: string }>;
}> = [
  {
    label: "View",
    rights: [
      { key: "child.view", label: "View Children" },
      { key: "profile.view", label: "View Character sheet profile" },
      { key: "pregnancy.view", label: "View Pregnancy / Prologue" },
      { key: "memory.view", label: "View Memories" },
      { key: "measurement.view", label: "View Measurements" },
      { key: "unlock.view", label: "View Milestone Unlocks" },
      { key: "action.view", label: "View others' Caregiver actions" },
      { key: "badge.view", label: "View others' Badges" },
      { key: "history.view", label: "View Change log" },
    ],
  },
  {
    label: "Add",
    rights: [
      { key: "memory.add", label: "Add Memories" },
      { key: "measurement.add", label: "Add Measurements" },
      { key: "unlock.add", label: "Unlock Milestones" },
      { key: "action.log", label: "Log Caregiver actions" },
    ],
  },
  {
    label: "Delegated",
    rights: [
      { key: "entries.moderate", label: "Moderate others' entries" },
      { key: "members.invite", label: "Invite members (subset only)" },
    ],
  },
];

const ADD_TO_VIEW: Partial<Record<GrantableRight, GrantableRight>> = {
  "memory.add": "memory.view",
  "measurement.add": "measurement.view",
  "unlock.add": "unlock.view",
  "action.log": "action.view",
};

const CHILD_ONLY: ReadonlySet<GrantableRight> = new Set([
  "profile.view",
  "measurement.view",
  "measurement.add",
  "unlock.view",
  "unlock.add",
  "action.view",
  "action.log",
  "badge.view",
]);

/**
 * Role editor auto-tick helper (#3):
 * - Checking an add Right auto-checks its view Right.
 * - Checking a Child-only Right auto-checks `child.view`.
 * - Checking `memory.view` without `child.view` or `pregnancy.view` auto-checks `child.view`.
 * - Unchecking a prerequisite Right auto-unchecks any Right that depends on it.
 */
export function toggleRightWithDependencies(
  current: readonly GrantableRight[],
  target: GrantableRight,
  checked: boolean,
): GrantableRight[] {
  const next = new Set<GrantableRight>(current);

  if (checked) {
    next.add(target);
    const requiredView = ADD_TO_VIEW[target];
    if (requiredView) {
      next.add(requiredView);
    }
    if (CHILD_ONLY.has(target)) {
      next.add("child.view");
    }
    if (
      next.has("memory.view") &&
      !next.has("child.view") &&
      !next.has("pregnancy.view")
    ) {
      next.add("child.view");
    }
  } else {
    next.delete(target);
    // Remove any add Right whose view Right was unchecked
    for (const [addRight, viewRight] of Object.entries(ADD_TO_VIEW) as Array<
      [GrantableRight, GrantableRight]
    >) {
      if (viewRight === target) {
        next.delete(addRight);
      }
    }
    // Removing child.view removes all Child-only Rights
    if (target === "child.view") {
      for (const childRight of CHILD_ONLY) {
        next.delete(childRight);
      }
    }
    // Removing both child.view and pregnancy.view removes memory.view & memory.add
    if (!next.has("child.view") && !next.has("pregnancy.view")) {
      next.delete("memory.view");
      next.delete("memory.add");
    }
  }

  return Array.from(next);
}

export function formatConvexError(err: unknown): string {
  if (err && typeof err === "object" && "data" in err) {
    const data = (err as { data?: { message?: string } }).data;
    if (data?.message) return data.message;
  }
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}
