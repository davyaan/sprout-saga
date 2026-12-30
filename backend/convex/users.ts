import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import {
  appendChangeLog,
  assertAtLeastOneGuardian,
  requireAuthUserId,
} from "./lib/authz";

/**
 * Callback invoked by `@convex-dev/auth` when a new account signs up.
 */
export const createUserFromAuth = internalMutation({
  args: {
    method: v.object({
      name: v.literal("usernamePassword"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    return await ctx.db.insert("users", {
      createdAt: Date.now(),
    });
  },
});

/**
 * Current authenticated user profile (null when signed out or deleted).
 */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId<"users">(ctx);
    if (userId === null) {
      return null;
    }
    const user = await ctx.db.get("users", userId);
    if (!user || user.deletedAt !== undefined) {
      return null;
    }
    return {
      _id: user._id,
      displayName: user.displayName ?? null,
      email: user.email ?? null,
      lastFamilyId: user.lastFamilyId ?? null,
      createdAt: user.createdAt,
    };
  },
});

/**
 * Update the signed-in user's display name / contact email.
 */
export const updateProfile = mutation({
  args: {
    displayName: v.optional(v.string()),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    const patch: { displayName?: string; email?: string } = {};
    if (args.displayName !== undefined) {
      const trimmed = args.displayName.trim();
      if (trimmed.length === 0) {
        throw new ConvexError({
          code: "INVALID_INPUT",
          message: "Display name cannot be empty.",
        });
      }
      patch.displayName = trimmed;
    }
    if (args.email !== undefined) {
      patch.email = args.email.trim().toLowerCase();
    }
    await ctx.db.patch("users", userId, patch);
    return null;
  },
});

/**
 * Account deletion (#3):
 * - Enforces the last-Guardian invariant across every active Family.
 * - Transitions every active Membership to Former member (removes from Circles, revokes pending invites).
 * - Anonymises attribution to "a former member" on all Memberships; entries stay with their Families.
 */
export const deleteMyAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireAuthUserId(ctx);
    const allMemberships = await ctx.db
      .query("memberships")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();

    const activeMemberships = allMemberships.filter(
      (m) => m.status === "active",
    );

    // Check last-Guardian invariant across ALL active Families before mutating anything.
    for (const membership of activeMemberships) {
      const role = await ctx.db.get("roles", membership.roleId);
      if (role?.isGuardian) {
        await assertAtLeastOneGuardian(ctx, membership.familyId, membership._id);
      }
    }

    const now = Date.now();
    for (const membership of activeMemberships) {
      // Remove from Circles
      const circleRows = await ctx.db
        .query("circleMembers")
        .withIndex("by_membershipId", (q) =>
          q.eq("membershipId", membership._id),
        )
        .collect();
      for (const row of circleRows) {
        await ctx.db.delete("circleMembers", row._id);
      }

      // Revoke pending invites created by this Membership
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

      await appendChangeLog(ctx, {
        familyId: membership.familyId,
        actorMembershipId: membership._id,
        actorLabel: "a former member",
        entityType: "membership",
        entityId: membership._id,
        action: "account_deleted",
      });
    }

    // Freeze & anonymize every Membership (active and former)
    for (const membership of allMemberships) {
      await ctx.db.patch("memberships", membership._id, {
        status: "former",
        frozenDisplayName: "a former member",
        isAnonymized: true,
        leftAt: membership.leftAt ?? now,
      });
    }

    await ctx.db.patch("users", userId, {
      displayName: undefined,
      email: undefined,
      lastFamilyId: undefined,
      deletedAt: now,
    });

    return null;
  },
});
