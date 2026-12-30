import { ConvexError, v } from "convex/values";

/**
 * Fixed Rights catalogue for Sprout Saga (#3, ADR-0004).
 * Caregivers hold Rights strictly through Roles, never through relationship labels.
 */
export const GRANTABLE_VIEW_RIGHTS = [
  "child.view",
  "profile.view",
  "pregnancy.view",
  "memory.view",
  "measurement.view",
  "unlock.view",
  "action.view",
  "badge.view",
  "history.view",
] as const;

export const GRANTABLE_ADD_RIGHTS = [
  "memory.add",
  "measurement.add",
  "unlock.add",
  "action.log",
] as const;

export const GRANTABLE_SPECIAL_RIGHTS = [
  "entries.moderate",
  "members.invite",
] as const;

export const GUARDIAN_ONLY_RIGHTS = [
  "profile.edit",
  "members.manage",
  "roles.manage",
  "circles.manage",
  "pregnancy.end",
  "family.delete",
] as const;

export const GRANTABLE_RIGHTS = [
  ...GRANTABLE_VIEW_RIGHTS,
  ...GRANTABLE_ADD_RIGHTS,
  ...GRANTABLE_SPECIAL_RIGHTS,
] as const;

export const ALL_RIGHTS = [
  ...GRANTABLE_RIGHTS,
  ...GUARDIAN_ONLY_RIGHTS,
] as const;

export type Right = (typeof ALL_RIGHTS)[number];
export type GrantableRight = (typeof GRANTABLE_RIGHTS)[number];
export type GuardianOnlyRight = (typeof GUARDIAN_ONLY_RIGHTS)[number];
export type AddRight = (typeof GRANTABLE_ADD_RIGHTS)[number];

/**
 * Starter Caregiver Role created with every Family (#3):
 * all view Rights except `history.view`, plus all add Rights.
 */
export const STARTER_CAREGIVER_RIGHTS: readonly GrantableRight[] = [
  "child.view",
  "profile.view",
  "pregnancy.view",
  "memory.view",
  "measurement.view",
  "unlock.view",
  "action.view",
  "badge.view",
  "memory.add",
  "measurement.add",
  "unlock.add",
  "action.log",
];

const GUARDIAN_ONLY_SET = new Set<string>(GUARDIAN_ONLY_RIGHTS);

/**
 * Every `*.add` / `action.log` Right requires its corresponding `*.view` Right.
 */
export const ADD_TO_VIEW_RIGHT: Record<AddRight, Right> = {
  "memory.add": "memory.view",
  "measurement.add": "measurement.view",
  "unlock.add": "unlock.view",
  "action.log": "action.view",
};

/**
 * Child-scoped Rights that require `child.view`.
 * `pregnancy.view` stands alone. `memory.view` works for either `child.view` or `pregnancy.view` (Prologue).
 */
export const CHILD_ONLY_RIGHTS: readonly Right[] = [
  "profile.view",
  "measurement.view",
  "measurement.add",
  "unlock.view",
  "unlock.add",
  "action.view",
  "action.log",
  "badge.view",
];

export const rightValidator = v.union(
  v.literal("child.view"),
  v.literal("profile.view"),
  v.literal("pregnancy.view"),
  v.literal("memory.view"),
  v.literal("measurement.view"),
  v.literal("unlock.view"),
  v.literal("action.view"),
  v.literal("badge.view"),
  v.literal("history.view"),
  v.literal("memory.add"),
  v.literal("measurement.add"),
  v.literal("unlock.add"),
  v.literal("action.log"),
  v.literal("entries.moderate"),
  v.literal("members.invite"),
  v.literal("profile.edit"),
  v.literal("members.manage"),
  v.literal("roles.manage"),
  v.literal("circles.manage"),
  v.literal("pregnancy.end"),
  v.literal("family.delete"),
);

export function isGuardianOnlyRight(right: Right): boolean {
  return GUARDIAN_ONLY_SET.has(right);
}

/**
 * Deduplicate and validate a custom (non-Guardian) Role's Rights according to ADR-0004:
 * - No Guardian-only Rights
 * - Every `*.add` (and `action.log`) requires its matching `*.view`
 * - Every Child Right requires `child.view` (`pregnancy.view` stands alone)
 * - `memory.view` requires at least `child.view` or `pregnancy.view`
 */
export function validateCustomRoleRights(rights: readonly Right[]): Right[] {
  const unique = Array.from(new Set(rights));
  const set = new Set<Right>(unique);

  for (const right of unique) {
    if (isGuardianOnlyRight(right)) {
      throw new ConvexError({
        code: "GUARDIAN_ONLY_RIGHT",
        message: `Right "${right}" can only be held by the built-in Guardian role.`,
      });
    }
  }

  for (const [addRight, viewRight] of Object.entries(ADD_TO_VIEW_RIGHT) as Array<
    [AddRight, Right]
  >) {
    if (set.has(addRight) && !set.has(viewRight)) {
      throw new ConvexError({
        code: "MISSING_REQUIRED_VIEW_RIGHT",
        message: `Right "${addRight}" requires "${viewRight}".`,
      });
    }
  }

  for (const childRight of CHILD_ONLY_RIGHTS) {
    if (set.has(childRight) && !set.has("child.view")) {
      throw new ConvexError({
        code: "MISSING_CHILD_VIEW_RIGHT",
        message: `Right "${childRight}" requires "child.view".`,
      });
    }
  }

  if (set.has("memory.view") && !set.has("child.view") && !set.has("pregnancy.view")) {
    throw new ConvexError({
      code: "MISSING_CHARACTER_VIEW_RIGHT",
      message: `Right "memory.view" requires "child.view" or "pregnancy.view".`,
    });
  }

  return unique;
}

/**
 * Returns whether `candidate` rights are a subset of `holder` rights (used for no-escalation invites).
 */
export function isRightsSubset(
  candidate: readonly Right[],
  holder: ReadonlySet<Right>,
): boolean {
  return candidate.every((right) => holder.has(right));
}
