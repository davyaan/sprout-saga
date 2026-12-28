import { useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";

const pingQuery = makeFunctionReference<
  "query",
  Record<string, never>,
  string
>("health:ping");

interface HomePageProps {
  convexConfigured: boolean;
}

function ConvexStatus() {
  const result = useQuery(pingQuery, {});

  if (result === undefined) {
    return <p className="status-pill">Convex: connecting…</p>;
  }
  return <p className="status-pill">Convex: connected ({result})</p>;
}

export function HomePage({ convexConfigured }: HomePageProps) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <img
          src="/icon.svg"
          alt=""
          width={28}
          height={28}
          className="pixel-art"
        />
        <h1>Sprout Saga</h1>
      </header>
      <main className="app-main">
        <p>Skeleton build — no features yet.</p>
        {convexConfigured ? (
          <ConvexStatus />
        ) : (
          <p className="status-pill">
            Convex: no <code>VITE_CONVEX_URL</code> configured
          </p>
        )}
      </main>
    </div>
  );
}
