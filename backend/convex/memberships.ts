import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import {
  appendChangeLog,
  assertAtLeastOneGuardian,
  formatActorLabel,
  hasRight,
  requireActiveAccess,
  requireRight,
} from "./lib/authz";
import { scopeKindValidator } from "./schema";

async function transitionToFormerMember(
  ctx: MutationCtx,
  membership: Doc<"memberships">,
): Promise<void> {
  const user = await ctx.db.get("users", membership.userId);
  const frozenName =
    membership.isAnonymized
      ? "a former member"
      : (user?.displayName ?? user?.email ?? membership.relationshipLabel);

  await ctx.db.patch("memberships", membership._id, {
    status: "former",
    frozenDisplayName: frozenName,
    leftAt: Date.now(),
  });

  // Remove from all Circles
  const circleRows = await ctx.db
    .query("circleMembers")
    .withIndex("by_membershipId", (q) =>
      q.eq("membershipId", membership._id),
    )
    .collect();
  for (const row of circleRows) {
    await ctx.db.delete("circleMembers", row._id);
  }

  // Revoke any pending invites created by this Membership
  const pendingInvites = await ctx.db
    .query("invites")
    .withIndex("by_createdByMembershipId_and_status", (q) =>
      q
        .eq("createdByMembershipId", membership._id)
        .eq("status", "pending"),
    )
    .collect();
  for (const invite of pendingInvites) {
    await ctx.db.patch("invites", invite._id, { status: "revoked" });
  }

  if (user && user.lastFamilyId === membership.familyId) {
    await ctx.db.patch("users", user._id, { lastFamilyId: undefined });
  }
}

/**
 * List Memberships (active and former) in a Family.
 */
export const list = query({
  args: { familyId: v.id("families") },
  handler: async (ctx, args) => {
    await requireActiveAccess(ctx, args.familyId);
    const memberships = await ctx.db
      .query("memberships")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .take(200);

    const roles = await ctx.db
      .query("roles")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .collect();
    const roleMap = new Map(roles.map((r) => [r._id, r]));

    const circleRows = await ctx.db
      .query("circleMembers")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .collect();
    const circlesByMembership = new Map<string, string[]>();
    for (const row of circleRows) {
      const list = circlesByMembership.get(row.membershipId) ?? [];
      list.push(row.circleId);
      circlesByMembership.set(row.membershipId, list);
    }

    const result = [];
    for (const m of memberships) {
      const user = await ctx.db.get("users", m.userId);
      const role = roleMap.get(m.roleId);
      const displayName = m.isAnonymized
        ? "a former member"
        : m.status === "former"
          ? (m.frozenDisplayName ?? "Former member")
          : (user?.displayName ?? user?.email ?? m.relationshipLabel);

      result.push({
        _id: m._id,
        userId: m.userId,
        displayName,
        relationshipLabel: m.isAnonymized
          ? "a former member"
          : m.relationshipLabel,
        roleId: m.roleId,
        roleName: role?.name ?? "Unknown",
        isGuardian: m.status === "active" && Boolean(role?.isGuardian),
        scopeKind: m.scopeKind,
        scopedCharacterIds: m.scopedCharacterIds,
        circleIds: circlesByMembership.get(m._id) ?? [],
        status: m.status,
        joinedAt: m.joinedAt,
        leftAt: m.leftAt ?? null,
      });
    }

    return result;
  },
});

/**
 * Update a Membership's display-only relationship label (own Membership or `members.manage`).
 */
export const updateRelationshipLabel = mutation({
  args: {
    familyId: v.id("families"),
    membershipId: v.id("memberships"),
    relationshipLabel: v.string(),
  },
  handler: async (ctx, args) => {
    const access = await requireActiveAccess(ctx, args.familyId);
    const isSelf = access.membership._id === args.membershipId;
    if (!isSelf && !hasRight(access, "members.manage")) {
      throw new ConvexError({
        code: "FORBIDDEN",
        message: "Only Guardians can edit another member's relationship label.",
      });
    }

    const target = await ctx.db.get("memberships", args.membershipId);
    if (
      !target ||
      target.familyId !== args.familyId ||
      target.status !== "active"
    ) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Active membership not found.",
      });
    }

    const label = args.relationshipLabel.trim();
    if (!label) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Relationship label cannot be empty.",
      });
    }

    await ctx.db.patch("memberships", target._id, {
      relationshipLabel: label,
    });

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "membership",
      entityId: target._id,
      action: "label_updated",
      field: "relationshipLabel",
      oldValue: target.relationshipLabel,
      newValue: label,
    });

    return null;
  },
});

/**
 * Assign a Role to an active member (`members.manage`, Guardian-only).
 * Handles Guardian promotion and demotion, enforcing the last-Guardian invariant (#3, ADR-0004).
 */
export const assignRole = mutation({
  args: {
    familyId: v.id("families"),
    membershipId: v.id("memberships"),
    roleId: v.id("roles"),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "members.manage");
    const target = await ctx.db.get("memberships", args.membershipId);
    if (
      !target ||
      target.familyId !== args.familyId ||
      target.status !== "active"
    ) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Active membership not found.",
      });
    }

    const currentRole = await ctx.db.get("roles", target.roleId);
    const nextRole = await ctx.db.get("roles", args.roleId);
    if (!nextRole || nextRole.familyId !== args.familyId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Role not found." });
    }

    const wasGuardian = Boolean(currentRole?.isGuardian);
    const willBeGuardian = nextRole.isGuardian;

    // Enforce last-Guardian invariant before any demotion (including self-demotion).
    if (wasGuardian && !willBeGuardian) {
      await assertAtLeastOneGuardian(ctx, args.familyId, target._id);
    }

    await ctx.db.patch("memberships", target._id, {
      roleId: nextRole._id,
      ...(willBeGuardian
        ? { scopeKind: "all" as const, scopedCharacterIds: [] }
        : {}),
    });

    const action =
      !wasGuardian && willBeGuardian
        ? "guardian_promoted"
        : wasGuardian && !willBeGuardian
          ? "guardian_demoted"
          : "role_changed";

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "membership",
      entityId: target._id,
      action,
      field: "roleId",
      oldValue: currentRole?.name ?? target.roleId,
      newValue: nextRole.name,
    });

    return null;
  },
});

/**
 * Update a non-Guardian member's Scope (`members.manage`, Guardian-only).
 * Guardians are always all-characters (#3).
 */
export const updateScope = mutation({
  args: {
    familyId: v.id("families"),
    membershipId: v.id("memberships"),
    scopeKind: scopeKindValidator,
    scopedCharacterIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "members.manage");
    const target = await ctx.db.get("memberships", args.membershipId);
    if (
      !target ||
      target.familyId !== args.familyId ||
      target.status !== "active"
    ) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Active membership not found.",
      });
    }

    const role = await ctx.db.get("roles", target.roleId);
    if (role?.isGuardian && args.scopeKind !== "all") {
      throw new ConvexError({
        code: "GUARDIAN_ALWAYS_ALL_SCOPE",
        message: "Guardians always have all-characters Scope.",
      });
    }

    const nextIds =
      args.scopeKind === "all"
        ? []
        : Array.from(new Set(args.scopedCharacterIds));

    await ctx.db.patch("memberships", target._id, {
      scopeKind: args.scopeKind,
      scopedCharacterIds: nextIds,
    });

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "membership",
      entityId: target._id,
      action: "scope_updated",
      field: "scope",
      oldValue:
        target.scopeKind === "all"
          ? "all"
          : `selected(${target.scopedCharacterIds.length})`,
      newValue:
        args.scopeKind === "all" ? "all" : `selected(${nextIds.length})`,
    });

    return null;
  },
});

/**
 * Leave a Family voluntarily (any active member). Enforces the last-Guardian invariant (#3).
 */
export const leave = mutation({
  args: { familyId: v.id("families") },
  handler: async (ctx, args) => {
    const access = await requireActiveAccess(ctx, args.familyId);

    if (access.isGuardian) {
      await assertAtLeastOneGuardian(ctx, args.familyId, access.membership._id);
    }

    await transitionToFormerMember(ctx, access.membership);

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "membership",
      entityId: access.membership._id,
      action: "left",
    });

    return null;
  },
});

/**
 * Remove a member from a Family (`members.manage`, Guardian-only).
 * Enforces the last-Guardian invariant when removing another Guardian (#3).
 */
export const remove = mutation({
  args: {
    familyId: v.id("families"),
    membershipId: v.id("memberships"),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "members.manage");
    const target = await ctx.db.get("memberships", args.membershipId);
    if (
      !target ||
      target.familyId !== args.familyId ||
      target.status !== "active"
    ) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Active membership not found.",
      });
    }

    const targetRole = await ctx.db.get("roles", target.roleId);
    const targetIsGuardian = Boolean(targetRole?.isGuardian);
    if (targetIsGuardian) {
      await assertAtLeastOneGuardian(ctx, args.familyId, target._id);
    }

    await transitionToFormerMember(ctx, target);

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "membership",
      entityId: target._id,
      action: targetIsGuardian ? "guardian_removed" : "member_removed",
      oldValue: target.relationshipLabel,
    });

    return null;
  },
});
