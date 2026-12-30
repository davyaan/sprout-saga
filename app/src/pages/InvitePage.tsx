import { useState, type FormEvent } from "react";
import { Authenticated, Unauthenticated, useMutation, useQuery } from "convex/react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "@convex/_generated/api";
import { formatConvexError } from "../lib/rights";

export function InvitePage() {
  const { code: paramCode } = useParams<{ code?: string }>();
  const [manualCode, setManualCode] = useState(paramCode ?? "");
  const activeCode = (paramCode ?? manualCode).trim().toUpperCase();

  const preview = useQuery(
    api.invites.previewByCode,
    activeCode ? { code: activeCode } : "skip",
  );
  const acceptInvite = useMutation(api.invites.accept);
  const navigate = useNavigate();

  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  const isExpired = preview ? Date.now() > preview.expiresAt : false;

  async function handleAccept() {
    if (!activeCode) return;
    setError(null);
    setAccepting(true);
    try {
      await acceptInvite({ code: activeCode });
      navigate("/", { replace: true });
    } catch (err) {
      setError(formatConvexError(err));
    } finally {
      setAccepting(false);
    }
  }

  function handleLookup(e: FormEvent) {
    e.preventDefault();
    const cleaned = manualCode.trim().toUpperCase();
    if (cleaned) {
      navigate(`/invite/${encodeURIComponent(cleaned)}`);
    }
  }

  return (
    <section className="card">
      <h2>Join a Family</h2>

      {!paramCode && (
        <form onSubmit={handleLookup} className="row">
          <input
            type="text"
            placeholder="SPRT-7K2Q"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            required
          />
          <button type="submit">Look up code</button>
        </form>
      )}

      {activeCode && preview === undefined && <p>Checking invite…</p>}
      {activeCode && preview === null && (
        <p role="alert" className="error-text">
          Invite code <code>{activeCode}</code> was not found.
        </p>
      )}

      {preview && (
        <div className="stack">
          <p>
            <strong>{preview.familyName}</strong> invited you as{" "}
            <em>{preview.relationshipLabel}</em> ({preview.roleName}).
          </p>

          {preview.status !== "pending" ? (
            <p role="alert" className="error-text">
              This invite is{" "}
              {preview.status === "accepted" ? "already used" : "revoked"}.
            </p>
          ) : isExpired ? (
            <p role="alert" className="error-text">
              This invite has expired. Ask a Family member for a new one.
            </p>
          ) : (
            <>
              <Authenticated>
                {error && (
                  <p role="alert" className="error-text">
                    {error}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleAccept}
                  disabled={accepting}
                >
                  {accepting ? "Joining…" : `Accept and join ${preview.familyName}`}
                </button>
              </Authenticated>
              <Unauthenticated>
                <p>Sign in or create an account to accept this invite.</p>
                <Link
                  className="button-link"
                  to={`/auth?next=${encodeURIComponent(`/invite/${preview.code}`)}`}
                >
                  Continue to Sign in / Sign up
                </Link>
              </Unauthenticated>
            </>
          )}
        </div>
      )}
    </section>
  );
}
