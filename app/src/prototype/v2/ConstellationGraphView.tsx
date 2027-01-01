import { useEffect, useId, useMemo, useRef, useState } from "react";
import { BRANCH_META, ERA_META, milestones, t } from "../catalogs";
import { formatShortDate, PROTOTYPE_TODAY } from "../mockState";
import { BranchPixelIcon, UiIcon } from "../PrototypeArt";
import type { WorldProps } from "../shared/protoActions";
import type {
  Branch,
  Era,
  Locale,
  MilestoneNodeView,
  UnlockPrecision,
} from "../types";

const BRANCH_COLOR_VAR: Record<Branch, string> = {
  movement: "var(--v2-br-movement)",
  cognitive: "var(--v2-br-cognitive)",
  social: "var(--v2-br-social)",
  language: "var(--v2-br-language)",
  selfcare: "var(--v2-br-selfcare)",
};

interface ComputedDag {
  columns: MilestoneNodeView[][];
  positions: Map<string, { x: number; y: number; col: number; node: MilestoneNodeView }>;
  edges: Array<{
    id: string;
    fromKey: string;
    toKey: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    bothUnlocked: boolean;
  }>;
  width: number;
  height: number;
}

const NODE_W = 176;
const NODE_H = 62;
const COL_GAP = 72;
const ROW_GAP = 26;
const PAD_X = 104;
const PAD_Y = 50;

function computeTopologicalDag(nodes: MilestoneNodeView[]): ComputedDag {
  const byKey = new Map(nodes.map((n) => [n.milestone.key, n]));
  const depthMemo = new Map<string, number>();

  function getDepth(key: string, visiting = new Set<string>()): number {
    if (depthMemo.has(key)) return depthMemo.get(key)!;
    if (visiting.has(key)) return 0;
    visiting.add(key);
    const node = byKey.get(key);
    if (!node) return 0;
    const localParents = node.milestone.parents.filter((pk) => byKey.has(pk));
    const depth =
      localParents.length === 0
        ? 0
        : 1 + Math.max(...localParents.map((pk) => getDepth(pk, visiting)));
    depthMemo.set(key, depth);
    return depth;
  }

  const columns: MilestoneNodeView[][] = [];
  for (const node of nodes) {
    const d = getDepth(node.milestone.key);
    while (columns.length <= d) columns.push([]);
    columns[d].push(node);
  }

  for (const col of columns) {
    col.sort((a, b) => a.milestone.emergesAt - b.milestone.emergesAt);
  }

  const maxRows = Math.max(1, ...columns.map((c) => c.length));
  const width = Math.max(
    620,
    PAD_X * 2 + Math.max(0, columns.length - 1) * (NODE_W + COL_GAP),
  );
  const contentHeight = maxRows * NODE_H + Math.max(0, maxRows - 1) * ROW_GAP;
  const height = Math.max(180, PAD_Y * 2 + contentHeight);

  const positions = new Map<
    string,
    { x: number; y: number; col: number; node: MilestoneNodeView }
  >();

  columns.forEach((col, colIdx) => {
    const x = PAD_X + colIdx * (NODE_W + COL_GAP);
    const colHeight = col.length * NODE_H + Math.max(0, col.length - 1) * ROW_GAP;
    const startY = (height - colHeight) / 2 + NODE_H / 2;
    col.forEach((node, rowIdx) => {
      const y = startY + rowIdx * (NODE_H + ROW_GAP);
      positions.set(node.milestone.key, { x, y, col: colIdx, node });
    });
  });

  const edges: ComputedDag["edges"] = [];
  for (const node of nodes) {
    const to = positions.get(node.milestone.key);
    if (!to) continue;
    for (const pk of node.milestone.parents) {
      const from = positions.get(pk);
      if (!from) continue;
      edges.push({
        id: `${pk}__${node.milestone.key}`,
        fromKey: pk,
        toKey: node.milestone.key,
        x1: from.x + NODE_W / 2,
        y1: from.y,
        x2: to.x - NODE_W / 2 - 4,
        y2: to.y,
        bothUnlocked:
          from.node.state === "unlocked" && to.node.state === "unlocked",
      });
    }
  }

  return { columns, positions, edges, width, height };
}

export function ConstellationGraphView({
  derived,
  locale,
  actions,
  readOnly = false,
}: Pick<WorldProps, "derived" | "locale" | "actions"> & {
  readOnly?: boolean;
}) {
  const fr = locale === "fr";
  const [viewMode, setViewMode] = useState<"focus" | "overview">("focus");
  const [selectedEra, setSelectedEra] = useState<Era>("baby");
  const [selectedBranch, setSelectedBranch] = useState<Branch>("movement");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const [precision, setPrecision] = useState<UnlockPrecision>("day");
  const [unlockDate, setUnlockDate] = useState(PROTOTYPE_TODAY);
  const [note, setNote] = useState("");
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const selectedNode =
    derived.skillTreeNodes.find((n) => n.milestone.key === selectedKey) ?? null;

  useEffect(() => {
    if (selectedNode) {
      setPrecision(selectedNode.unlock?.precision ?? "day");
      setUnlockDate(selectedNode.unlock?.date ?? PROTOTYPE_TODAY);
      setNote(selectedNode.unlock?.note ?? "");
      sheetRef.current?.focus();
    }
  }, [selectedNode]);

  if (!derived.ChildAsOfDate || derived.isPreSproutRewind) {
    return (
      <section className="v2-surface v2-main-narrow" style={{ textAlign: "center" }}>
        <h1 className="v2-h1">
          {fr ? "Les constellations n'ont pas encore germé" : "Constellations not sprouted yet"}
        </h1>
        <p className="v2-sub" style={{ marginBottom: 14 }}>
          {fr
            ? "L'arbre de jalons s'allume dès le jour de l'éclosion. Revenez à aujourd'hui ou parcourez le Prologue."
            : "The milestone tree begins on Sprout day. Return to today or enjoy the Prologue."}
        </p>
        <button
          type="button"
          className="v2-btn-primary"
          onClick={() => actions.setRewindDate(PROTOTYPE_TODAY)}
        >
          {fr ? "Revenir à aujourd'hui" : "Return to today"}
        </button>
      </section>
    );
  }

  const branchesToRender =
    viewMode === "focus"
      ? BRANCH_META.filter((b) => b.key === selectedBranch)
      : BRANCH_META;

  const activeHighlightKey = hoveredKey ?? selectedKey;

  return (
    <div>
      {/* Header + 2-Mode Toggle (Branche en grand vs Vue 5 branches) */}
      <header className="v2-const-header">
        <div>
          <h1 className="v2-h1">
            {fr ? "Constellations des jalons" : "Milestone Constellations"}
          </h1>
          <p className="v2-sub">
            {fr
              ? "Chaque étoile peut être débloquée dans n'importe quel ordre — les flèches montrent simplement le chemin habituel."
              : "Any star can be unlocked in any order — arrows gently show typical progressions."}
          </p>
        </div>

        <div
          className="v2-seg-toggle"
          role="group"
          aria-label={fr ? "Mode d'affichage des constellations" : "Constellation layout mode"}
        >
          <button
            type="button"
            aria-pressed={viewMode === "focus"}
            className={`v2-seg-btn ${viewMode === "focus" ? "is-active" : ""}`}
            onClick={() => setViewMode("focus")}
          >
            <UiIcon name="spark" size={15} />
            <span>{fr ? "Branche en grand" : "Single branch"}</span>
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "overview"}
            className={`v2-seg-btn ${viewMode === "overview" ? "is-active" : ""}`}
            onClick={() => setViewMode("overview")}
          >
            <UiIcon name="layers" size={15} />
            <span>{fr ? "Vue 5 branches" : "All 5 branches"}</span>
          </button>
        </div>
      </header>

      {/* Era Filter + Branch Picker (when in focus mode) */}
      <div className="v2-filter-bar" role="group" aria-label={fr ? "Périodes" : "Eras"}>
        {ERA_META.map((era) => {
          const eraTotal = derived.skillTreeNodes.filter(
            (n) => n.milestone.era === era.key,
          ).length;
          const eraDone = derived.skillTreeNodes.filter(
            (n) => n.milestone.era === era.key && n.state === "unlocked",
          ).length;
          return (
            <button
              key={era.key}
              type="button"
              aria-pressed={selectedEra === era.key}
              className={`v2-chip ${selectedEra === era.key ? "is-active" : ""}`}
              onClick={() => {
                setSelectedEra(era.key);
                setSelectedKey(null);
              }}
            >
              <span>{t(era.label, locale)}</span>
              <span className="v2-mono" style={{ fontSize: "0.75rem", opacity: 0.85 }}>
                {t(era.ageBand, locale)} · {eraDone}/{eraTotal}
              </span>
            </button>
          );
        })}
      </div>

      {viewMode === "focus" && (
        <div
          className="v2-filter-bar"
          style={{ marginTop: -8 }}
          role="group"
          aria-label={fr ? "Choisir une branche" : "Choose a branch"}
        >
          {BRANCH_META.map((b) => {
            const bNodes = derived.skillTreeNodes.filter(
              (n) => n.milestone.era === selectedEra && n.milestone.branch === b.key,
            );
            const bDone = bNodes.filter((n) => n.state === "unlocked").length;
            return (
              <button
                key={b.key}
                type="button"
                aria-pressed={selectedBranch === b.key}
                className={`v2-chip ${selectedBranch === b.key ? "is-active" : ""}`}
                onClick={() => {
                  setSelectedBranch(b.key);
                  setSelectedKey(null);
                }}
              >
                <BranchPixelIcon branch={b.key} size={17} />
                <span>{t(b.label, locale)}</span>
                <span className="v2-mono" style={{ fontSize: "0.75rem", opacity: 0.85 }}>
                  {bDone}/{bNodes.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Clear Visual Legend */}
      <div className="v2-const-legend">
        <span className="v2-legend-item">
          <span className="v2-legend-dot" style={{ background: "var(--v2-accent)" }} />
          <span>{fr ? "Débloqué" : "Unlocked"}</span>
        </span>
        <span className="v2-legend-item">
          <span
            className="v2-legend-dot"
            style={{ border: "2px dashed var(--v2-accent)" }}
          />
          <span>{fr ? "À portée" : "Next up"}</span>
        </span>
        <span className="v2-legend-item">
          <span
            className="v2-legend-dot"
            style={{ border: "2px solid var(--v2-border-strong)" }}
          />
          <span>{fr ? "À venir (cliquable librement)" : "Upcoming (freely unlockable)"}</span>
        </span>
        <span className="v2-legend-item">
          <UiIcon name="arrow-right" size={14} />
          <span>{fr ? "Survolez ou touchez une étoile pour éclairer ses liens" : "Hover or tap a star to highlight its links"}</span>
        </span>
      </div>

      {/* Render 1 Branch (Focus) or All 5 Branches (Overview) */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {branchesToRender.map((branch) => {
          const branchNodes = derived.skillTreeNodes.filter(
            (n) =>
              n.milestone.era === selectedEra && n.milestone.branch === branch.key,
          );
          const selectedInThisBranch = branchNodes.find(
            (n) => n.milestone.key === selectedKey,
          );

          return (
            <BranchDagSection
              key={branch.key}
              branch={branch}
              nodes={branchNodes}
              locale={locale}
              activeHighlightKey={activeHighlightKey}
              selectedKey={selectedKey}
              onHover={setHoveredKey}
              onSelect={(key) =>
                setSelectedKey((prev) => (prev === key ? null : key))
              }
              anchoredSheet={
                selectedInThisBranch ? (
                  <AnchoredStarSheet
                    sheetRef={sheetRef}
                    node={selectedInThisBranch}
                    allNodes={derived.skillTreeNodes}
                    birthDate={derived.ChildAsOfDate!.child.birthDate}
                    locale={locale}
                    precision={precision}
                    setPrecision={setPrecision}
                    unlockDate={unlockDate}
                    setUnlockDate={setUnlockDate}
                    note={note}
                    setNote={setNote}
                    onJumpToNode={(targetKey) => {
                      const target = derived.skillTreeNodes.find(
                        (x) => x.milestone.key === targetKey,
                      );
                      if (target) {
                        setSelectedEra(target.milestone.era);
                        setSelectedBranch(target.milestone.branch);
                        setSelectedKey(target.milestone.key);
                      }
                    }}
                    onClose={() => setSelectedKey(null)}
                    actions={actions}
                    readOnly={readOnly}
                  />
                ) : null
              }
            />
          );
        })}
      </div>
    </div>
  );
}

function BranchDagSection({
  branch,
  nodes,
  locale,
  activeHighlightKey,
  selectedKey,
  onHover,
  onSelect,
  anchoredSheet,
}: {
  branch: (typeof BRANCH_META)[number];
  nodes: MilestoneNodeView[];
  locale: Locale;
  activeHighlightKey: string | null;
  selectedKey: string | null;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
  anchoredSheet: React.ReactNode;
}) {
  const fr = locale === "fr";
  const markerBaseId = useId().replace(/:/g, "");
  const dag = useMemo(() => computeTopologicalDag(nodes), [nodes]);
  const branchColor = BRANCH_COLOR_VAR[branch.key];
  const unlockedCount = nodes.filter((n) => n.state === "unlocked").length;

  // Compute direct neighbors for activeHighlightKey (only if it belongs to this branch)
  const highlightSet = useMemo(() => {
    if (!activeHighlightKey || !dag.positions.has(activeHighlightKey)) {
      return null;
    }
    const set = new Set<string>([activeHighlightKey]);
    for (const edge of dag.edges) {
      if (edge.fromKey === activeHighlightKey) set.add(edge.toKey);
      if (edge.toKey === activeHighlightKey) set.add(edge.fromKey);
    }
    return set;
  }, [activeHighlightKey, dag]);

  return (
    <section
      className="v2-dag-frame"
      style={{ ["--branch-color" as string]: branchColor }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          marginBottom: 14,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <BranchPixelIcon branch={branch.key} size={24} />
          <div>
            <h2 className="v2-h2">{t(branch.label, locale)}</h2>
            <span style={{ fontSize: "0.82rem", color: "var(--v2-muted)" }}>
              {t(branch.shortDesc, locale)}
            </span>
          </div>
        </div>
        <span className="v2-mono" style={{ fontSize: "0.84rem", fontWeight: 700 }}>
          {unlockedCount} / {nodes.length} {fr ? "débloqués" : "unlocked"}
        </span>
      </div>

      {/* Desktop Left-to-Right Topological Graph with Arrowed SVG Connectors */}
      <div className="v2-dag-desktop">
        <div
          className="v2-dag-canvas"
          style={{ width: dag.width, height: dag.height }}
        >
          <svg
            className="v2-dag-svg"
            viewBox={`0 0 ${dag.width} ${dag.height}`}
            aria-hidden="true"
          >
            <defs>
              <marker
                id={`${markerBaseId}-lit`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={branchColor} />
              </marker>
              <marker
                id={`${markerBaseId}-hi`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--v2-accent)" />
              </marker>
              <marker
                id={`${markerBaseId}-soft`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--v2-border-strong)" />
              </marker>
            </defs>

            {dag.edges.map((edge) => {
              const isHighlighted =
                highlightSet !== null &&
                (edge.fromKey === activeHighlightKey ||
                  edge.toKey === activeHighlightKey);
              const isDimmed = highlightSet !== null && !isHighlighted;
              const dx = Math.max(36, (edge.x2 - edge.x1) * 0.48);
              const pathD = `M ${edge.x1} ${edge.y1} C ${edge.x1 + dx} ${edge.y1}, ${edge.x2 - dx} ${edge.y2}, ${edge.x2} ${edge.y2}`;

              const stroke = isHighlighted
                ? "var(--v2-accent)"
                : edge.bothUnlocked
                  ? branchColor
                  : "var(--v2-border-strong)";
              const marker = isHighlighted
                ? `url(#${markerBaseId}-hi)`
                : edge.bothUnlocked
                  ? `url(#${markerBaseId}-lit)`
                  : `url(#${markerBaseId}-soft)`;

              return (
                <path
                  key={edge.id}
                  d={pathD}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isHighlighted ? 2.8 : edge.bothUnlocked ? 2.3 : 1.75}
                  strokeDasharray={
                    edge.bothUnlocked || isHighlighted ? undefined : "6 4"
                  }
                  opacity={isDimmed ? 0.25 : 0.95}
                  markerEnd={marker}
                />
              );
            })}
          </svg>

          {Array.from(dag.positions.values()).map(({ x, y, node }) => {
            const isSel = selectedKey === node.milestone.key;
            const isDim =
              highlightSet !== null && !highlightSet.has(node.milestone.key);
            return (
              <button
                key={node.milestone.key}
                type="button"
                aria-expanded={isSel}
                className={`v2-dag-node is-${node.state} ${isSel ? "is-selected" : ""} ${isDim ? "is-dimmed" : ""}`}
                style={{ left: x, top: y }}
                onMouseEnter={() => onHover(node.milestone.key)}
                onMouseLeave={() => onHover(null)}
                onClick={() => onSelect(node.milestone.key)}
              >
                <span className="v2-dag-orb" aria-hidden="true">
                  {node.state === "unlocked" ? (
                    <UiIcon name="check" size={13} />
                  ) : node.state === "next_up" ? (
                    <UiIcon name="spark" size={13} />
                  ) : (
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        background: "currentColor",
                      }}
                    />
                  )}
                </span>
                <span className="v2-dag-node-text">
                  <span className="v2-dag-node-title">
                    {t(node.milestone.title, locale)}
                  </span>
                  <span className="v2-dag-node-sub">
                    {node.state === "unlocked"
                      ? node.unlock?.date
                        ? formatShortDate(node.unlock.date, locale)
                        : fr
                          ? "Débloqué"
                          : "Unlocked"
                      : node.state === "next_up"
                        ? fr
                          ? "À portée"
                          : "Next up"
                        : `~${node.milestone.emergesAt}m`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Top-to-Bottom Vertical Levels (Zero horizontal scroll!) */}
      <div className="v2-dag-mobile">
        {dag.columns.map((col, idx) => (
          <div key={idx} className="v2-dag-level">
            <div className="v2-dag-level-label">
              {idx === 0
                ? fr
                  ? "Premiers repères"
                  : "Starting steps"
                : fr
                  ? `Étape ${idx + 1}`
                  : `Step ${idx + 1}`}
            </div>
            {col.map((node) => {
              const isSel = selectedKey === node.milestone.key;
              const parentNames = node.milestone.parents
                .map((pk) => milestones.find((m) => m.key === pk))
                .filter(Boolean)
                .map((m) => t(m!.title, locale));
              return (
                <button
                  key={node.milestone.key}
                  type="button"
                  aria-expanded={isSel}
                  className={`v2-dag-mobile-card is-${node.state} ${isSel ? "is-selected" : ""}`}
                  onClick={() => onSelect(node.milestone.key)}
                >
                  <span className="v2-dag-orb" aria-hidden="true">
                    {node.state === "unlocked" ? (
                      <UiIcon name="check" size={13} />
                    ) : node.state === "next_up" ? (
                      <UiIcon name="spark" size={13} />
                    ) : (
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: "currentColor",
                        }}
                      />
                    )}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: "block", fontSize: "0.9rem" }}>
                      {t(node.milestone.title, locale)}
                    </strong>
                    {parentNames.length > 0 && (
                      <span
                        style={{
                          display: "block",
                          fontSize: "0.76rem",
                          color: "var(--v2-muted)",
                        }}
                      >
                        {fr ? "Après : " : "Follows: "}
                        {parentNames.join(", ")}
                      </span>
                    )}
                  </span>
                  <span className="v2-dag-node-sub">
                    {node.state === "unlocked"
                      ? node.unlock?.date
                        ? formatShortDate(node.unlock.date, locale)
                        : "✓"
                      : node.state === "next_up"
                        ? fr
                          ? "À portée"
                          : "Next"
                        : `~${node.milestone.emergesAt}m`}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Anchored Star Disclosure right inside this branch */}
      {anchoredSheet}
    </section>
  );
}

function AnchoredStarSheet({
  sheetRef,
  node,
  allNodes,
  birthDate,
  locale,
  precision,
  setPrecision,
  unlockDate,
  setUnlockDate,
  note,
  setNote,
  onJumpToNode,
  onClose,
  actions,
  readOnly,
}: {
  sheetRef: React.RefObject<HTMLDivElement | null>;
  node: MilestoneNodeView;
  allNodes: MilestoneNodeView[];
  birthDate: string;
  locale: Locale;
  precision: UnlockPrecision;
  setPrecision: (p: UnlockPrecision) => void;
  unlockDate: string;
  setUnlockDate: (d: string) => void;
  note: string;
  setNote: (n: string) => void;
  onJumpToNode: (key: string) => void;
  onClose: () => void;
  actions: WorldProps["actions"];
  readOnly: boolean;
}) {
  const fr = locale === "fr";
  const parents = node.milestone.parents
    .map((pk) => allNodes.find((n) => n.milestone.key === pk))
    .filter((x): x is MilestoneNodeView => Boolean(x));
  const children = allNodes.filter((n) =>
    n.milestone.parents.includes(node.milestone.key),
  );

  return (
    <div
      ref={sheetRef}
      tabIndex={-1}
      className="v2-star-sheet"
      aria-label={t(node.milestone.title, locale)}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
        }}
      >
        <div>
          <h3 className="v2-h2" style={{ fontSize: "1.22rem" }}>
            {t(node.milestone.title, locale)}
          </h3>
          <p className="v2-sub">{t(node.milestone.flavor, locale)}</p>
        </div>
        <button
          type="button"
          className="v2-btn-ghost"
          onClick={onClose}
          aria-label={fr ? "Fermer" : "Close"}
        >
          <UiIcon name="close" size={18} />
        </button>
      </div>

      {/* Clickable Parent & Next-Step Navigation Chips */}
      {(parents.length > 0 || children.length > 0) && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            marginTop: 12,
            paddingTop: 10,
            borderTop: "1px solid var(--v2-border)",
          }}
        >
          {parents.map((p) => (
            <button
              key={p.milestone.key}
              type="button"
              className="v2-chip"
              onClick={() => onJumpToNode(p.milestone.key)}
            >
              <UiIcon name="arrow-left" size={14} />
              <span>{t(p.milestone.title, locale)}</span>
            </button>
          ))}
          {children.map((ch) => (
            <button
              key={ch.milestone.key}
              type="button"
              className="v2-chip"
              onClick={() => onJumpToNode(ch.milestone.key)}
            >
              <span>{t(ch.milestone.title, locale)}</span>
              <UiIcon name="arrow-right" size={14} />
            </button>
          ))}
        </div>
      )}

      {readOnly ? (
        <p
          className="v2-sub"
          style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--v2-border)" }}
        >
          {node.state === "unlocked"
            ? node.unlock?.date
              ? `${fr ? "Débloqué le" : "Unlocked on"} ${formatShortDate(node.unlock.date, locale)}${node.unlock.note ? ` — « ${node.unlock.note} »` : ""}`
              : fr
                ? "Jalon débloqué."
                : "Milestone unlocked."
            : fr
              ? "Aperçu en lecture seule."
              : "Read-only preview."}
        </p>
      ) : (
        <>
          <div className="v2-form-grid">
            <label className="v2-field">
              <span>{fr ? "Précision de date" : "Date precision"}</span>
              <select
                className="v2-select"
                value={precision}
                onChange={(e) => setPrecision(e.target.value as UnlockPrecision)}
              >
                <option value="day">{fr ? "Jour précis" : "Exact day"}</option>
                <option value="month">{fr ? "Mois approximatif" : "Month"}</option>
                <option value="year">{fr ? "Année" : "Year"}</option>
                <option value="unknown">
                  {fr ? "Je ne sais plus exactement" : "Don't remember exact date"}
                </option>
              </select>
            </label>

            {precision !== "unknown" && (
              <label className="v2-field">
                <span>Date</span>
                <input
                  type="date"
                  className="v2-input v2-mono"
                  min={birthDate}
                  max={PROTOTYPE_TODAY}
                  value={unlockDate}
                  onChange={(e) => setUnlockDate(e.target.value)}
                />
              </label>
            )}

            <label className="v2-field">
              <span>{fr ? "Petit souvenir (optionnel)" : "Note (optional)"}</span>
              <input
                type="text"
                className="v2-input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  fr ? "Ex. Quatre pas vers le canapé !" : "e.g. Four steps to the sofa!"
                }
              />
            </label>
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <button
              type="button"
              className="v2-btn-primary"
              onClick={() => {
                actions.unlockMilestone({
                  milestoneKey: node.milestone.key,
                  precision,
                  date: precision === "unknown" ? undefined : unlockDate,
                  note: note.trim() || undefined,
                });
                onClose();
              }}
            >
              <UiIcon name="check" size={16} />
              <span>
                {node.state === "unlocked"
                  ? fr
                    ? "Mettre à jour"
                    : "Update unlock"
                  : fr
                    ? "Débloquer ce jalon"
                    : "Unlock milestone"}
              </span>
            </button>

            {node.state === "unlocked" && (
              <button
                type="button"
                className="v2-btn-danger"
                onClick={() => {
                  actions.removeMilestoneUnlock(node.milestone.key);
                  onClose();
                }}
              >
                <UiIcon name="trash" size={16} />
                <span>{fr ? "Retirer le déblocage" : "Remove unlock"}</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
