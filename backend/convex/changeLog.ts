import { ConvexError, v } from "convex/values";
import { query } from "./_generated/server";
import { hasRight, requireActiveAccess } from "./lib/authz";

/**
 * List Family-level Change log entries (Guardians or members with `history.view`, #3).
 */
export const listFamilyLog = query({
  args: {
    familyId: v.id("families"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const access = await requireActiveAccess(ctx, args.familyId);
    if (!access.isGuardian && !hasRight(access, "history.view")) {
      throw new ConvexError({
        code: "FORBIDDEN",
        message: "Only Guardians or members with history.view can read the Change log.",
      });
    }

    const cap = Math.min(Math.max(args.limit ?? 50, 1), 200);
    return await ctx.db
      .query("changeLog")
      .withIndex("by_familyId_and_createdAt", (q) =>
        q.eq("familyId", args.familyId),
      )
      .order("desc")
      .take(cap);
  },
});
