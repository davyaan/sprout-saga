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
  labelFr: string;
  rights: ReadonlyArray<{ key: GrantableRight; label: string; labelFr: string }>;
}> = [
  {
    label: "View",
    labelFr: "Lecture",
    rights: [
      { key: "child.view", label: "View Children", labelFr: "Voir les enfants" },
      { key: "profile.view", label: "View Character sheet profile", labelFr: "Voir le profil de la fiche" },
      { key: "pregnancy.view", label: "View Pregnancy / Prologue", labelFr: "Voir la grossesse et le Prologue" },
      { key: "memory.view", label: "View Memories", labelFr: "Voir les souvenirs" },
      { key: "measurement.view", label: "View Measurements", labelFr: "Voir les mesures" },
      { key: "unlock.view", label: "View Milestone Unlocks", labelFr: "Voir les jalons débloqués" },
      { key: "action.view", label: "View others' Caregiver actions", labelFr: "Voir les soins notés par les proches" },
      { key: "badge.view", label: "View others' Badges", labelFr: "Voir les Badges des proches" },
      { key: "history.view", label: "View Change log", labelFr: "Voir le journal des modifications" },
    ],
  },
  {
    label: "Add",
    labelFr: "Ajout",
    rights: [
      { key: "memory.add", label: "Add Memories", labelFr: "Ajouter des souvenirs" },
      { key: "measurement.add", label: "Add Measurements", labelFr: "Noter des mesures" },
      { key: "unlock.add", label: "Unlock Milestones", labelFr: "Débloquer des jalons" },
      { key: "action.log", label: "Log Caregiver actions", labelFr: "Noter des soins quotidiens" },
    ],
  },
  {
    label: "Delegated",
    labelFr: "Délégation",
    rights: [
      { key: "entries.moderate", label: "Moderate others' entries", labelFr: "Modérer les entrées des proches" },
      { key: "members.invite", label: "Invite members (subset only)", labelFr: "Inviter des proches (dans ses propres droits)" },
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
