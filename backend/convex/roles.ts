import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  appendChangeLog,
  formatActorLabel,
  requireActiveAccess,
  requireRight,
} from "./lib/authz";
import {
  ALL_RIGHTS,
  rightValidator,
  validateCustomRoleRights,
} from "./lib/rights";

/**
 * List all Roles in a Family (active members).
 */
export const list = query({
  args: { familyId: v.id("families") },
  handler: async (ctx, args) => {
    await requireActiveAccess(ctx, args.familyId);
    const roles = await ctx.db
      .query("roles")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .take(100);
    return roles.map((r) => ({
      ...r,
      rights: r.isGuardian ? [...ALL_RIGHTS] : r.rights,
    }));
  },
});

/**
 * Create a custom Role (`roles.manage`, Guardian-only).
 */
export const create = mutation({
  args: {
    familyId: v.id("families"),
    name: v.string(),
    rights: v.array(rightValidator),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "roles.manage");
    const name = args.name.trim();
    if (!name) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Role name cannot be empty.",
      });
    }

    const validatedRights = validateCustomRoleRights(args.rights);
    const now = Date.now();
    const roleId = await ctx.db.insert("roles", {
      familyId: args.familyId,
      name,
      isGuardian: false,
      rights: validatedRights,
      createdAt: now,
      updatedAt: now,
    });

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "role",
      entityId: roleId,
      action: "created",
      newValue: `${name} (${validatedRights.join(", ")})`,
    });

    return roleId;
  },
});

/**
 * Edit a custom Role (`roles.manage`, Guardian-only). Changes apply immediately.
 */
export const update = mutation({
  args: {
    familyId: v.id("families"),
    roleId: v.id("roles"),
    name: v.optional(v.string()),
    rights: v.optional(v.array(rightValidator)),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "roles.manage");
    const role = await ctx.db.get("roles", args.roleId);
    if (!role || role.familyId !== args.familyId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Role not found." });
    }
    if (role.isGuardian) {
      throw new ConvexError({
        code: "CANNOT_EDIT_GUARDIAN_ROLE",
        message: "The built-in Guardian role cannot be edited.",
      });
    }

    const nextName =
      args.name !== undefined ? args.name.trim() : role.name;
    if (!nextName) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Role name cannot be empty.",
      });
    }

    const nextRights =
      args.rights !== undefined
        ? validateCustomRoleRights(args.rights)
        : role.rights;

    await ctx.db.patch("roles", args.roleId, {
      name: nextName,
      rights: nextRights,
      updatedAt: Date.now(),
    });

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "role",
      entityId: args.roleId,
      action: "updated",
      oldValue: `${role.name} (${role.rights.join(", ")})`,
      newValue: `${nextName} (${nextRights.join(", ")})`,
    });

    return null;
  },
});

/**
 * Delete a custom Role (`roles.manage`, Guardian-only).
 * If any active member (or pending invite) references this Role, a `replacementRoleId` is required (#3).
 */
export const remove = mutation({
  args: {
    familyId: v.id("families"),
    roleId: v.id("roles"),
    replacementRoleId: v.optional(v.id("roles")),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "roles.manage");
    const role = await ctx.db.get("roles", args.roleId);
    if (!role || role.familyId !== args.familyId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Role not found." });
    }
    if (role.isGuardian) {
      throw new ConvexError({
        code: "CANNOT_DELETE_GUARDIAN_ROLE",
        message: "The built-in Guardian role cannot be deleted.",
      });
    }

    const allMemberships = await ctx.db
      .query("memberships")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .collect();
    const affectedActive = allMemberships.filter(
      (m) => m.status === "active" && m.roleId === args.roleId,
    );
    const affectedPendingInvites = (
      await ctx.db
        .query("invites")
        .withIndex("by_familyId_and_status", (q) =>
          q.eq("familyId", args.familyId).eq("status", "pending"),
        )
        .collect()
    ).filter((inv) => inv.roleId === args.roleId);

    if (affectedActive.length > 0 || affectedPendingInvites.length > 0) {
      if (!args.replacementRoleId) {
        throw new ConvexError({
          code: "REPLACEMENT_ROLE_REQUIRED",
          message:
            "Deleting a Role that has active members or pending invites requires picking a replacement Role.",
        });
      }
      if (args.replacementRoleId === args.roleId) {
        throw new ConvexError({
          code: "INVALID_REPLACEMENT_ROLE",
          message: "Replacement Role must be a different Role.",
        });
      }
      const replacement = await ctx.db.get("roles", args.replacementRoleId);
      if (!replacement || replacement.familyId !== args.familyId) {
        throw new ConvexError({
          code: "INVALID_REPLACEMENT_ROLE",
          message: "Replacement Role not found in this Family.",
        });
      }

      for (const m of affectedActive) {
        await ctx.db.patch("memberships", m._id, {
          roleId: replacement._id,
          ...(replacement.isGuardian
            ? { scopeKind: "all" as const, scopedCharacterIds: [] }
            : {}),
        });
      }
      for (const inv of affectedPendingInvites) {
        await ctx.db.patch("invites", inv._id, {
          roleId: replacement._id,
          ...(replacement.isGuardian
            ? { scopeKind: "all" as const, scopedCharacterIds: [] }
            : {}),
        });
      }
    }

    await ctx.db.delete("roles", args.roleId);

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "role",
      entityId: args.roleId,
      action: "deleted",
      oldValue: role.name,
      newValue: args.replacementRoleId ? `replaced:${args.replacementRoleId}` : undefined,
    });

    return null;
  },
});
