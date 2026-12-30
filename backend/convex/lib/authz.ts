import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { ALL_RIGHTS, type AddRight, type Right } from "./rights";

export type AuthzCtx = QueryCtx | MutationCtx;

export interface ActiveAccess {
  userId: Id<"users">;
  user: Doc<"users">;
  familyId: Id<"families">;
  membership: Doc<"memberships">;
  role: Doc<"roles">;
  isGuardian: boolean;
  rights: ReadonlySet<Right>;
}

/**
 * Resolve the authenticated, non-deleted user ID from Convex Auth.
 */
export async function requireAuthUserId(ctx: AuthzCtx): Promise<Id<"users">> {
  const userId = await getAuthUserId<"users">(ctx);
  if (userId === null) {
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Sign in required.",
    });
  }
  const user = await ctx.db.get("users", userId);
  if (!user || user.deletedAt !== undefined) {
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Account is no longer active.",
    });
  }
  return userId;
}

/**
 * Look up a user's active Membership in a Family (checked fresh on every request).
 */
export async function getActiveMembership(
  ctx: AuthzCtx,
  familyId: Id<"families">,
  userId: Id<"users">,
): Promise<Doc<"memberships"> | null> {
  const rows = await ctx.db
    .query("memberships")
    .withIndex("by_familyId_and_userId", (q) =>
      q.eq("familyId", familyId).eq("userId", userId),
    )
    .collect();
  return rows.find((m) => m.status === "active") ?? null;
}

/**
 * Single entry point for loading the caller's live Role, Rights and Scope in a Family.
 * Nothing is cached client-side; Role edits take effect immediately.
 */
export async function requireActiveAccess(
  ctx: AuthzCtx,
  familyId: Id<"families">,
): Promise<ActiveAccess> {
  const userId = await requireAuthUserId(ctx);
  const user = await ctx.db.get("users", userId);
  if (!user || user.deletedAt !== undefined) {
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Account is no longer active.",
    });
  }

  const membership = await getActiveMembership(ctx, familyId, userId);
  if (!membership) {
    throw new ConvexError({
      code: "NOT_A_MEMBER",
      message: "You are not an active member of this Family.",
    });
  }

  const role = await ctx.db.get("roles", membership.roleId);
  if (!role || role.familyId !== familyId) {
    throw new ConvexError({
      code: "INVALID_ROLE",
      message: "Membership references an invalid Role.",
    });
  }

  const isGuardian = role.isGuardian;
  const rights: ReadonlySet<Right> = isGuardian
    ? new Set<Right>(ALL_RIGHTS)
    : new Set<Right>(role.rights);

  return {
    userId,
    user,
    familyId,
    membership,
    role,
    isGuardian,
    rights,
  };
}

export function hasRight(access: ActiveAccess, right: Right): boolean {
  return access.isGuardian || access.rights.has(right);
}

export async function requireRight(
  ctx: AuthzCtx,
  familyId: Id<"families">,
  right: Right,
): Promise<ActiveAccess> {
  const access = await requireActiveAccess(ctx, familyId);
  if (!hasRight(access, right)) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: `Missing required Right "${right}".`,
    });
  }
  return access;
}

/**
 * Lineage-aware Scope check (ADR-0004):
 * - Guardians and `scopeKind === "all"` see every character.
 * - Selected Scope sees `characterId` OR any Child sprouted from a scoped Pregnancy (`lineageRootId`).
 */
export function isCharacterInScope(
  access: ActiveAccess,
  characterId: string,
  lineageRootId?: string,
): boolean {
  if (access.isGuardian || access.membership.scopeKind === "all") {
    return true;
  }
  const scoped = access.membership.scopedCharacterIds;
  if (scoped.includes(characterId)) {
    return true;
  }
  if (lineageRootId !== undefined && scoped.includes(lineageRootId)) {
    return true;
  }
  return false;
}

export function canViewCharacter(
  access: ActiveAccess,
  kind: "child" | "pregnancy",
  characterId: string,
  lineageRootId?: string,
): boolean {
  const viewRight: Right = kind === "child" ? "child.view" : "pregnancy.view";
  if (!hasRight(access, viewRight)) {
    return false;
  }
  return isCharacterInScope(access, characterId, lineageRootId);
}

export type MemoryAudience =
  | { kind: "everyone" }
  | { kind: "circles"; circleIds: Id<"circles">[] };

/**
 * Single authorization helper for Memory visibility (#3, ADR-0004):
 * Visible iff `memory.view` + any linked character in Scope +
 * (Everyone, OR member of a chosen Circle, OR author, OR Guardian).
 */
export async function canViewMemory(
  ctx: AuthzCtx,
  access: ActiveAccess,
  memory: {
    characterIds: string[];
    lineageRootIds?: string[];
    audience: MemoryAudience;
    authorMembershipId: Id<"memberships">;
  },
): Promise<boolean> {
  if (!hasRight(access, "memory.view")) {
    return false;
  }

  const lineageRoots = memory.lineageRootIds ?? [];
  const inScope =
    memory.characterIds.some((id) => isCharacterInScope(access, id)) ||
    lineageRoots.some((rootId) => isCharacterInScope(access, rootId));
  if (!inScope) {
    return false;
  }

  if (access.isGuardian) {
    return true;
  }
  if (memory.authorMembershipId === access.membership._id) {
    return true;
  }
  if (memory.audience.kind === "everyone") {
    return true;
  }

  const membershipCircles = await ctx.db
    .query("circleMembers")
    .withIndex("by_membershipId", (q) =>
      q.eq("membershipId", access.membership._id),
    )
    .collect();
  const memberCircleIds = new Set(membershipCircles.map((cm) => cm.circleId));
  return memory.audience.circleIds.some((cid) => memberCircleIds.has(cid));
}

/**
 * Editing/deleting your own entries follows from holding the matching `*.add`;
 * editing/deleting others' entries requires `entries.moderate` or Guardian (#3).
 */
export function canEditOrDeleteEntry(
  access: ActiveAccess,
  addRight: AddRight,
  authorMembershipId: Id<"memberships">,
): boolean {
  if (access.isGuardian || hasRight(access, "entries.moderate")) {
    return true;
  }
  return (
    authorMembershipId === access.membership._id && hasRight(access, addRight)
  );
}

/**
 * Single backend invariant run by every Membership mutation (#3, ADR-0004):
 * A Family must always have at least one active Guardian.
 */
export async function assertAtLeastOneGuardian(
  ctx: AuthzCtx,
  familyId: Id<"families">,
  excludeMembershipId?: Id<"memberships">,
): Promise<void> {
  const activeMembers = await ctx.db
    .query("memberships")
    .withIndex("by_familyId_and_status", (q) =>
      q.eq("familyId", familyId).eq("status", "active"),
    )
    .collect();

  const roles = await ctx.db
    .query("roles")
    .withIndex("by_familyId", (q) => q.eq("familyId", familyId))
    .collect();
  const guardianRoleIds = new Set(
    roles.filter((r) => r.isGuardian).map((r) => r._id),
  );

  const remainingGuardians = activeMembers.filter(
    (m) =>
      m._id !== excludeMembershipId && guardianRoleIds.has(m.roleId),
  );

  if (remainingGuardians.length === 0) {
    throw new ConvexError({
      code: "LAST_GUARDIAN",
      message:
        "A Family must always have at least one Guardian. Promote another member or delete the Family first.",
    });
  }
}

export function formatActorLabel(
  user: Doc<"users">,
  membership?: Doc<"memberships">,
): string {
  const name = user.displayName ?? user.email ?? "Caregiver";
  if (membership?.relationshipLabel) {
    return `${name} (${membership.relationshipLabel})`;
  }
  return name;
}

export async function appendChangeLog(
  ctx: MutationCtx,
  entry: {
    familyId: Id<"families">;
    characterId?: string;
    actorMembershipId?: Id<"memberships">;
    actorLabel: string;
    entityType:
      | "family"
      | "role"
      | "circle"
      | "membership"
      | "invite"
      | "profile";
    entityId: string;
    action: string;
    field?: string;
    oldValue?: string;
    newValue?: string;
  },
): Promise<void> {
  await ctx.db.insert("changeLog", {
    ...entry,
    createdAt: Date.now(),
  });
}
