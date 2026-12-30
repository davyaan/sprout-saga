import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  appendChangeLog,
  formatActorLabel,
  getActiveMembership,
  requireActiveAccess,
  requireAuthUserId,
  requireRight,
} from "./lib/authz";
import { ALL_RIGHTS, STARTER_CAREGIVER_RIGHTS } from "./lib/rights";

/**
 * Create a new Family (#3):
 * - Creates the built-in Guardian Role (all Rights, non-editable)
 * - Creates the starter Caregiver Role (editable/deletable)
 * - Creates the creator's Guardian Membership (all-characters Scope)
 */
export const create = mutation({
  args: {
    name: v.string(),
    relationshipLabel: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    const user = await ctx.db.get("users", userId);
    if (!user) {
      throw new ConvexError({ code: "UNAUTHENTICATED", message: "User not found." });
    }

    const name = args.name.trim();
    const relationshipLabel = args.relationshipLabel.trim();
    if (!name) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Family name cannot be empty.",
      });
    }
    if (!relationshipLabel) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Relationship label cannot be empty.",
      });
    }

    const now = Date.now();
    const familyId = await ctx.db.insert("families", {
      name,
      createdAt: now,
      createdByUserId: userId,
    });

    const guardianRoleId = await ctx.db.insert("roles", {
      familyId,
      name: "Guardian",
      isGuardian: true,
      rights: [...ALL_RIGHTS],
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("roles", {
      familyId,
      name: "Caregiver",
      isGuardian: false,
      rights: [...STARTER_CAREGIVER_RIGHTS],
      createdAt: now,
      updatedAt: now,
    });

    const membershipId = await ctx.db.insert("memberships", {
      familyId,
      userId,
      relationshipLabel,
      roleId: guardianRoleId,
      scopeKind: "all",
      scopedCharacterIds: [],
      status: "active",
      joinedAt: now,
    });

    await ctx.db.patch("users", userId, { lastFamilyId: familyId });

    await appendChangeLog(ctx, {
      familyId,
      actorMembershipId: membershipId,
      actorLabel: formatActorLabel(user),
      entityType: "family",
      entityId: familyId,
      action: "created",
      newValue: name,
    });

    return { familyId, membershipId, guardianRoleId };
  },
});

/**
 * List all Families where the caller holds an active Membership (for the Family switcher).
 */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireAuthUserId(ctx);
    const user = await ctx.db.get("users", userId);

    const activeMemberships = await ctx.db
      .query("memberships")
      .withIndex("by_userId_and_status", (q) =>
        q.eq("userId", userId).eq("status", "active"),
      )
      .take(100);

    const result = [];
    for (const membership of activeMemberships) {
      const family = await ctx.db.get("families", membership.familyId);
      const role = await ctx.db.get("roles", membership.roleId);
      if (!family || !role) continue;
      result.push({
        familyId: family._id,
        name: family.name,
        membershipId: membership._id,
        relationshipLabel: membership.relationshipLabel,
        roleId: role._id,
        roleName: role.name,
        isGuardian: role.isGuardian,
        rights: role.isGuardian ? [...ALL_RIGHTS] : role.rights,
        scopeKind: membership.scopeKind,
        scopedCharacterIds: membership.scopedCharacterIds,
        isLastUsed: user?.lastFamilyId === family._id,
      });
    }

    return result;
  },
});

/**
 * Remember the last-used Family for default opening (#3).
 */
export const setLastUsed = mutation({
  args: { familyId: v.id("families") },
  handler: async (ctx, args) => {
    const access = await requireActiveAccess(ctx, args.familyId);
    await ctx.db.patch("users", access.userId, { lastFamilyId: args.familyId });
    return null;
  },
});

/**
 * Rename a Family (Guardian only).
 */
export const rename = mutation({
  args: {
    familyId: v.id("families"),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "profile.edit");
    const nextName = args.name.trim();
    if (!nextName) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Family name cannot be empty.",
      });
    }
    const family = await ctx.db.get("families", args.familyId);
    if (!family) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Family not found." });
    }
    const oldName = family.name;
    await ctx.db.patch("families", args.familyId, { name: nextName });

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "family",
      entityId: args.familyId,
      action: "renamed",
      field: "name",
      oldValue: oldName,
      newValue: nextName,
    });
    return null;
  },
});

/**
 * Delete a Family (`family.delete`, Guardian-only).
 * Removes Family records cleanly so a last Guardian can delete the Family when leaving/deleting account.
 */
export const remove = mutation({
  args: { familyId: v.id("families") },
  handler: async (ctx, args) => {
    await requireRight(ctx, args.familyId, "family.delete");

    const memberships = await ctx.db
      .query("memberships")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .collect();

    const invites = await ctx.db
      .query("invites")
      .withIndex("by_familyId_and_status", (q) =>
        q.eq("familyId", args.familyId),
      )
      .collect();
    for (const inv of invites) {
      await ctx.db.delete("invites", inv._id);
    }

    const circleMembers = await ctx.db
      .query("circleMembers")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .collect();
    for (const cm of circleMembers) {
      await ctx.db.delete("circleMembers", cm._id);
    }

    const circles = await ctx.db
      .query("circles")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .collect();
    for (const circle of circles) {
      await ctx.db.delete("circles", circle._id);
    }

    const roles = await ctx.db
      .query("roles")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .collect();
    for (const role of roles) {
      await ctx.db.delete("roles", role._id);
    }

    const logs = await ctx.db
      .query("changeLog")
      .withIndex("by_familyId_and_createdAt", (q) =>
        q.eq("familyId", args.familyId),
      )
      .collect();
    for (const log of logs) {
      await ctx.db.delete("changeLog", log._id);
    }

    for (const m of memberships) {
      const user = await ctx.db.get("users", m.userId);
      if (user && user.lastFamilyId === args.familyId) {
        await ctx.db.patch("users", user._id, { lastFamilyId: undefined });
      }
      await ctx.db.delete("memberships", m._id);
    }

    await ctx.db.delete("families", args.familyId);
    return null;
  },
});

/**
 * Helper query so a removed member can check whether they're still part of a Family
 * and show the neutral "You're no longer part of X" notice (#3).
 */
export const getMyMembershipStatus = query({
  args: { familyId: v.id("families") },
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    const active = await getActiveMembership(ctx, args.familyId, userId);
    if (active) {
      return { status: "active" as const };
    }
    const all = await ctx.db
      .query("memberships")
      .withIndex("by_familyId_and_userId", (q) =>
        q.eq("familyId", args.familyId).eq("userId", userId),
      )
      .collect();
    if (all.length > 0) {
      const family = await ctx.db.get("families", args.familyId);
      return {
        status: "former" as const,
        familyName: family?.name ?? null,
      };
    }
    return { status: "none" as const };
  },
});
