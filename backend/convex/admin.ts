import { ConvexError, v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { appendChangeLog } from "./lib/authz";

/**
 * Self-hosted recovery command when a Family has no Guardian left (#3):
 *   npx convex run admin:promoteGuardian '{"membershipId": "..."}'
 */
export const promoteGuardian = internalMutation({
  args: {
    membershipId: v.id("memberships"),
  },
  handler: async (ctx, args) => {
    const membership = await ctx.db.get("memberships", args.membershipId);
    if (!membership || membership.status !== "active") {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Active membership not found.",
      });
    }

    const roles = await ctx.db
      .query("roles")
      .withIndex("by_familyId", (q) => q.eq("familyId", membership.familyId))
      .collect();
    const guardianRole = roles.find((r) => r.isGuardian);
    if (!guardianRole) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Built-in Guardian Role not found for this Family.",
      });
    }

    await ctx.db.patch("memberships", membership._id, {
      roleId: guardianRole._id,
      scopeKind: "all",
      scopedCharacterIds: [],
    });

    await appendChangeLog(ctx, {
      familyId: membership.familyId,
      actorLabel: "self-hosted admin",
      entityType: "membership",
      entityId: membership._id,
      action: "guardian_promoted_by_admin",
      newValue: guardianRole.name,
    });

    return null;
  },
});
