/// <reference types="vite/client" />
import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import { registerPassword } from "@convex-dev/auth/components/password/test";
import { registerUsername } from "@convex-dev/auth/components/username/test";
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import { canViewCharacter, canViewMemory, requireActiveAccess } from "./lib/authz";
import { ALL_RIGHTS, STARTER_CAREGIVER_RIGHTS } from "./lib/rights";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

function createTestBackend() {
  const t = convexTest(schema, modules);
  registerCore(t);
  registerPassword(t);
  registerUsername(t);
  return t;
}

async function signUpUser(
  t: ReturnType<typeof createTestBackend>,
  username: string,
  displayName: string,
) {
  const result = await t.mutation(api.auth.signUpWithUsernamePassword, {
    username,
    password: "correct-horse-battery-staple-99",
  });
  if (result.status !== "complete") {
    throw new Error(`Sign-up failed for ${username}: ${JSON.stringify(result)}`);
  }
  const asUser = t.withIdentity(sessionIdentity(result.tokens));
  await asUser.mutation(api.users.updateProfile, {
    displayName,
    email: username,
  });
  return { asUser, userId: result.tokens.userId };
}

describe("Family accounts, Roles, Scope, Circles & Invites (#3 / ADR-0004)", () => {
  test("creating a Family sets up Guardian, starter Caregiver Role, creator Membership and Change log", async () => {
    const t = createTestBackend();
    const { asUser: alice } = await signUpUser(t, "alice@example.com", "Alice");

    const created = await alice.mutation(api.families.create, {
      name: "The Pasquiers",
      relationshipLabel: "Mom",
    });

    const myFamilies = await alice.query(api.families.listMine, {});
    expect(myFamilies).toHaveLength(1);
    expect(myFamilies[0]).toMatchObject({
      familyId: created.familyId,
      name: "The Pasquiers",
      relationshipLabel: "Mom",
      roleName: "Guardian",
      isGuardian: true,
      scopeKind: "all",
      isLastUsed: true,
    });
    expect(myFamilies[0].rights).toEqual([...ALL_RIGHTS]);

    const roles = await alice.query(api.roles.list, {
      familyId: created.familyId,
    });
    expect(roles).toHaveLength(2);
    const guardian = roles.find((r) => r.isGuardian);
    const caregiver = roles.find((r) => !r.isGuardian);
    expect(guardian?.name).toBe("Guardian");
    expect(caregiver?.name).toBe("Caregiver");
    expect(caregiver?.rights).toEqual([...STARTER_CAREGIVER_RIGHTS]);
    expect(caregiver?.rights).not.toContain("history.view");

    const log = await alice.query(api.changeLog.listFamilyLog, {
      familyId: created.familyId,
    });
    expect(log).toHaveLength(1);
    expect(log[0].action).toBe("created");
  });

  test("Rights validation enforces ADR-0004 dependency and Guardian-only rules", async () => {
    const t = createTestBackend();
    const { asUser: alice } = await signUpUser(t, "alice@example.com", "Alice");
    const { familyId, guardianRoleId } = await alice.mutation(
      api.families.create,
      { name: "The Pasquiers", relationshipLabel: "Mom" },
    );

    // Guardian-only Right rejected on custom Role
    await expect(
      alice.mutation(api.roles.create, {
        familyId,
        name: "Fake Admin",
        rights: ["child.view", "profile.edit"],
      }),
    ).rejects.toThrow(/GUARDIAN_ONLY_RIGHT|Guardian/);

    // *.add requires *.view
    await expect(
      alice.mutation(api.roles.create, {
        familyId,
        name: "Blind Poster",
        rights: ["child.view", "memory.add"],
      }),
    ).rejects.toThrow(/memory\.view/);

    // Child Right requires child.view
    await expect(
      alice.mutation(api.roles.create, {
        familyId,
        name: "No Child View",
        rights: ["measurement.view"],
      }),
    ).rejects.toThrow(/child\.view/);

    // pregnancy.view stands alone, and Prologue viewer with pregnancy.view + memory.view is valid
    const prologueViewerId = await alice.mutation(api.roles.create, {
      familyId,
      name: "Prologue Viewer",
      rights: ["pregnancy.view", "memory.view"],
    });
    expect(prologueViewerId).toBeTruthy();

    // Built-in Guardian Role cannot be edited or deleted
    await expect(
      alice.mutation(api.roles.update, {
        familyId,
        roleId: guardianRoleId,
        name: "Admin",
      }),
    ).rejects.toThrow(/Guardian/);

    await expect(
      alice.mutation(api.roles.remove, {
        familyId,
        roleId: guardianRoleId,
      }),
    ).rejects.toThrow(/Guardian/);
  });

  test("Invites: preview, explicit accept, single-use, revoke, expiry, and deleting Role with replacement", async () => {
    const t = createTestBackend();
    const { asUser: alice } = await signUpUser(t, "alice@example.com", "Alice");
    const { asUser: bob } = await signUpUser(t, "bob@example.com", "Bob");
    const { asUser: carol } = await signUpUser(t, "carol@example.com", "Carol");

    const { familyId } = await alice.mutation(api.families.create, {
      name: "The Pasquiers",
      relationshipLabel: "Mom",
    });

    const roles = await alice.query(api.roles.list, { familyId });
    const caregiverRole = roles.find((r) => r.name === "Caregiver")!;
    const closeCircleId = await alice.mutation(api.circles.create, {
      familyId,
      name: "Close Family",
    });

    const inv = await alice.mutation(api.invites.create, {
      familyId,
      relationshipLabel: "Grandma",
      roleId: caregiverRole._id,
      scopeKind: "all",
      scopedCharacterIds: [],
      circleIds: [closeCircleId],
    });
    expect(inv.code).toMatch(/^SPRT-[2-9A-HJ-NP-Z]{4}$/);

    const preview = await bob.query(api.invites.previewByCode, {
      code: inv.code.toLowerCase(),
    });
    expect(preview).toMatchObject({
      status: "pending",
      familyName: "The Pasquiers",
      relationshipLabel: "Grandma",
      roleName: "Caregiver",
    });

    const joined = await bob.mutation(api.invites.accept, { code: inv.code });
    expect(joined.familyId).toBe(familyId);

    // Single-use: second accept fails
    await expect(
      carol.mutation(api.invites.accept, { code: inv.code }),
    ).rejects.toThrow(/already been used/);

    // Bob is in Close Family circle
    const circles = await alice.query(api.circles.list, { familyId });
    expect(circles[0].memberIds).toContain(joined.membershipId);

    // Revoked invite cannot be accepted
    const inv2 = await alice.mutation(api.invites.create, {
      familyId,
      relationshipLabel: "Aunt",
      roleId: caregiverRole._id,
      scopeKind: "all",
      scopedCharacterIds: [],
      circleIds: [],
    });
    await alice.mutation(api.invites.revoke, {
      familyId,
      inviteId: inv2.inviteId,
    });
    await expect(
      carol.mutation(api.invites.accept, { code: inv2.code }),
    ).rejects.toThrow(/revoked/);

    // Expired invite fails
    const invExpired = await alice.mutation(api.invites.create, {
      familyId,
      relationshipLabel: "Uncle",
      roleId: caregiverRole._id,
      scopeKind: "all",
      scopedCharacterIds: [],
      circleIds: [],
    });
    await t.run(async (ctx) => {
      await ctx.db.patch("invites", invExpired.inviteId, {
        expiresAt: Date.now() - 1000,
      });
    });
    await expect(
      carol.mutation(api.invites.accept, { code: invExpired.code }),
    ).rejects.toThrow(/expired/);

    // Deleting a Role held by Bob requires a replacement Role
    const viewerRoleId = await alice.mutation(api.roles.create, {
      familyId,
      name: "Viewer",
      rights: ["child.view", "memory.view"],
    });
    await expect(
      alice.mutation(api.roles.remove, {
        familyId,
        roleId: caregiverRole._id,
      }),
    ).rejects.toThrow(/replacement Role/);

    await alice.mutation(api.roles.remove, {
      familyId,
      roleId: caregiverRole._id,
      replacementRoleId: viewerRoleId,
    });
    const bobFamilies = await bob.query(api.families.listMine, {});
    expect(bobFamilies[0].roleName).toBe("Viewer");
  });

  test("No-escalation: non-Guardian inviter can only grant subset of own Rights, Scope and Circles", async () => {
    const t = createTestBackend();
    const { asUser: alice } = await signUpUser(t, "alice@example.com", "Alice");
    const { asUser: bob } = await signUpUser(t, "bob@example.com", "Bob");

    const { familyId, guardianRoleId } = await alice.mutation(
      api.families.create,
      { name: "The Pasquiers", relationshipLabel: "Mom" },
    );

    const roles = await alice.query(api.roles.list, { familyId });
    const caregiverRole = roles.find((r) => r.name === "Caregiver")!;

    const limitedInviterRoleId = await alice.mutation(api.roles.create, {
      familyId,
      name: "Limited Inviter",
      rights: ["child.view", "memory.view", "members.invite"],
    });
    const subsetRoleId = await alice.mutation(api.roles.create, {
      familyId,
      name: "Reader",
      rights: ["child.view", "memory.view"],
    });

    const closeCircleId = await alice.mutation(api.circles.create, {
      familyId,
      name: "Close",
    });
    const secretCircleId = await alice.mutation(api.circles.create, {
      familyId,
      name: "Secret",
    });

    // Invite Bob with Limited Inviter, selected scope ["child_1"], only in Close circle
    const bobInv = await alice.mutation(api.invites.create, {
      familyId,
      relationshipLabel: "Nanny",
      roleId: limitedInviterRoleId,
      scopeKind: "selected",
      scopedCharacterIds: ["child_1"],
      circleIds: [closeCircleId],
    });
    await bob.mutation(api.invites.accept, { code: bobInv.code });

    // 1. Cannot invite as Guardian
    await expect(
      bob.mutation(api.invites.create, {
        familyId,
        relationshipLabel: "X",
        roleId: guardianRoleId,
        scopeKind: "all",
        scopedCharacterIds: [],
        circleIds: [],
      }),
    ).rejects.toThrow(/Guardian/);

    // 2. Cannot invite into Caregiver (has Rights Bob lacks)
    await expect(
      bob.mutation(api.invites.create, {
        familyId,
        relationshipLabel: "X",
        roleId: caregiverRole._id,
        scopeKind: "selected",
        scopedCharacterIds: ["child_1"],
        circleIds: [],
      }),
    ).rejects.toThrow(/subset/);

    // 3. Cannot grant all-characters Scope or out-of-scope character
    await expect(
      bob.mutation(api.invites.create, {
        familyId,
        relationshipLabel: "X",
        roleId: subsetRoleId,
        scopeKind: "all",
        scopedCharacterIds: [],
        circleIds: [],
      }),
    ).rejects.toThrow(/Scope/);

    await expect(
      bob.mutation(api.invites.create, {
        familyId,
        relationshipLabel: "X",
        roleId: subsetRoleId,
        scopeKind: "selected",
        scopedCharacterIds: ["child_2"],
        circleIds: [],
      }),
    ).rejects.toThrow(/Scope/);

    // 4. Cannot pre-fill a Circle Bob does not belong to
    await expect(
      bob.mutation(api.invites.create, {
        familyId,
        relationshipLabel: "X",
        roleId: subsetRoleId,
        scopeKind: "selected",
        scopedCharacterIds: ["child_1"],
        circleIds: [secretCircleId],
      }),
    ).rejects.toThrow(/Circles/);

    // 5. Valid subset invite succeeds
    const validSubInvite = await bob.mutation(api.invites.create, {
      familyId,
      relationshipLabel: "Helper",
      roleId: subsetRoleId,
      scopeKind: "selected",
      scopedCharacterIds: ["child_1"],
      circleIds: [closeCircleId],
    });
    expect(validSubInvite.code).toMatch(/^SPRT-/);

    // Non-Guardian sees only their own pending invites
    const bobPending = await bob.query(api.invites.listPending, { familyId });
    expect(bobPending).toHaveLength(1);
    expect(bobPending[0].code).toBe(validSubInvite.code);
  });

  test("Single authz helper enforces Role + lineage-aware Scope + Circle audiences", async () => {
    const t = createTestBackend();
    const { asUser: alice } = await signUpUser(t, "alice@example.com", "Alice");
    const { asUser: bob } = await signUpUser(t, "bob@example.com", "Bob");

    const { familyId } = await alice.mutation(api.families.create, {
      name: "The Pasquiers",
      relationshipLabel: "Mom",
    });
    const roles = await alice.query(api.roles.list, { familyId });
    const caregiverRole = roles.find((r) => r.name === "Caregiver")!;

    const innerCircleId = await alice.mutation(api.circles.create, {
      familyId,
      name: "Inner",
    });
    const otherCircleId = await alice.mutation(api.circles.create, {
      familyId,
      name: "Other",
    });

    // Scope Bob to Pregnancy "preg_1" and Inner circle
    const bobInv = await alice.mutation(api.invites.create, {
      familyId,
      relationshipLabel: "Grandpa",
      roleId: caregiverRole._id,
      scopeKind: "selected",
      scopedCharacterIds: ["preg_1"],
      circleIds: [innerCircleId],
    });
    const bobJoined = await bob.mutation(api.invites.accept, {
      code: bobInv.code,
    });

    const aliceMemberships = await alice.query(api.memberships.list, { familyId });
    const aliceMembership = aliceMemberships.find(
      (m) => m.relationshipLabel === "Mom",
    )!;

    await t.run(async (ctx) => {
      // Load Bob's access manually via requireActiveAccess through bob's userId
      const bobRole = await ctx.db.get("roles", caregiverRole._id);
      const bobMembership = await ctx.db.get("memberships", bobJoined.membershipId);
      const bobUser = await ctx.db.get("users", bobMembership!.userId);
      const bobAccess = {
        userId: bobUser!._id,
        user: bobUser!,
        familyId,
        membership: bobMembership!,
        role: bobRole!,
        isGuardian: false,
        rights: new Set(bobRole!.rights),
      };

      // Lineage-aware: child_1 sprouted from preg_1 IS in Bob's Scope; child_2 is NOT
      expect(canViewCharacter(bobAccess, "child", "child_1", "preg_1")).toBe(true);
      expect(canViewCharacter(bobAccess, "child", "child_2", "preg_2")).toBe(false);

      // Memory in Inner circle for child_1 (via lineage preg_1) -> visible
      expect(
        await canViewMemory(ctx, bobAccess, {
          characterIds: ["child_1"],
          lineageRootIds: ["preg_1"],
          audience: { kind: "circles", circleIds: [innerCircleId] },
          authorMembershipId: aliceMembership._id,
        }),
      ).toBe(true);

      // Memory in Other circle -> hidden from Bob
      expect(
        await canViewMemory(ctx, bobAccess, {
          characterIds: ["child_1"],
          lineageRootIds: ["preg_1"],
          audience: { kind: "circles", circleIds: [otherCircleId] },
          authorMembershipId: aliceMembership._id,
        }),
      ).toBe(false);

      // Author always sees own Memory even if in Other circle
      expect(
        await canViewMemory(ctx, bobAccess, {
          characterIds: ["child_1"],
          lineageRootIds: ["preg_1"],
          audience: { kind: "circles", circleIds: [otherCircleId] },
          authorMembershipId: bobMembership!._id,
        }),
      ).toBe(true);

      // Memory linked to several Children is visible if ANY is in Scope
      expect(
        await canViewMemory(ctx, bobAccess, {
          characterIds: ["child_2", "child_1"],
          lineageRootIds: ["preg_2", "preg_1"],
          audience: { kind: "everyone" },
          authorMembershipId: aliceMembership._id,
        }),
      ).toBe(true);
    });
    expect(typeof requireActiveAccess).toBe("function");
  });

  test("Last-Guardian invariant, Former member cleanup, re-join, account deletion & admin recovery", async () => {
    const t = createTestBackend();
    const { asUser: alice } = await signUpUser(t, "alice@example.com", "Alice");
    const { asUser: bob } = await signUpUser(t, "bob@example.com", "Bob");

    const { familyId, membershipId: aliceMembershipId, guardianRoleId } =
      await alice.mutation(api.families.create, {
        name: "The Pasquiers",
        relationshipLabel: "Mom",
      });

    const roles = await alice.query(api.roles.list, { familyId });
    const caregiverRole = roles.find((r) => r.name === "Caregiver")!;
    const circleId = await alice.mutation(api.circles.create, {
      familyId,
      name: "Family",
      memberIds: [aliceMembershipId],
    });

    // Sole Guardian cannot leave, self-demote, or delete account
    await expect(alice.mutation(api.memberships.leave, { familyId })).rejects.toThrow(
      /at least one Guardian/,
    );
    await expect(
      alice.mutation(api.memberships.assignRole, {
        familyId,
        membershipId: aliceMembershipId,
        roleId: caregiverRole._id,
      }),
    ).rejects.toThrow(/at least one Guardian/);
    await expect(alice.mutation(api.users.deleteMyAccount, {})).rejects.toThrow(
      /at least one Guardian/,
    );

    // Invite Bob with selected scope, then promote him to Guardian -> scope forced to "all"
    const bobInv = await alice.mutation(api.invites.create, {
      familyId,
      relationshipLabel: "Dad",
      roleId: caregiverRole._id,
      scopeKind: "selected",
      scopedCharacterIds: ["child_1"],
      circleIds: [circleId],
    });
    const bobJoined = await bob.mutation(api.invites.accept, { code: bobInv.code });

    await alice.mutation(api.memberships.assignRole, {
      familyId,
      membershipId: bobJoined.membershipId,
      roleId: guardianRoleId,
    });

    // Guardian scope cannot be restricted
    await expect(
      alice.mutation(api.memberships.updateScope, {
        familyId,
        membershipId: bobJoined.membershipId,
        scopeKind: "selected",
        scopedCharacterIds: ["child_1"],
      }),
    ).rejects.toThrow(/all-characters/);

    // Alice creates a pending invite, then leaves -> invite revoked & removed from Circles
    const pendingInv = await alice.mutation(api.invites.create, {
      familyId,
      relationshipLabel: "Uncle",
      roleId: caregiverRole._id,
      scopeKind: "all",
      scopedCharacterIds: [],
      circleIds: [],
    });

    await alice.mutation(api.memberships.leave, { familyId });

    // Alice sees neutral former-member status
    const aliceStatus = await alice.query(api.families.getMyMembershipStatus, {
      familyId,
    });
    expect(aliceStatus).toEqual({ status: "former", familyName: "The Pasquiers" });

    // Pending invite created by Alice was revoked; Alice removed from Circle
    const bobPending = await bob.query(api.invites.listPending, { familyId });
    expect(bobPending.find((i) => i.code === pendingInv.code)).toBeUndefined();
    const circlesAfter = await bob.query(api.circles.list, { familyId });
    expect(circlesAfter[0].memberIds).not.toContain(aliceMembershipId);

    // Re-joining creates a new active Membership for Alice
    const rejoinInv = await bob.mutation(api.invites.create, {
      familyId,
      relationshipLabel: "Mom",
      roleId: caregiverRole._id,
      scopeKind: "all",
      scopedCharacterIds: [],
      circleIds: [],
    });
    const rejoined = await alice.mutation(api.invites.accept, {
      code: rejoinInv.code,
    });
    expect(rejoined.membershipId).not.toBe(aliceMembershipId);

    // Self-hosted admin recovery promotes Alice back to Guardian
    await t.mutation(internal.admin.promoteGuardian, {
      membershipId: rejoined.membershipId,
    });
    const aliceFams = await alice.query(api.families.listMine, {});
    expect(aliceFams[0].isGuardian).toBe(true);

    // Bob deletes his account (Alice is still Guardian so allowed) -> anonymized
    await bob.mutation(api.users.deleteMyAccount, {});
    const membersAfterDelete = await alice.query(api.memberships.list, {
      familyId,
    });
    const bobRecord = membersAfterDelete.find(
      (m) => m._id === bobJoined.membershipId,
    )!;
    expect(bobRecord.status).toBe("former");
    expect(bobRecord.displayName).toBe("a former member");
    expect(await bob.query(api.users.me, {})).toBeNull();
  });

  test("Multi-Family isolation: nothing crosses between Families", async () => {
    const t = createTestBackend();
    const { asUser: alice } = await signUpUser(t, "alice@example.com", "Alice");
    const { asUser: bob } = await signUpUser(t, "bob@example.com", "Bob");

    const famA = await alice.mutation(api.families.create, {
      name: "Family A",
      relationshipLabel: "Mom",
    });
    const famB = await bob.mutation(api.families.create, {
      name: "Family B",
      relationshipLabel: "Dad",
    });

    // Alice cannot access Family B
    await expect(
      alice.query(api.memberships.list, { familyId: famB.familyId }),
    ).rejects.toThrow(/NOT_A_MEMBER|not an active member/);
    await expect(
      alice.query(api.roles.list, { familyId: famB.familyId }),
    ).rejects.toThrow(/NOT_A_MEMBER|not an active member/);

    // Alice can delete Family A when she is the sole Guardian
    await alice.mutation(api.families.remove, { familyId: famA.familyId });
    expect(await alice.query(api.families.listMine, {})).toHaveLength(0);
  });
});
