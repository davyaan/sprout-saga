import { useState, type FormEvent } from "react";
import { Authenticated, Unauthenticated, useMutation, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { formatConvexError } from "../lib/rights";
import { AuthPage } from "./AuthPage";
import { FamilyWorkspace } from "./FamilyWorkspace";

interface HomePageProps {
  convexConfigured: boolean;
}

function AuthenticatedHome() {
  const families = useQuery(api.families.listMine, {});
  const createFamily = useMutation(api.families.create);
  const setLastUsed = useMutation(api.families.setLastUsed);

  const [selectedFamilyId, setSelectedFamilyId] =
    useState<Id<"families"> | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [familyName, setFamilyName] = useState("");
  const [relationshipLabel, setRelationshipLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (families === undefined) {
    return <p>Loading Families…</p>;
  }

  const activeFamily =
    families.find((f) => f.familyId === selectedFamilyId) ??
    families.find((f) => f.isLastUsed) ??
    families[0] ??
    null;

  async function handleCreateFamily(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await createFamily({
        name: familyName,
        relationshipLabel,
      });
      setSelectedFamilyId(created.familyId);
      setFamilyName("");
      setRelationshipLabel("");
      setShowCreateForm(false);
    } catch (err) {
      setError(formatConvexError(err));
    }
  }

  return (
    <div className="stack wide">
      <div className="row between wrap">
        <div className="row">
          {families.length > 0 && (
            <select
              aria-label="Switch Family"
              value={activeFamily?.familyId ?? ""}
              onChange={async (e) => {
                const nextId = e.target.value as Id<"families">;
                setSelectedFamilyId(nextId);
                await setLastUsed({ familyId: nextId });
              }}
            >
              {families.map((f) => (
                <option key={f.familyId} value={f.familyId}>
                  {f.name} ({f.relationshipLabel})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            {showCreateForm ? "Cancel" : "+ New Family"}
          </button>
          <Link className="button-link" to="/invite">
            Join with code
          </Link>
        </div>
      </div>

      {(showCreateForm || families.length === 0) && (
        <form onSubmit={handleCreateFamily} className="card stack">
          <h2>Create your Family</h2>
          <label className="field">
            <span>Family name</span>
            <input
              type="text"
              placeholder='e.g. "The Pasquiers"'
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Your relationship label</span>
            <input
              type="text"
              placeholder='e.g. "Dad", "Mom"'
              value={relationshipLabel}
              onChange={(e) => setRelationshipLabel(e.target.value)}
              required
            />
          </label>
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <button type="submit">Create Family</button>
        </form>
      )}

      {activeFamily && (
        <FamilyWorkspace
          familyId={activeFamily.familyId}
          familyName={activeFamily.name}
          isGuardian={activeFamily.isGuardian}
          canInvite={activeFamily.rights.includes("members.invite")}
          myMembershipId={activeFamily.membershipId}
        />
      )}
    </div>
  );
}

export function HomePage({ convexConfigured }: HomePageProps) {
  if (!convexConfigured) {
    return (
      <section className="card">
        <p className="status-pill">
          Convex: no <code>VITE_CONVEX_URL</code> configured
        </p>
      </section>
    );
  }

  return (
    <>
      <Unauthenticated>
        <AuthPage />
      </Unauthenticated>
      <Authenticated>
        <AuthenticatedHome />
      </Authenticated>
    </>
  );
}
