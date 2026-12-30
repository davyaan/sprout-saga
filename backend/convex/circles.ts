import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  appendChangeLog,
  formatActorLabel,
  requireActiveAccess,
  requireRight,
} from "./lib/authz";

/**
 * List Circles in a Family with their active member IDs.
 * Any active member can see existing Circles so posters can pick Memory audiences (#3).
 */
export const list = query({
  args: { familyId: v.id("families") },
  handler: async (ctx, args) => {
    await requireActiveAccess(ctx, args.familyId);
    const circles = await ctx.db
      .query("circles")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .take(100);

    const allMemberships = await ctx.db
      .query("circleMembers")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .collect();

    const membersByCircle = new Map<string, string[]>();
    for (const cm of allMemberships) {
      const list = membersByCircle.get(cm.circleId) ?? [];
      list.push(cm.membershipId);
      membersByCircle.set(cm.circleId, list);
    }

    return circles.map((c) => ({
      ...c,
      memberIds: membersByCircle.get(c._id) ?? [],
    }));
  },
});

export const create = mutation({
  args: {
    familyId: v.id("families"),
    name: v.string(),
    memberIds: v.optional(v.array(v.id("memberships"))),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "circles.manage");
    const name = args.name.trim();
    if (!name) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Circle name cannot be empty.",
      });
    }

    const circleId = await ctx.db.insert("circles", {
      familyId: args.familyId,
      name,
      createdAt: Date.now(),
    });

    const uniqueMemberIds = Array.from(new Set(args.memberIds ?? []));
    for (const membershipId of uniqueMemberIds) {
      const m = await ctx.db.get("memberships", membershipId);
      if (!m || m.familyId !== args.familyId || m.status !== "active") {
        throw new ConvexError({
          code: "INVALID_MEMBER",
          message: "Circle members must be active Memberships of this Family.",
        });
      }
      await ctx.db.insert("circleMembers", {
        familyId: args.familyId,
        circleId,
        membershipId,
      });
    }

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "circle",
      entityId: circleId,
      action: "created",
      newValue: name,
    });

    return circleId;
  },
});

export const rename = mutation({
  args: {
    familyId: v.id("families"),
    circleId: v.id("circles"),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "circles.manage");
    const circle = await ctx.db.get("circles", args.circleId);
    if (!circle || circle.familyId !== args.familyId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Circle not found." });
    }
    const nextName = args.name.trim();
    if (!nextName) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Circle name cannot be empty.",
      });
    }
    await ctx.db.patch("circles", args.circleId, { name: nextName });

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "circle",
      entityId: args.circleId,
      action: "renamed",
      field: "name",
      oldValue: circle.name,
      newValue: nextName,
    });

    return null;
  },
});

export const setMembers = mutation({
  args: {
    familyId: v.id("families"),
    circleId: v.id("circles"),
    memberIds: v.array(v.id("memberships")),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "circles.manage");
    const circle = await ctx.db.get("circles", args.circleId);
    if (!circle || circle.familyId !== args.familyId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Circle not found." });
    }

    const uniqueMemberIds = Array.from(new Set(args.memberIds));
    for (const membershipId of uniqueMemberIds) {
      const m = await ctx.db.get("memberships", membershipId);
      if (!m || m.familyId !== args.familyId || m.status !== "active") {
        throw new ConvexError({
          code: "INVALID_MEMBER",
          message: "Circle members must be active Memberships of this Family.",
        });
      }
    }

    const existing = await ctx.db
      .query("circleMembers")
      .withIndex("by_circleId", (q) => q.eq("circleId", args.circleId))
      .collect();
    for (const row of existing) {
      await ctx.db.delete("circleMembers", row._id);
    }

    for (const membershipId of uniqueMemberIds) {
      await ctx.db.insert("circleMembers", {
        familyId: args.familyId,
        circleId: args.circleId,
        membershipId,
      });
    }

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "circle",
      entityId: args.circleId,
      action: "members_updated",
      newValue: `${uniqueMemberIds.length} member(s)`,
    });

    return null;
  },
});

export const remove = mutation({
  args: {
    familyId: v.id("families"),
    circleId: v.id("circles"),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "circles.manage");
    const circle = await ctx.db.get("circles", args.circleId);
    if (!circle || circle.familyId !== args.familyId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Circle not found." });
    }

    const members = await ctx.db
      .query("circleMembers")
      .withIndex("by_circleId", (q) => q.eq("circleId", args.circleId))
      .collect();
    for (const row of members) {
      await ctx.db.delete("circleMembers", row._id);
    }

    await ctx.db.delete("circles", args.circleId);

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "circle",
      entityId: args.circleId,
      action: "deleted",
      oldValue: circle.name,
    });

    return null;
  },
});
