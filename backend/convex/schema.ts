import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { rightValidator } from "./lib/rights";

export const scopeKindValidator = v.union(
  v.literal("all"),
  v.literal("selected"),
);

export const membershipStatusValidator = v.union(
  v.literal("active"),
  v.literal("former"),
);

export const inviteStatusValidator = v.union(
  v.literal("pending"),
  v.literal("accepted"),
  v.literal("revoked"),
);

export const changeLogEntityTypeValidator = v.union(
  v.literal("family"),
  v.literal("role"),
  v.literal("circle"),
  v.literal("membership"),
  v.literal("invite"),
  v.literal("profile"),
);

export default defineSchema({
  users: defineTable({
    displayName: v.optional(v.string()),
    email: v.optional(v.string()),
    lastFamilyId: v.optional(v.id("families")),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_email", ["email"]),

  families: defineTable({
    name: v.string(),
    createdAt: v.number(),
    createdByUserId: v.id("users"),
  }),

  roles: defineTable({
    familyId: v.id("families"),
    name: v.string(),
    isGuardian: v.boolean(),
    rights: v.array(rightValidator),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_familyId", ["familyId"]),

  memberships: defineTable({
    familyId: v.id("families"),
    userId: v.id("users"),
    relationshipLabel: v.string(),
    roleId: v.id("roles"),
    scopeKind: scopeKindValidator,
    /**
     * Character IDs (Pregnancy or Child IDs once #4 lands) when `scopeKind === "selected"`.
     * Always empty when `scopeKind === "all"` or when the member is a Guardian.
     */
    scopedCharacterIds: v.array(v.string()),
    status: membershipStatusValidator,
    /** Frozen display label snapshot for Former members; "a former member" on account deletion. */
    frozenDisplayName: v.optional(v.string()),
    isAnonymized: v.optional(v.boolean()),
    joinedAt: v.number(),
    leftAt: v.optional(v.number()),
  })
    .index("by_familyId", ["familyId"])
    .index("by_userId", ["userId"])
    .index("by_familyId_and_userId", ["familyId", "userId"])
    .index("by_familyId_and_status", ["familyId", "status"])
    .index("by_userId_and_status", ["userId", "status"]),

  circles: defineTable({
    familyId: v.id("families"),
    name: v.string(),
    createdAt: v.number(),
  }).index("by_familyId", ["familyId"]),

  circleMembers: defineTable({
    familyId: v.id("families"),
    circleId: v.id("circles"),
    membershipId: v.id("memberships"),
  })
    .index("by_familyId", ["familyId"])
    .index("by_circleId", ["circleId"])
    .index("by_membershipId", ["membershipId"])
    .index("by_circleId_and_membershipId", ["circleId", "membershipId"]),

  invites: defineTable({
    familyId: v.id("families"),
    code: v.string(),
    relationshipLabel: v.string(),
    roleId: v.id("roles"),
    scopeKind: scopeKindValidator,
    scopedCharacterIds: v.array(v.string()),
    circleIds: v.array(v.id("circles")),
    createdByMembershipId: v.id("memberships"),
    createdAt: v.number(),
    expiresAt: v.number(),
    status: inviteStatusValidator,
    acceptedByUserId: v.optional(v.id("users")),
    acceptedAt: v.optional(v.number()),
  })
    .index("by_code", ["code"])
    .index("by_familyId_and_status", ["familyId", "status"])
    .index("by_createdByMembershipId_and_status", [
      "createdByMembershipId",
      "status",
    ]),

  /**
   * Append-only Change log (#3, #4, ADR-0005). Never compacted or overwritten.
   */
  changeLog: defineTable({
    familyId: v.id("families"),
    characterId: v.optional(v.string()),
    actorMembershipId: v.optional(v.id("memberships")),
    actorLabel: v.string(),
    entityType: changeLogEntityTypeValidator,
    entityId: v.string(),
    action: v.string(),
    field: v.optional(v.string()),
    oldValue: v.optional(v.string()),
    newValue: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_familyId_and_createdAt", ["familyId", "createdAt"])
    .index("by_familyId_and_entityType", ["familyId", "entityType"]),
});
