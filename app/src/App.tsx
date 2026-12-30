import { Authenticated, useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { Link, Route, Routes } from "react-router-dom";
import { api } from "@convex/_generated/api";
import { AuthPage } from "./pages/AuthPage";
import { HomePage } from "./pages/HomePage";
import { InvitePage } from "./pages/InvitePage";

interface AppProps {
  convexConfigured: boolean;
}

function HeaderAccountControls() {
  const me = useQuery(api.users.me, {});
  const { signOut } = useAuthActions();

  return (
    <div className="row">
      {me?.displayName && <span className="muted">{me.displayName}</span>}
      <button type="button" onClick={() => void signOut()}>
        Sign out
      </button>
    </div>
  );
}

export default function App({ convexConfigured }: AppProps) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="brand">
          <img
            src="/icon.svg"
            alt=""
            width={28}
            height={28}
            className="pixel-art"
          />
          <h1>minipo.ch</h1>
        </Link>
        {convexConfigured && (
          <Authenticated>
            <HeaderAccountControls />
          </Authenticated>
        )}
      </header>
      <main className="app-main">
        <Routes>
          <Route
            path="/"
            element={<HomePage convexConfigured={convexConfigured} />}
          />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/invite" element={<InvitePage />} />
          <Route path="/invite/:code" element={<InvitePage />} />
        </Routes>
      </main>
    </div>
  );
}
