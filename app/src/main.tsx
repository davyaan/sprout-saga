import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexReactClient } from "convex/react";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { BrowserRouter } from "react-router-dom";
import { api } from "@convex/_generated/api";
import App from "./App";
import "./index.css";

const convexUrl = import.meta.env.VITE_CONVEX_URL?.trim();
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

const rootTree = (
  <StrictMode>
    <BrowserRouter>
      {convex ? (
        <ConvexAuthProvider
          client={convex}
          api={{
            refreshSession: api.auth.refreshSession,
            signOut: api.auth.signOut,
            isAuthenticated: api.auth.isAuthenticated,
          }}
        >
          <App convexConfigured />
        </ConvexAuthProvider>
      ) : (
        <App convexConfigured={false} />
      )}
    </BrowserRouter>
  </StrictMode>
);

createRoot(document.getElementById("root")!).render(rootTree);
