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
  positions: Map<
    string,
    { x: number; y: number; col: number; node: MilestoneNodeView }
  >;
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

const NODE_W = 168;
const NODE_H = 60;
const COL_GAP = 64;
const ROW_GAP = 24;
const PAD_X = 94;
const PAD_Y = 44;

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
    560,
    PAD_X * 2 + Math.max(0, columns.length - 1) * (NODE_W + COL_GAP),
  );
  const contentHeight = maxRows * NODE_H + Math.max(0, maxRows - 1) * ROW_GAP;
  const height = Math.max(168, PAD_Y * 2 + contentHeight);

  const positions = new Map<
    string,
    { x: number; y: number; col: number; node: MilestoneNodeView }
  >();

  columns.forEach((col, colIdx) => {
    const x = PAD_X + colIdx * (NODE_W + COL_GAP);
    const colHeight =
      col.length * NODE_H + Math.max(0, col.length - 1) * ROW_GAP;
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
        x2: to.x - NODE_W / 2 - 9,
        y2: to.y,
        bothUnlocked:
          from.node.state === "unlocked" && to.node.state === "unlocked",
      });
    }
  }

  return { columns, positions, edges, width, height };
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 800px)").matches
      : false,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 800px)");
    const update = () => setIsMobile(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isMobile;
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
  const isMobile = useIsMobileViewport();
  const [viewMode, setViewMode] = useState<"focus" | "overview">("focus");
  const [selectedEra, setSelectedEra] = useState<Era>("baby");
  const [selectedBranch, setSelectedBranch] = useState<Branch>("movement");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const [precision, setPrecision] = useState<UnlockPrecision>("day");
  const [unlockDate, setUnlockDate] = useState(PROTOTYPE_TODAY);
  const [note, setNote] = useState("");
  const desktopSheetRef = useRef<HTMLDivElement | null>(null);
  const eraStripRef = useRef<HTMLDivElement | null>(null);
  const branchStripRef = useRef<HTMLDivElement | null>(null);

  const selectedNode =
    derived.skillTreeNodes.find((n) => n.milestone.key === selectedKey) ?? null;

  useEffect(() => {
    if (!selectedNode) return;
    setPrecision(selectedNode.unlock?.precision ?? "day");
    setUnlockDate(selectedNode.unlock?.date ?? PROTOTYPE_TODAY);
    setNote(selectedNode.unlock?.note ?? "");
    if (!isMobile) {
      desktopSheetRef.current?.focus({ preventScroll: true });
      desktopSheetRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [selectedNode, isMobile]);

  useEffect(() => {
    const activeEraBtn = eraStripRef.current?.querySelector<HTMLElement>(
      '[aria-pressed="true"]',
    );
    activeEraBtn?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }, [selectedEra]);

  useEffect(() => {
    const activeBranchBtn = branchStripRef.current?.querySelector<HTMLElement>(
      '[aria-pressed="true"]',
    );
    activeBranchBtn?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }, [selectedBranch]);

  if (!derived.ChildAsOfDate || derived.isPreSproutRewind) {
    return (
      <section
        className="v2-surface v2-main-narrow"
        style={{ textAlign: "center" }}
      >
        <h1 className="v2-h1">
          {fr
            ? "Les constellations n'ont pas encore germé"
            : "Constellations not sprouted yet"}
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

  function handleJumpToNode(targetKey: string) {
    const target = derived.skillTreeNodes.find(
      (x) => x.milestone.key === targetKey,
    );
    if (target) {
      setSelectedEra(target.milestone.era);
      setSelectedBranch(target.milestone.branch);
      setSelectedKey(target.milestone.key);
    }
  }

  return (
    <div className="v2-const-page">
      {/* Header + 2-Mode Toggle (Branche en grand vs Vue 5 branches) */}
      <header className="v2-const-header">
        <div className="v2-const-title-block">
          <h1 className="v2-h1">
            {fr ? "Constellations des jalons" : "Milestone Constellations"}
          </h1>
          <p className="v2-sub v2-const-sub-desktop">
            {fr
              ? "Chaque étoile peut être débloquée dans n'importe quel ordre — les flèches montrent simplement le chemin habituel."
              : "Any star can be unlocked in any order — arrows gently show typical progressions."}
          </p>
          <p className="v2-sub v2-const-sub-mobile">
            {fr
              ? "Débloquez chaque jalon librement, au rythme de votre enfant."
              : "Unlock any milestone freely, at your child's own pace."}
          </p>
        </div>

        <div className="v2-const-header-actions">
          {!readOnly &&
            !derived.isRewound &&
            derived.catchUpMilestones.length > 0 && (
              <button
                type="button"
                className="v2-btn-secondary v2-const-catchup-btn"
                onClick={() => actions.navigateScreen("catchup")}
              >
                <UiIcon name="spark" size={15} />
                <span>{fr ? "Rattrapage" : "Catch-up"}</span>
                <span className="v2-menu-count v2-mono">
                  {derived.catchUpMilestones.length}
                </span>
              </button>
            )}

          <div
            className="v2-seg-toggle"
            role="group"
            aria-label={
              fr
                ? "Mode d'affichage des constellations"
                : "Constellation layout mode"
            }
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
        </div>
      </header>

      {/* Era Filter Strip (Swipeable + CSS scroll-fade hints) */}
      <div
        ref={eraStripRef}
        className="v2-filter-bar v2-scroll-fade"
        role="group"
        aria-label={fr ? "Périodes" : "Eras"}
      >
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
              <span>{t(era.label, locale)}</span>{" "}
              <span
                className="v2-mono"
                style={{ fontSize: "0.75rem", opacity: 0.85 }}
              >
                {t(era.ageBand, locale)} · {eraDone}/{eraTotal}
              </span>
            </button>
          );
        })}
      </div>

      {/* Branch Picker Strip (Focus mode, Swipeable + CSS scroll-fade hints) */}
      {viewMode === "focus" && (
        <div
          ref={branchStripRef}
          className="v2-filter-bar v2-scroll-fade v2-const-branch-bar"
          role="group"
          aria-label={fr ? "Choisir une branche" : "Choose a branch"}
        >
          {BRANCH_META.map((b) => {
            const bNodes = derived.skillTreeNodes.filter(
              (n) =>
                n.milestone.era === selectedEra && n.milestone.branch === b.key,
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
                <span>{t(b.label, locale)}</span>{" "}
                <span
                  className="v2-mono"
                  style={{ fontSize: "0.75rem", opacity: 0.85 }}
                >
                  {bDone}/{bNodes.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Concise Visual Legend */}
      <div className="v2-const-legend">
        <span className="v2-legend-item">
          <span
            className="v2-legend-dot"
            style={{ background: "var(--v2-accent)" }}
            aria-hidden="true"
          />
          <span>{fr ? "Débloqué" : "Unlocked"}</span>
        </span>
        <span className="v2-legend-item">
          <span
            className="v2-legend-dot"
            style={{ border: "2px dashed var(--v2-accent)" }}
            aria-hidden="true"
          />
          <span>{fr ? "À portée" : "Next up"}</span>
        </span>
        <span className="v2-legend-item">
          <span
            className="v2-legend-dot"
            style={{ border: "2px solid var(--v2-border-strong)" }}
            aria-hidden="true"
          />
          <span>{fr ? "À venir" : "Upcoming"}</span>
        </span>
        <span className="v2-legend-item v2-legend-desktop-hint">
          <UiIcon name="arrow-right" size={14} />
          <span>
            {fr
              ? "Survolez ou sélectionnez une étoile pour éclairer ses liens"
              : "Hover or select a star to highlight its links"}
          </span>
        </span>
      </div>

      {/* Render 1 Branch (Focus) or All 5 Branches (Overview) */}
      <div className="v2-const-stack">
        {branchesToRender.map((branch) => {
          const branchNodes = derived.skillTreeNodes.filter(
            (n) =>
              n.milestone.era === selectedEra &&
              n.milestone.branch === branch.key,
          );
          const selectedInThisBranch = branchNodes.find(
            (n) => n.milestone.key === selectedKey,
          );

          return (
            <div key={branch.key} className="v2-const-branch-block">
              <BranchDagSection
                branch={branch}
                nodes={branchNodes}
                locale={locale}
                activeHighlightKey={activeHighlightKey}
                selectedKey={selectedKey}
                onHover={setHoveredKey}
                onSelect={(key) =>
                  setSelectedKey((prev) => (prev === key ? null : key))
                }
              />

              {/* Desktop: Sibling detail card cleanly below DAG (never nested inside card!) */}
              {!isMobile && selectedInThisBranch && (
                <StarDetailPanel
                  panelRef={desktopSheetRef}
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
                  onJumpToNode={handleJumpToNode}
                  onClose={() => setSelectedKey(null)}
                  actions={actions}
                  readOnly={readOnly}
                  isDialog={false}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Mobile: Native <dialog> bottom-sheet so tapping ANY star keeps scroll position! */}
      {isMobile && selectedNode && (
        <MobileStarDialog
          node={selectedNode}
          allNodes={derived.skillTreeNodes}
          birthDate={derived.ChildAsOfDate.child.birthDate}
          locale={locale}
          precision={precision}
          setPrecision={setPrecision}
          unlockDate={unlockDate}
          setUnlockDate={setUnlockDate}
          note={note}
          setNote={setNote}
          onJumpToNode={handleJumpToNode}
          onClose={() => setSelectedKey(null)}
          actions={actions}
          readOnly={readOnly}
        />
      )}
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
}: {
  branch: (typeof BRANCH_META)[number];
  nodes: MilestoneNodeView[];
  locale: Locale;
  activeHighlightKey: string | null;
  selectedKey: string | null;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
}) {
  const fr = locale === "fr";
  const markerBaseId = useId().replace(/:/g, "");
  const dag = useMemo(() => computeTopologicalDag(nodes), [nodes]);
  const branchColor = BRANCH_COLOR_VAR[branch.key];
  const unlockedCount = nodes.filter((n) => n.state === "unlocked").length;
  const pct =
    nodes.length > 0 ? Math.round((unlockedCount / nodes.length) * 100) : 0;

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
      {/* Anchored Branch Header (never scrolls horizontally with DAG!) */}
      <div className="v2-dag-head">
        <div className="v2-dag-head-left">
          <BranchPixelIcon branch={branch.key} size={24} />
          <div>
            <h2 className="v2-h2">{t(branch.label, locale)}</h2>
            <span className="v2-dag-head-desc">
              {t(branch.shortDesc, locale)}
            </span>
          </div>
        </div>
        <div className="v2-dag-progress-wrap">
          <span className="v2-mono v2-dag-progress-text">
            {unlockedCount} / {nodes.length}{" "}
            {fr ? "débloqués" : "unlocked"}
          </span>
          <div className="v2-dag-progress-track" aria-hidden="true">
            <div
              className="v2-dag-progress-fill"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Desktop Left-to-Right Topological Graph inside its own keyboard-scrollable region */}
      <div
        className="v2-dag-desktop v2-scroll-fade"
        role="region"
        tabIndex={0}
        aria-label={
          fr
            ? `Graphe des jalons ${t(branch.label, locale)}`
            : `${t(branch.label, locale)} milestone graph`
        }
      >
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
                refX="3"
                refY="5"
                markerUnits="userSpaceOnUse"
                markerWidth="11"
                markerHeight="11"
                orient="auto"
              >
                <path d="M 0.5 1.5 L 9.5 5 L 0.5 8.5 L 2.8 5 Z" fill={branchColor} />
              </marker>
              <marker
                id={`${markerBaseId}-hi`}
                viewBox="0 0 10 10"
                refX="3"
                refY="5"
                markerUnits="userSpaceOnUse"
                markerWidth="12"
                markerHeight="12"
                orient="auto"
              >
                <path d="M 0.5 1.5 L 9.5 5 L 0.5 8.5 L 2.8 5 Z" fill="var(--v2-accent)" />
              </marker>
              <marker
                id={`${markerBaseId}-soft`}
                viewBox="0 0 10 10"
                refX="3"
                refY="5"
                markerUnits="userSpaceOnUse"
                markerWidth="11"
                markerHeight="11"
                orient="auto"
              >
                <path
                  d="M 0.5 1.5 L 9.5 5 L 0.5 8.5 L 2.8 5 Z"
                  fill="var(--v2-border-strong)"
                />
              </marker>
            </defs>

            {dag.edges.map((edge) => {
              const isHighlighted =
                highlightSet !== null &&
                (edge.fromKey === activeHighlightKey ||
                  edge.toKey === activeHighlightKey);
              const isDimmed = highlightSet !== null && !isHighlighted;
              const startX = edge.x1 + 4;
              const endX = edge.x2 - 4;
              const dx = Math.max(18, (endX - startX) * 0.55);
              const pathD = `M ${edge.x1} ${edge.y1} L ${startX} ${edge.y1} C ${startX + dx} ${edge.y1}, ${endX - dx} ${edge.y2}, ${endX} ${edge.y2} L ${edge.x2} ${edge.y2}`;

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
                  strokeLinecap="butt"
                  strokeWidth={
                    isHighlighted ? 2.4 : edge.bothUnlocked ? 2 : 1.6
                  }
                  strokeDasharray={
                    edge.bothUnlocked || isHighlighted ? undefined : "5 4"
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
                onFocus={() => onHover(node.milestone.key)}
                onBlur={() => onHover(null)}
                onClick={() => onSelect(node.milestone.key)}
              >
                <span className="v2-dag-orb" aria-hidden="true">
                  {node.state === "unlocked" ? (
                    <UiIcon name="check" size={13} />
                  ) : node.state === "next_up" ? (
                    <UiIcon name="spark" size={13} />
                  ) : (
                    <span className="v2-dag-orb-dot" />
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
                      <span className="v2-dag-orb-dot" />
                    )}
                  </span>
                  <span className="v2-dag-mobile-text">
                    <strong className="v2-dag-mobile-title">
                      {t(node.milestone.title, locale)}
                    </strong>
                    {parentNames.length > 0 && (
                      <span className="v2-dag-mobile-parents">
                        {fr ? "Après : " : "Follows: "}
                        {parentNames.join(", ")}
                      </span>
                    )}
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
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

interface StarDetailSharedProps {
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
}

function MobileStarDialog(props: StarDetailSharedProps) {
  const { onClose, node, locale } = props;
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    function handleClose() {
      if (!dialog?.open) {
        onCloseRef.current();
      }
    }
    const supportsClosedBy = "closedBy" in HTMLDialogElement.prototype;
    let pressedOutside = false;
    function isOutside(e: PointerEvent) {
      if (!dialog) return false;
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    }
    function onPointerDown(e: PointerEvent) {
      pressedOutside = isOutside(e);
    }
    function onPointerUp(e: PointerEvent) {
      if (pressedOutside && isOutside(e)) {
        dialog?.close();
      }
      pressedOutside = false;
    }
    dialog.addEventListener("close", handleClose);
    if (!supportsClosedBy) {
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
    }
    return () => {
      dialog.removeEventListener("close", handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      }
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="v2-star-dialog"
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className="v2-star-dialog-grab" aria-hidden="true" />
      <StarDetailPanel
        {...props}
        titleId={titleId}
        isDialog={true}
        onClose={() => dialogRef.current?.close()}
        ariaLabel={t(node.milestone.title, locale)}
      />
    </dialog>
  );
}

function StarDetailPanel({
  panelRef,
  titleId,
  ariaLabel,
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
  isDialog,
}: StarDetailSharedProps & {
  panelRef?: React.RefObject<HTMLDivElement | null>;
  titleId?: string;
  ariaLabel?: string;
  isDialog: boolean;
}) {
  const fr = locale === "fr";
  const precisionId = useId();
  const dateId = useId();
  const noteId = useId();
  const dateErrorId = useId();
  const [dateError, setDateError] = useState<string | null>(null);

  useEffect(() => {
    setDateError(null);
  }, [node.milestone.key, precision, unlockDate]);

  const parents = node.milestone.parents
    .map((pk) => allNodes.find((n) => n.milestone.key === pk))
    .filter((x): x is MilestoneNodeView => Boolean(x));
  const children = allNodes.filter((n) =>
    n.milestone.parents.includes(node.milestone.key),
  );

  const birthYear = Number(birthDate.slice(0, 4)) || 2024;
  const currentYear = Number(PROTOTYPE_TODAY.slice(0, 4)) || 2026;
  const yearOptions: number[] = [];
  for (let y = currentYear; y >= birthYear; y -= 1) {
    yearOptions.push(y);
  }

  const monthValue = unlockDate.slice(0, 7);
  const yearValue = unlockDate.slice(0, 4);
  const birthMonth = birthDate.slice(0, 7);
  const todayMonth = PROTOTYPE_TODAY.slice(0, 7);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (precision !== "unknown") {
      if (!unlockDate || unlockDate < birthDate || unlockDate > PROTOTYPE_TODAY) {
        setDateError(
          fr
            ? `La date doit être comprise entre le ${formatShortDate(birthDate, locale)} et aujourd'hui.`
            : `Date must be between ${formatShortDate(birthDate, locale)} and today.`,
        );
        return;
      }
    }
    actions.unlockMilestone({
      milestoneKey: node.milestone.key,
      precision,
      date: precision === "unknown" ? undefined : unlockDate,
      note: note.trim() || undefined,
    });
    onClose();
  }

  const HeadingTag = isDialog ? "h1" : "h3";

  return (
    <div
      ref={panelRef}
      tabIndex={isDialog ? undefined : -1}
      className={isDialog ? "v2-star-dialog-inner" : "v2-star-sheet"}
      aria-label={isDialog ? undefined : ariaLabel ?? t(node.milestone.title, locale)}
    >
      <div className="v2-star-head">
        <div>
          <HeadingTag id={titleId} className="v2-h2 v2-star-title">
            {t(node.milestone.title, locale)}
          </HeadingTag>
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
        <div className="v2-star-links">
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
        <p className="v2-sub v2-star-readonly">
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
        <form onSubmit={handleSubmit} noValidate>
          <div className="v2-form-grid">
            <div className="v2-field">
              <label htmlFor={precisionId}>
                {fr ? "Précision de date" : "Date precision"}
              </label>
              <select
                id={precisionId}
                className="v2-select"
                value={precision}
                onChange={(e) => {
                  const next = e.target.value as UnlockPrecision;
                  setPrecision(next);
                  if (next === "month" && unlockDate < birthDate) {
                    setUnlockDate(PROTOTYPE_TODAY);
                  }
                }}
              >
                <option value="day">{fr ? "Jour précis" : "Exact day"}</option>
                <option value="month">
                  {fr ? "Mois approximatif" : "Month"}
                </option>
                <option value="year">{fr ? "Année" : "Year"}</option>
                <option value="unknown">
                  {fr
                    ? "Je ne sais plus exactement"
                    : "Don't remember exact date"}
                </option>
              </select>
            </div>

            {precision === "day" && (
              <div className="v2-field">
                <label htmlFor={dateId}>Date</label>
                <input
                  id={dateId}
                  type="date"
                  required
                  className="v2-input v2-mono"
                  min={birthDate}
                  max={PROTOTYPE_TODAY}
                  value={unlockDate}
                  aria-invalid={dateError ? "true" : "false"}
                  aria-describedby={dateError ? dateErrorId : undefined}
                  onChange={(e) => setUnlockDate(e.target.value)}
                />
              </div>
            )}

            {precision === "month" && (
              <div className="v2-field">
                <label htmlFor={dateId}>{fr ? "Mois" : "Month"}</label>
                <input
                  id={dateId}
                  type="month"
                  required
                  className="v2-input v2-mono"
                  min={birthMonth}
                  max={todayMonth}
                  value={monthValue}
                  aria-invalid={dateError ? "true" : "false"}
                  aria-describedby={dateError ? dateErrorId : undefined}
                  onChange={(e) => {
                    const ym = e.target.value;
                    if (!ym) return;
                    const candidate = `${ym}-15`;
                    if (candidate < birthDate) setUnlockDate(birthDate);
                    else if (candidate > PROTOTYPE_TODAY)
                      setUnlockDate(PROTOTYPE_TODAY);
                    else setUnlockDate(candidate);
                  }}
                />
              </div>
            )}

            {precision === "year" && (
              <div className="v2-field">
                <label htmlFor={dateId}>{fr ? "Année" : "Year"}</label>
                <select
                  id={dateId}
                  className="v2-select v2-mono"
                  value={yearValue}
                  onChange={(e) => {
                    const y = e.target.value;
                    const candidate = `${y}-06-15`;
                    if (candidate < birthDate) setUnlockDate(birthDate);
                    else if (candidate > PROTOTYPE_TODAY)
                      setUnlockDate(PROTOTYPE_TODAY);
                    else setUnlockDate(candidate);
                  }}
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="v2-field">
              <label htmlFor={noteId}>
                {fr ? "Petit souvenir (optionnel)" : "Note (optional)"}
              </label>
              <input
                id={noteId}
                type="text"
                className="v2-input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  fr
                    ? "Ex. Quatre pas vers le canapé !"
                    : "e.g. Four steps to the sofa!"
                }
              />
            </div>
          </div>

          {dateError && (
            <p id={dateErrorId} className="v2-error" role="alert">
              {dateError}
            </p>
          )}

          <div className="v2-star-actions">
            <button type="submit" className="v2-btn-primary">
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
        </form>
      )}
    </div>
  );
}
