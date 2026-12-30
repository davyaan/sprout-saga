import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import {
  GRANTABLE_RIGHT_GROUPS,
  formatConvexError,
  toggleRightWithDependencies,
  type GrantableRight,
} from "../lib/rights";

interface FamilyWorkspaceProps {
  familyId: Id<"families">;
  familyName: string;
  isGuardian: boolean;
  canInvite: boolean;
  myMembershipId: Id<"memberships">;
}

export function FamilyWorkspace({
  familyId,
  familyName,
  isGuardian,
  canInvite,
  myMembershipId,
}: FamilyWorkspaceProps) {
  const [tab, setTab] = useState<"members" | "roles" | "circles" | "invites">(
    "members",
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const members = useQuery(api.memberships.list, { familyId });
  const roles = useQuery(api.roles.list, { familyId });
  const circles = useQuery(api.circles.list, { familyId });
  const pendingInvites = useQuery(api.invites.listPending, { familyId });

  const assignRole = useMutation(api.memberships.assignRole);
  const removeMember = useMutation(api.memberships.remove);
  const leaveFamily = useMutation(api.memberships.leave);
  const createRole = useMutation(api.roles.create);
  const removeRole = useMutation(api.roles.remove);
  const createCircle = useMutation(api.circles.create);
  const setCircleMembers = useMutation(api.circles.setMembers);
  const removeCircle = useMutation(api.circles.remove);
  const createInvite = useMutation(api.invites.create);
  const revokeInvite = useMutation(api.invites.revoke);

  // Role form state
  const [roleName, setRoleName] = useState("");
  const [roleRights, setRoleRights] = useState<GrantableRight[]>([
    "child.view",
    "memory.view",
  ]);

  // Circle form state
  const [circleName, setCircleName] = useState("");

  // Invite form state
  const [inviteLabel, setInviteLabel] = useState("");
  const [inviteRoleId, setInviteRoleId] = useState<string>("");
  const [inviteCircles, setInviteCircles] = useState<Id<"circles">[]>([]);
  const [latestInviteCode, setLatestInviteCode] = useState<string | null>(null);

  function clearAlerts() {
    setError(null);
    setFeedback(null);
  }

  async function handleCreateRole(e: FormEvent) {
    e.preventDefault();
    clearAlerts();
    try {
      await createRole({ familyId, name: roleName, rights: roleRights });
      setRoleName("");
      setFeedback("Role created.");
    } catch (err) {
      setError(formatConvexError(err));
    }
  }

  async function handleCreateCircle(e: FormEvent) {
    e.preventDefault();
    clearAlerts();
    try {
      await createCircle({ familyId, name: circleName });
      setCircleName("");
      setFeedback("Circle created.");
    } catch (err) {
      setError(formatConvexError(err));
    }
  }

  async function handleCreateInvite(e: FormEvent) {
    e.preventDefault();
    clearAlerts();
    const chosenRole =
      (inviteRoleId as Id<"roles">) ||
      roles?.find((r) => !r.isGuardian)?._id ||
      roles?.[0]?._id;
    if (!chosenRole) return;
    try {
      const created = await createInvite({
        familyId,
        relationshipLabel: inviteLabel,
        roleId: chosenRole,
        scopeKind: "all",
        scopedCharacterIds: [],
        circleIds: inviteCircles,
      });
      setInviteLabel("");
      setInviteCircles([]);
      setLatestInviteCode(created.code);
      setFeedback(`Invite created: ${created.code}`);
    } catch (err) {
      setError(formatConvexError(err));
    }
  }

  const activeMembers = (members ?? []).filter((m) => m.status === "active");
  const formerMembers = (members ?? []).filter((m) => m.status === "former");

  return (
    <section className="stack">
      <div className="row between">
        <h2>{familyName}</h2>
        <nav className="tabs" aria-label="Family sections">
          <button
            type="button"
            className={tab === "members" ? "active" : ""}
            onClick={() => setTab("members")}
          >
            Members
          </button>
          {isGuardian && (
            <>
              <button
                type="button"
                className={tab === "roles" ? "active" : ""}
                onClick={() => setTab("roles")}
              >
                Roles
              </button>
              <button
                type="button"
                className={tab === "circles" ? "active" : ""}
                onClick={() => setTab("circles")}
              >
                Circles
              </button>
            </>
          )}
          {(isGuardian || canInvite) && (
            <button
              type="button"
              className={tab === "invites" ? "active" : ""}
              onClick={() => setTab("invites")}
            >
              Invites
            </button>
          )}
        </nav>
      </div>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      {feedback && <p className="status-pill">{feedback}</p>}

      {tab === "members" && (
        <div className="card stack">
          <h3>Active Caregivers ({activeMembers.length})</h3>
          <ul className="list">
            {activeMembers.map((m) => (
              <li key={m._id} className="row between">
                <div>
                  <strong>{m.displayName}</strong> — {m.relationshipLabel}{" "}
                  <span className="muted">({m.roleName})</span>
                </div>
                <div className="row">
                  {isGuardian && roles && (
                    <select
                      aria-label={`Role for ${m.displayName}`}
                      value={m.roleId}
                      onChange={async (e) => {
                        clearAlerts();
                        try {
                          await assignRole({
                            familyId,
                            membershipId: m._id,
                            roleId: e.target.value as Id<"roles">,
                          });
                          setFeedback("Role updated.");
                        } catch (err) {
                          setError(formatConvexError(err));
                        }
                      }}
                    >
                      {roles.map((r) => (
                        <option key={r._id} value={r._id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  )}
                  {isGuardian && m._id !== myMembershipId && (
                    <button
                      type="button"
                      className="danger"
                      onClick={async () => {
                        if (!window.confirm(`Remove ${m.displayName} from ${familyName}?`)) {
                          return;
                        }
                        clearAlerts();
                        try {
                          await removeMember({ familyId, membershipId: m._id });
                          setFeedback("Member removed.");
                        } catch (err) {
                          setError(formatConvexError(err));
                        }
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {formerMembers.length > 0 && (
            <>
              <h4>Former members</h4>
              <ul className="list muted">
                {formerMembers.map((m) => (
                  <li key={m._id}>
                    {m.displayName} ({m.relationshipLabel})
                  </li>
                ))}
              </ul>
            </>
          )}

          <div>
            <button
              type="button"
              className="danger"
              onClick={async () => {
                if (!window.confirm(`Leave ${familyName}?`)) return;
                clearAlerts();
                try {
                  await leaveFamily({ familyId });
                } catch (err) {
                  setError(formatConvexError(err));
                }
              }}
            >
              Leave Family
            </button>
          </div>
        </div>
      )}

      {tab === "roles" && isGuardian && (
        <div className="stack">
          <div className="card stack">
            <h3>Roles</h3>
            <ul className="list">
              {(roles ?? []).map((r) => (
                <li key={r._id} className="row between">
                  <div>
                    <strong>{r.name}</strong>{" "}
                    {r.isGuardian ? (
                      <span className="muted">(Built-in, all Rights)</span>
                    ) : (
                      <span className="muted">({r.rights.length} Rights)</span>
                    )}
                  </div>
                  {!r.isGuardian && (
                    <button
                      type="button"
                      className="danger"
                      onClick={async () => {
                        clearAlerts();
                        const fallback = (roles ?? []).find(
                          (other) => other._id !== r._id,
                        );
                        try {
                          await removeRole({
                            familyId,
                            roleId: r._id,
                            replacementRoleId: fallback?._id,
                          });
                          setFeedback("Role deleted.");
                        } catch (err) {
                          setError(formatConvexError(err));
                        }
                      }}
                    >
                      Delete
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <form onSubmit={handleCreateRole} className="card stack">
            <h3>Create custom Role</h3>
            <label className="field">
              <span>Role name</span>
              <input
                type="text"
                placeholder="e.g. Grandparent"
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                required
              />
            </label>
            {GRANTABLE_RIGHT_GROUPS.map((group) => (
              <fieldset key={group.label} className="fieldset">
                <legend>{group.label}</legend>
                <div className="checkbox-grid">
                  {group.rights.map((r) => (
                    <label key={r.key} className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={roleRights.includes(r.key)}
                        onChange={(e) =>
                          setRoleRights((prev) =>
                            toggleRightWithDependencies(
                              prev,
                              r.key,
                              e.target.checked,
                            ),
                          )
                        }
                      />
                      <span>{r.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <button type="submit">Create Role</button>
          </form>
        </div>
      )}

      {tab === "circles" && isGuardian && (
        <div className="stack">
          <form onSubmit={handleCreateCircle} className="card row">
            <input
              type="text"
              placeholder="New Circle (e.g. Close Family)"
              value={circleName}
              onChange={(e) => setCircleName(e.target.value)}
              required
            />
            <button type="submit">Add Circle</button>
          </form>

          {(circles ?? []).map((circle) => (
            <div key={circle._id} className="card stack">
              <div className="row between">
                <strong>{circle.name}</strong>
                <button
                  type="button"
                  className="danger"
                  onClick={async () => {
                    clearAlerts();
                    try {
                      await removeCircle({ familyId, circleId: circle._id });
                      setFeedback("Circle deleted.");
                    } catch (err) {
                      setError(formatConvexError(err));
                    }
                  }}
                >
                  Delete
                </button>
              </div>
              <div className="checkbox-grid">
                {activeMembers.map((m) => {
                  const inCircle = circle.memberIds.includes(m._id);
                  return (
                    <label key={m._id} className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={inCircle}
                        onChange={async (e) => {
                          clearAlerts();
                          const next = e.target.checked
                            ? [...circle.memberIds, m._id]
                            : circle.memberIds.filter((id) => id !== m._id);
                          try {
                            await setCircleMembers({
                              familyId,
                              circleId: circle._id,
                              memberIds: next as Id<"memberships">[],
                            });
                          } catch (err) {
                            setError(formatConvexError(err));
                          }
                        }}
                      />
                      <span>
                        {m.displayName} ({m.relationshipLabel})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "invites" && (isGuardian || canInvite) && (
        <div className="stack">
          <form onSubmit={handleCreateInvite} className="card stack">
            <h3>Create Invite (7-day, single-use)</h3>
            <label className="field">
              <span>Relationship label</span>
              <input
                type="text"
                placeholder="e.g. Grandma, Nanny, Dad"
                value={inviteLabel}
                onChange={(e) => setInviteLabel(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Role</span>
              <select
                value={
                  inviteRoleId ||
                  roles?.find((r) => !r.isGuardian)?._id ||
                  roles?.[0]?._id ||
                  ""
                }
                onChange={(e) => setInviteRoleId(e.target.value)}
              >
                {(roles ?? []).map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            {(circles ?? []).length > 0 && (
              <fieldset className="fieldset">
                <legend>Pre-filled Circles</legend>
                <div className="checkbox-grid">
                  {(circles ?? []).map((c) => (
                    <label key={c._id} className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={inviteCircles.includes(c._id)}
                        onChange={(e) =>
                          setInviteCircles((prev) =>
                            e.target.checked
                              ? [...prev, c._id]
                              : prev.filter((id) => id !== c._id),
                          )
                        }
                      />
                      <span>{c.name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <button type="submit">Generate Invite link & code</button>
          </form>

          {latestInviteCode && (
            <div className="card stack">
              <strong>Share this invite:</strong>
              <code>{`${window.location.origin}/invite/${latestInviteCode}`}</code>
              <span>
                Short code: <strong>{latestInviteCode}</strong>
              </span>
            </div>
          )}

          <div className="card stack">
            <h3>Pending Invites ({(pendingInvites ?? []).length})</h3>
            <ul className="list">
              {(pendingInvites ?? []).map((inv) => (
                <li key={inv._id} className="row between">
                  <div>
                    <code>{inv.code}</code> — {inv.relationshipLabel} (
                    {inv.roleName}){" "}
                    <Link to={`/invite/${inv.code}`}>preview</Link>
                  </div>
                  <button
                    type="button"
                    className="danger"
                    onClick={async () => {
                      clearAlerts();
                      try {
                        await revokeInvite({ familyId, inviteId: inv._id });
                        setFeedback("Invite revoked.");
                      } catch (err) {
                        setError(formatConvexError(err));
                      }
                    }}
                  >
                    Revoke
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
