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
import { isRightsSubset } from "./lib/rights";
import { scopeKindValidator } from "./schema";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (#3)
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function randomShortCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let suffix = "";
  for (const byte of bytes) {
    suffix += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return `SPRT-${suffix}`;
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * Create a single-use, 7-day, revocable Invite (#3, ADR-0004).
 * Enforces no-escalation:
 * - Only Guardians can invite into the Guardian Role.
 * - Non-Guardians can only grant Rights ⊆ theirs, Scope ⊆ theirs, and Circles they belong to.
 */
export const create = mutation({
  args: {
    familyId: v.id("families"),
    relationshipLabel: v.string(),
    roleId: v.id("roles"),
    scopeKind: scopeKindValidator,
    scopedCharacterIds: v.array(v.string()),
    circleIds: v.array(v.id("circles")),
  },
  handler: async (ctx, args) => {
    const access = await requireRight(ctx, args.familyId, "members.invite");

    const relationshipLabel = args.relationshipLabel.trim();
    if (!relationshipLabel) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Relationship label cannot be empty.",
      });
    }

    const targetRole = await ctx.db.get("roles", args.roleId);
    if (!targetRole || targetRole.familyId !== args.familyId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Role not found." });
    }

    // No-escalation: Role check
    if (targetRole.isGuardian && !access.isGuardian) {
      throw new ConvexError({
        code: "ESCALATION_FORBIDDEN",
        message: "Only Guardians can invite someone as a Guardian.",
      });
    }
    if (!access.isGuardian && !isRightsSubset(targetRole.rights, access.rights)) {
      throw new ConvexError({
        code: "ESCALATION_FORBIDDEN",
        message:
          "You can only invite into a Role whose Rights are a subset of your own.",
      });
    }

    // Scope normalization & no-escalation
    const effectiveScopeKind = targetRole.isGuardian ? "all" : args.scopeKind;
    const effectiveScopedIds =
      effectiveScopeKind === "all"
        ? []
        : Array.from(new Set(args.scopedCharacterIds));

    if (!access.isGuardian && access.membership.scopeKind === "selected") {
      if (effectiveScopeKind === "all") {
        throw new ConvexError({
          code: "ESCALATION_FORBIDDEN",
          message:
            "You cannot grant all-characters Scope when your own Scope is restricted.",
        });
      }
      const allowed = new Set(access.membership.scopedCharacterIds);
      for (const cid of effectiveScopedIds) {
        if (!allowed.has(cid)) {
          throw new ConvexError({
            code: "ESCALATION_FORBIDDEN",
            message:
              "You can only invite into characters within your own Scope.",
          });
        }
      }
    }

    // Circles validation & no-escalation
    const uniqueCircleIds = Array.from(new Set(args.circleIds));
    let inviterCircleSet: Set<string> | null = null;
    if (!access.isGuardian && uniqueCircleIds.length > 0) {
      const inviterCircleRows = await ctx.db
        .query("circleMembers")
        .withIndex("by_membershipId", (q) =>
          q.eq("membershipId", access.membership._id),
        )
        .collect();
      inviterCircleSet = new Set(inviterCircleRows.map((cm) => cm.circleId));
    }

    for (const circleId of uniqueCircleIds) {
      const circle = await ctx.db.get("circles", circleId);
      if (!circle || circle.familyId !== args.familyId) {
        throw new ConvexError({
          code: "NOT_FOUND",
          message: "Circle not found in this Family.",
        });
      }
      if (inviterCircleSet && !inviterCircleSet.has(circleId)) {
        throw new ConvexError({
          code: "ESCALATION_FORBIDDEN",
          message: "You can only pre-fill Circles that you belong to.",
        });
      }
    }

    // Generate unique short code
    let code = randomShortCode();
    for (let attempt = 0; attempt < 8; attempt++) {
      const collision = await ctx.db
        .query("invites")
        .withIndex("by_code", (q) => q.eq("code", code))
        .first();
      if (!collision) break;
      code = randomShortCode();
    }

    const now = Date.now();
    const expiresAt = now + INVITE_TTL_MS;
    const inviteId = await ctx.db.insert("invites", {
      familyId: args.familyId,
      code,
      relationshipLabel,
      roleId: targetRole._id,
      scopeKind: effectiveScopeKind,
      scopedCharacterIds: effectiveScopedIds,
      circleIds: uniqueCircleIds,
      createdByMembershipId: access.membership._id,
      createdAt: now,
      expiresAt,
      status: "pending",
    });

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "invite",
      entityId: inviteId,
      action: "created",
      newValue: `${relationshipLabel} (${targetRole.name})`,
    });

    return { inviteId, code, expiresAt };
  },
});

/**
 * List pending invites: Guardians see all pending invites for the Family;
 * non-Guardian inviters see only their own (#3).
 */
export const listPending = query({
  args: { familyId: v.id("families") },
  handler: async (ctx, args) => {
    const access = await requireActiveAccess(ctx, args.familyId);

    const invites = access.isGuardian
      ? await ctx.db
          .query("invites")
          .withIndex("by_familyId_and_status", (q) =>
            q.eq("familyId", args.familyId).eq("status", "pending"),
          )
          .take(100)
      : await ctx.db
          .query("invites")
          .withIndex("by_createdByMembershipId_and_status", (q) =>
            q
              .eq("createdByMembershipId", access.membership._id)
              .eq("status", "pending"),
          )
          .take(100);

    const roles = await ctx.db
      .query("roles")
      .withIndex("by_familyId", (q) => q.eq("familyId", args.familyId))
      .collect();
    const roleMap = new Map(roles.map((r) => [r._id, r]));

    return invites.map((inv) => ({
      _id: inv._id,
      code: inv.code,
      relationshipLabel: inv.relationshipLabel,
      roleId: inv.roleId,
      roleName: roleMap.get(inv.roleId)?.name ?? "Unknown",
      scopeKind: inv.scopeKind,
      scopedCharacterIds: inv.scopedCharacterIds,
      circleIds: inv.circleIds,
      createdAt: inv.createdAt,
      expiresAt: inv.expiresAt,
      createdByMembershipId: inv.createdByMembershipId,
    }));
  },
});

/**
 * Revoke a pending invite (Guardian with `members.manage`, or the original inviter).
 */
export const revoke = mutation({
  args: {
    familyId: v.id("families"),
    inviteId: v.id("invites"),
  },
  handler: async (ctx, args) => {
    const access = await requireActiveAccess(ctx, args.familyId);
    const invite = await ctx.db.get("invites", args.inviteId);
    if (!invite || invite.familyId !== args.familyId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Invite not found." });
    }
    if (
      !access.isGuardian &&
      invite.createdByMembershipId !== access.membership._id
    ) {
      throw new ConvexError({
        code: "FORBIDDEN",
        message: "Only Guardians or the inviter can revoke this Invite.",
      });
    }
    if (invite.status !== "pending") {
      return null;
    }

    await ctx.db.patch("invites", invite._id, { status: "revoked" });

    await appendChangeLog(ctx, {
      familyId: args.familyId,
      actorMembershipId: access.membership._id,
      actorLabel: formatActorLabel(access.user, access.membership),
      entityType: "invite",
      entityId: invite._id,
      action: "revoked",
      oldValue: invite.code,
    });

    return null;
  },
});

/**
 * Preview an Invite by its short code so the invitee sees:
 * "The X invited you as Grandma (Caregiver)" before explicitly accepting (#3).
 * Does not read the wall clock inside the query; client compares `expiresAt`.
 */
export const previewByCode = query({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const normalized = normalizeCode(args.code);
    if (!normalized) return null;

    const invite = await ctx.db
      .query("invites")
      .withIndex("by_code", (q) => q.eq("code", normalized))
      .first();
    if (!invite) return null;

    const family = await ctx.db.get("families", invite.familyId);
    const role = await ctx.db.get("roles", invite.roleId);
    if (!family || !role) return null;

    return {
      code: invite.code,
      status: invite.status,
      familyName: family.name,
      relationshipLabel: invite.relationshipLabel,
      roleName: role.name,
      expiresAt: invite.expiresAt,
    };
  },
});

/**
 * Explicitly accept an Invite by short code (#3).
 * - Single-use, fails if expired or revoked.
 * - Re-joining creates a new active Membership while the same account's userId relinks old entries.
 */
export const accept = mutation({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    const user = await ctx.db.get("users", userId);
    if (!user) {
      throw new ConvexError({ code: "UNAUTHENTICATED", message: "User not found." });
    }

    const normalized = normalizeCode(args.code);
    const invite = await ctx.db
      .query("invites")
      .withIndex("by_code", (q) => q.eq("code", normalized))
      .first();

    if (!invite) {
      throw new ConvexError({
        code: "INVITE_NOT_FOUND",
        message: "Invite code not found.",
      });
    }
    if (invite.status !== "pending") {
      throw new ConvexError({
        code: "INVITE_NOT_PENDING",
        message:
          invite.status === "accepted"
            ? "This Invite has already been used."
            : "This Invite has been revoked.",
      });
    }

    const now = Date.now();
    if (now > invite.expiresAt) {
      throw new ConvexError({
        code: "INVITE_EXPIRED",
        message: "This Invite has expired.",
      });
    }

    const existingActive = await getActiveMembership(
      ctx,
      invite.familyId,
      userId,
    );
    if (existingActive) {
      throw new ConvexError({
        code: "ALREADY_A_MEMBER",
        message: "You are already an active member of this Family.",
      });
    }

    const role = await ctx.db.get("roles", invite.roleId);
    if (!role || role.familyId !== invite.familyId) {
      throw new ConvexError({
        code: "INVALID_ROLE",
        message: "The Role on this Invite is no longer available.",
      });
    }

    const membershipId = await ctx.db.insert("memberships", {
      familyId: invite.familyId,
      userId,
      relationshipLabel: invite.relationshipLabel,
      roleId: role._id,
      scopeKind: role.isGuardian ? "all" : invite.scopeKind,
      scopedCharacterIds: role.isGuardian ? [] : invite.scopedCharacterIds,
      status: "active",
      joinedAt: now,
    });

    for (const circleId of invite.circleIds) {
      const circle = await ctx.db.get("circles", circleId);
      if (circle && circle.familyId === invite.familyId) {
        await ctx.db.insert("circleMembers", {
          familyId: invite.familyId,
          circleId,
          membershipId,
        });
      }
    }

    await ctx.db.patch("invites", invite._id, {
      status: "accepted",
      acceptedByUserId: userId,
      acceptedAt: now,
    });

    await ctx.db.patch("users", userId, { lastFamilyId: invite.familyId });

    await appendChangeLog(ctx, {
      familyId: invite.familyId,
      actorMembershipId: membershipId,
      actorLabel: formatActorLabel(user),
      entityType: "membership",
      entityId: membershipId,
      action: "joined_via_invite",
      newValue: `${invite.relationshipLabel} (${role.name})`,
    });

    return { familyId: invite.familyId, membershipId };
  },
});
