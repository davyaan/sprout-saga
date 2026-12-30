import { useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "@convex/_generated/api";

function mapAuthError(code: string): string {
  switch (code) {
    case "INVALID_CREDENTIALS":
    case "USER_NOT_FOUND":
      return "Invalid email/username or password.";
    case "USERNAME_TAKEN":
      return "An account with this email/username already exists.";
    case "PASSWORD_TOO_SHORT":
      return "Password is too short.";
    case "PASSWORD_TOO_COMMON":
      return "Please choose a less common password.";
    case "RATE_LIMITED":
      return "Too many attempts. Please wait a moment and try again.";
    default:
      return `Authentication error (${code}).`;
  }
}

export function AuthPage() {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth);
  const updateProfile = useMutation(api.users.updateProfile);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get("next") || "/";

  const pending = signingIn || signingUp;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedUser = username.trim().toLowerCase();

    if (mode === "signIn") {
      const res = await signIn({ username: trimmedUser, password });
      if (res.status !== "complete") {
        setError(mapAuthError(res.userError.error));
        return;
      }
      navigate(nextPath, { replace: true });
      return;
    }

    const res = await signUp({ username: trimmedUser, password });
    if (res.status !== "complete") {
      setError(mapAuthError(res.userError.error));
      return;
    }
    try {
      await updateProfile({
        displayName: displayName.trim() || trimmedUser,
        email: trimmedUser.includes("@") ? trimmedUser : undefined,
      });
    } catch {
      // Profile can still be updated later from settings.
    }
    navigate(nextPath, { replace: true });
  }

  return (
    <section className="card auth-card">
      <h2>{mode === "signIn" ? "Sign in" : "Create account"}</h2>
      <form onSubmit={handleSubmit} className="stack">
        <label className="field">
          <span>Email (or username)</span>
          <input
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={pending}
          />
        </label>
        {mode === "signUp" && (
          <label className="field">
            <span>Display name</span>
            <input
              type="text"
              autoComplete="name"
              placeholder="e.g. Vincent"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={pending}
            />
          </label>
        )}
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            autoComplete={
              mode === "signIn" ? "current-password" : "new-password"
            }
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={pending}
          />
        </label>
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending}>
          {pending
            ? "Please wait…"
            : mode === "signIn"
              ? "Sign in"
              : "Create account"}
        </button>
      </form>
      <button
        type="button"
        className="link-button"
        onClick={() => {
          setError(null);
          setMode(mode === "signIn" ? "signUp" : "signIn");
        }}
      >
        {mode === "signIn"
          ? "Need an account? Sign up"
          : "Already have an account? Sign in"}
      </button>
    </section>
  );
}
