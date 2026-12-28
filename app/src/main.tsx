import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";

const convexUrl = import.meta.env.VITE_CONVEX_URL?.trim();
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

const rootTree = (
  <StrictMode>
    <BrowserRouter>
      {convex ? (
        <ConvexProvider client={convex}>
          <App convexConfigured />
        </ConvexProvider>
      ) : (
        <App convexConfigured={false} />
      )}
    </BrowserRouter>
  </StrictMode>
);

createRoot(document.getElementById("root")!).render(rootTree);
