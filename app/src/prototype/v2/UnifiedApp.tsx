import { useEffect, useMemo, useRef, useState } from "react";
import {
  ACTION_SPECS,
  BADGE_TIER_LABELS,
  BRANCH_META,
  getPrologueSizeForWeek,
  HAIR_COLOUR_CHOICES,
  MEASUREMENT_SPECS,
  t,
} from "../catalogs";
import {
  addDays,
  daysBetween,
  deriveBadgeShelfForMember,
  formatActionSummary,
  formatAgeLabel,
  formatMeasurementValue,
  formatShortDate,
  getEffectiveViewerContext,
  getMemberDisplay,
  PROTOTYPE_TODAY,
} from "../mockState";
import {
  ActionPixelIcon,
  BadgePixelMedallion,
  BranchPixelIcon,
  CharacterPixelAvatar,
  PrologueProduceSprite,
  SproutPixelEmblem,
  UiIcon,
} from "../PrototypeArt";
import type { WorldProps } from "../shared/protoActions";
import {
  buildCurveSvgPoints,
  formatCorrectedAgeHint,
  getCharacterSwitcherLabel,
  getStepOptionsForKind,
  MAX_EXPECTED_BABIES,
  validateMeasurementInput,
  validateSproutBirthDate,
} from "../shared/prototypeHelpers";
import type { ActionKind, MeasurementKind, ScreenKey } from "../types";
import { ConstellationGraphView } from "./ConstellationGraphView";
import { AdminPage, InboxPage, InvitesPage, SettingsPage } from "./MenuPages";
import { SagaGalleryView } from "./SagaGalleryView";
import "./v2.css";

export function UnifiedApp(props: WorldProps) {
  const {
    store,
    derived,
    screen,
    locale,
    resolvedTheme,
    palette,
    actions,
    toast,
    onDismissToast,
  } = props;

  const fr = locale === "fr";
  const [rewindOpen, setRewindOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const viewer = getEffectiveViewerContext(store);

  const activeScreen: ScreenKey =
    screen === "prologue"
      ? "sheet"
      : screen === "family"
        ? "admin"
        : screen;

  const activePregnancies = store.pregnancies.filter(
    (p) =>
      p.sproutedIntoChildIds.length === 0 &&
      !p.archivedAsMemorial &&
      viewer.visibleCharacterIds.has(p.id),
  );
  const visibleChildren = store.children.filter((c) =>
    viewer.visibleCharacterIds.has(c.id),
  );
  const allHeaderChars = [...visibleChildren, ...activePregnancies];
  const unreadNotifs = viewer.isPreviewing
    ? 0
    : store.notifications.filter((n) => n.unread).length;
  const isMenuPage =
    activeScreen === "inbox" ||
    activeScreen === "settings" ||
    activeScreen === "invites" ||
    activeScreen === "admin";

  const totalRewindDays = Math.max(
    1,
    daysBetween(derived.rewindMinDate, derived.rewindMaxDate),
  );
  const currentOffset = Math.max(
    0,
    Math.min(
      totalRewindDays,
      daysBetween(derived.rewindMinDate, store.rewindDate),
    ),
  );

  const rewindMarks = useMemo(() => {
    const list: Array<{ label: string; date: string }> = [];
    if (derived.activeEntity.kind === "child") {
      if (derived.rewindMinDate < derived.activeEntity.birthDate) {
        list.push({
          label: "Prologue",
          date: addDays(derived.activeEntity.birthDate, -60),
        });
      }
      list.push({
        label: fr ? "Éclosion" : "Sprout",
        date: derived.activeEntity.birthDate,
      });
      const m6 = addDays(derived.activeEntity.birthDate, 183);
      if (m6 < PROTOTYPE_TODAY) list.push({ label: fr ? "6 mois" : "6 mo", date: m6 });
      const m12 = addDays(derived.activeEntity.birthDate, 365);
      if (m12 < PROTOTYPE_TODAY) list.push({ label: fr ? "1 an" : "1 yr", date: m12 });
    }
    list.push({ label: fr ? "Aujourd'hui" : "Today", date: PROTOTYPE_TODAY });
    return list.filter(
      (m) => m.date >= derived.rewindMinDate && m.date <= PROTOTYPE_TODAY,
    );
  }, [derived.activeEntity, derived.rewindMinDate, fr]);

  const navItems: ReadonlyArray<{
    key: "saga" | "tree" | "sheet" | "care";
    icon: "saga" | "tree" | "sheet" | "care";
    label: string;
    shortLabel: string;
  }> = [
    { key: "saga", icon: "saga", label: "Saga", shortLabel: "Saga" },
    ...(viewer.can("unlock.view")
      ? [
          {
            key: "tree" as const,
            icon: "tree" as const,
            label: fr ? "Constellations" : "Constellations",
            shortLabel: fr ? "Arbre" : "Tree",
          },
        ]
      : []),
    ...(viewer.can("profile.view") || viewer.can("measurement.view")
      ? [
          {
            key: "sheet" as const,
            icon: "sheet" as const,
            label: fr ? "Fiche" : "Sheet",
            shortLabel: fr ? "Fiche" : "Sheet",
          },
        ]
      : []),
    ...(viewer.can("action.view") || viewer.can("badge.view")
      ? [
          {
            key: "care" as const,
            icon: "care" as const,
            label: fr ? "Soins" : "Care",
            shortLabel: fr ? "Soins" : "Care",
          },
        ]
      : []),
  ];

  return (
    <div
      className="v2-shell"
      data-theme={resolvedTheme}
      data-palette={palette}
    >
      {/* Ultra-Clean Single-Row Header */}
      <header className="v2-header">
        <div className="v2-header-inner">
          <div className="v2-header-left">
            <span className="v2-brand">
              <SproutPixelEmblem size={24} />
              <span className="v2-brand-name">minipo.ch</span>
            </span>

            {allHeaderChars.length === 1 ? (
              <span className="v2-single-char-badge">
                <span className="v2-single-char-name">
                  {allHeaderChars[0].kind === "child"
                    ? allHeaderChars[0].name
                    : allHeaderChars[0].babies[0]?.nickname ?? "Crevette"}
                </span>
                <span className="v2-char-pill-age">
                  {
                    getCharacterSwitcherLabel(
                      allHeaderChars[0],
                      store.rewindDate,
                      locale,
                    ).subtitle
                  }
                </span>
              </span>
            ) : (
              <div
                className="v2-char-select-wrap"
                role="group"
                aria-label={fr ? "Choisir le personnage" : "Switch character"}
              >
                {allHeaderChars.map((ent) => {
                  const info = getCharacterSwitcherLabel(
                    ent,
                    store.rewindDate,
                    locale,
                  );
                  const active = store.activeCharacterId === ent.id;
                  const shortTitle =
                    ent.kind === "child"
                      ? ent.name
                      : ent.babies[0]?.nickname ?? "Grossesse";
                  return (
                    <button
                      key={ent.id}
                      type="button"
                      aria-pressed={active}
                      className={`v2-char-pill ${active ? "is-active" : ""}`}
                      onClick={() => actions.setActiveCharacter(ent.id)}
                    >
                      <span className="v2-char-pill-name">{shortTitle}</span>
                      <span className="v2-char-pill-age">{info.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <nav
            className="v2-desktop-nav"
            aria-label={fr ? "Navigation principale" : "Primary navigation"}
          >
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-current={activeScreen === item.key ? "page" : undefined}
                className={`v2-nav-tab ${activeScreen === item.key ? "is-active" : ""}`}
                onClick={() => actions.navigateScreen(item.key)}
              >
                <UiIcon name={item.icon} size={17} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="v2-header-right">
            {/* Togglable Rewind Button */}
            <button
              type="button"
              aria-expanded={rewindOpen}
              className={`v2-hdr-btn ${rewindOpen || derived.isRewound ? "is-active" : ""}`}
              onClick={() => setRewindOpen((v) => !v)}
              aria-label={fr ? "Afficher ou masquer la timeline Rewind" : "Toggle Rewind timeline"}
            >
              <UiIcon name="rewind" size={17} />
              <span className="v2-hdr-label">
                {derived.isRewound
                  ? formatShortDate(store.rewindDate, locale)
                  : "Rewind"}
              </span>
            </button>

            {/* Compact Menu Dropdown Trigger (opens dedicated pages, NOT a drawer!) */}
            <div className="v2-menu-wrap" ref={menuRef}>
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className={`v2-hdr-btn ${menuOpen || isMenuPage ? "is-active" : ""}`}
                onClick={() => setMenuOpen((v) => !v)}
                aria-label={
                  fr
                    ? `Menu (${unreadNotifs} notifications non lues)`
                    : `Menu (${unreadNotifs} unread notifications)`
                }
              >
                <UiIcon name="menu" size={18} />
                {unreadNotifs > 0 && (
                  <span className="v2-unread-pip">{unreadNotifs}</span>
                )}
              </button>

              {menuOpen && (
                <div className="v2-menu-dropdown" role="menu">
                  {viewer.isPreviewing ? (
                    <button
                      type="button"
                      role="menuitem"
                      className="v2-menu-item is-active"
                      onClick={() => {
                        actions.stopPreviewAs();
                        setMenuOpen(false);
                      }}
                    >
                      <UiIcon name="arrow-left" size={17} />
                      <span style={{ flex: 1 }}>
                        {fr ? "Quitter l'aperçu" : "Exit preview"}
                      </span>
                    </button>
                  ) : (
                    (
                      [
                        {
                          key: "inbox",
                          icon: "bell",
                          label: fr ? "Boîte de réception" : "Inbox",
                          badge: unreadNotifs > 0 ? unreadNotifs : undefined,
                        },
                        {
                          key: "settings",
                          icon: "sliders",
                          label: fr ? "Paramètres" : "Settings",
                        },
                        {
                          key: "invites",
                          icon: "plus",
                          label: fr ? "Invitations" : "Invites",
                        },
                        {
                          key: "admin",
                          icon: "shield",
                          label: fr ? "Administration" : "Administration",
                        },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        role="menuitem"
                        className={`v2-menu-item ${activeScreen === item.key ? "is-active" : ""}`}
                        onClick={() => {
                          actions.navigateScreen(item.key);
                          setMenuOpen(false);
                        }}
                      >
                        <UiIcon name={item.icon} size={17} />
                        <span style={{ flex: 1 }}>{item.label}</span>
                        {"badge" in item && item.badge && (
                          <span className="v2-unread-pip">{item.badge}</span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Guardian Read-Only Preview Banner */}
      {viewer.isPreviewing && (
        <div className="v2-preview-banner" role="status" aria-live="polite">
          <div className="v2-preview-inner">
            <span className="v2-preview-text">
              <UiIcon name="shield" size={15} />
              <span>
                {fr ? "Aperçu en tant que " : "Previewing as "}
                <strong>
                  {viewer.effectiveMember.displayName} (
                  {viewer.effectiveMember.relationshipLabel}
                  {viewer.role &&
                  viewer.role.name.toLowerCase() !==
                    viewer.effectiveMember.relationshipLabel.toLowerCase()
                    ? ` · ${viewer.role.name}`
                    : ""}
                  )
                </strong>
                {fr ? " · Lecture seule" : " · Read-only"}
              </span>
            </span>
            <button
              type="button"
              className="v2-btn-secondary v2-preview-exit"
              onClick={() => actions.stopPreviewAs()}
            >
              <span>{fr ? "Quitter l'aperçu" : "Exit preview"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Togglable Rewind Drawer (hidden by default; slim banner if rewound & collapsed) */}
      {rewindOpen ? (
        <section
          className="v2-rewind-strip"
          aria-label={fr ? "Curseur temporel Rewind" : "Rewind time lens"}
        >
          <div className="v2-rewind-inner">
            <label
              htmlFor="v2-rewind-range"
              className="v2-mono"
              style={{ fontSize: "0.84rem", fontWeight: 700, whiteSpace: "nowrap" }}
            >
              {derived.isRewound
                ? `${fr ? "Vu au" : "As of"} ${formatShortDate(store.rewindDate, locale)}`
                : `${fr ? "Aujourd'hui" : "Today"} · ${formatShortDate(store.rewindDate, locale)}`}
            </label>

            <input
              id="v2-rewind-range"
              type="range"
              className="v2-rewind-slider"
              min={0}
              max={totalRewindDays}
              value={currentOffset}
              aria-valuetext={formatShortDate(store.rewindDate, locale)}
              onChange={(e) =>
                actions.setRewindDate(
                  addDays(derived.rewindMinDate, Number(e.target.value)),
                )
              }
            />

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {rewindMarks.map((m) => (
                <button
                  key={m.label}
                  type="button"
                  aria-pressed={store.rewindDate === m.date}
                  className={`v2-chip ${store.rewindDate === m.date ? "is-active" : ""}`}
                  onClick={() => actions.setRewindDate(m.date)}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                className="v2-btn-ghost"
                onClick={() => setRewindOpen(false)}
                aria-label={fr ? "Replier Rewind" : "Collapse Rewind"}
              >
                <UiIcon name="close" size={16} />
              </button>
            </div>
          </div>
        </section>
      ) : (
        derived.isRewound && (
          <div className="v2-rewind-strip">
            <div className="v2-rewind-active-pill">
              <span className="v2-mono">
                {fr
                  ? `Rewind actif · ${formatShortDate(store.rewindDate, locale)}`
                  : `Rewind active · ${formatShortDate(store.rewindDate, locale)}`}
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="v2-btn-ghost"
                  onClick={() => setRewindOpen(true)}
                >
                  {fr ? "Ajuster" : "Adjust"}
                </button>
                <button
                  type="button"
                  className="v2-btn-primary"
                  onClick={() => actions.setRewindDate(PROTOTYPE_TODAY)}
                >
                  {fr ? "Aujourd'hui" : "Today"}
                </button>
              </div>
            </div>
          </div>
        )
      )}

      {/* Main Content Stage */}
      <main className="v2-main">
        {activeScreen === "saga" && (
          <SagaGalleryView
            store={store}
            derived={derived}
            locale={locale}
            actions={actions}
          />
        )}

        {activeScreen === "tree" && (
          <ConstellationGraphView
            derived={derived}
            locale={locale}
            actions={actions}
            readOnly={viewer.isPreviewing}
          />
        )}

        {activeScreen === "sheet" && (
          <UnifiedSheetView
            derived={derived}
            locale={locale}
            actions={actions}
            readOnly={viewer.isPreviewing}
            canViewMeasurements={viewer.can("measurement.view")}
          />
        )}

        {activeScreen === "care" && (
          <UnifiedCareView
            store={store}
            derived={derived}
            locale={locale}
            actions={actions}
            readOnly={viewer.isPreviewing}
            canViewActions={viewer.can("action.view")}
            canViewBadges={viewer.can("badge.view")}
          />
        )}

        {activeScreen === "catchup" && (
          <UnifiedCatchUpDeck
            derived={derived}
            locale={locale}
            actions={actions}
          />
        )}

        {activeScreen === "inbox" && (
          <InboxPage store={store} locale={locale} actions={actions} />
        )}

        {activeScreen === "settings" && (
          <SettingsPage
            store={store}
            locale={locale}
            onLocaleChange={props.onLocaleChange}
            themePref={props.themePref}
            resolvedTheme={resolvedTheme}
            onThemePrefChange={props.onThemePrefChange}
            palette={palette}
            onPaletteChange={props.onPaletteChange}
            actions={actions}
          />
        )}

        {activeScreen === "invites" && (
          <InvitesPage store={store} locale={locale} actions={actions} />
        )}

        {activeScreen === "admin" && (
          <AdminPage store={store} locale={locale} actions={actions} />
        )}
      </main>

      {/* Fixed Native Mobile Bottom 4-Tab Bar */}
      <nav
        className="v2-mobile-nav"
        aria-label={fr ? "Navigation mobile" : "Mobile navigation"}
      >
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-current={activeScreen === item.key ? "page" : undefined}
            className={`v2-mobile-tab ${activeScreen === item.key ? "is-active" : ""}`}
            onClick={() => actions.navigateScreen(item.key)}
          >
            <UiIcon name={item.icon} size={20} />
            <span>{item.shortLabel}</span>
          </button>
        ))}
      </nav>

      {/* Instant Undo Toast */}
      {toast && (
        <div className="v2-toast" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.onUndo && toast.undoLabel && (
            <button
              type="button"
              className="v2-btn-primary"
              onClick={toast.onUndo}
            >
              <UiIcon name="undo" size={15} />
              <span>{toast.undoLabel}</span>
            </button>
          )}
          <button
            type="button"
            className="v2-btn-ghost"
            onClick={onDismissToast}
            aria-label={fr ? "Fermer" : "Dismiss"}
          >
            <UiIcon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   FICHE & PROLOGUE VIEW
   ========================================================================== */
function UnifiedSheetView({
  derived,
  locale,
  actions,
  readOnly = false,
  canViewMeasurements = true,
}: Pick<WorldProps, "derived" | "locale" | "actions"> & {
  readOnly?: boolean;
  canViewMeasurements?: boolean;
}) {
  const fr = locale === "fr";
  const [editingKind, setEditingKind] = useState<MeasurementKind | null>(null);
  const [expandedHistory, setExpandedHistory] = useState<MeasurementKind | null>(
    null,
  );
  const [val, setVal] = useState("");
  const [date, setDate] = useState(PROTOTYPE_TODAY);
  const [posture, setPosture] = useState<"lying" | "standing">("standing");
  const [err, setErr] = useState<string | null>(null);

  const [sproutOpen, setSproutOpen] = useState(false);
  const [sproutDate, setSproutDate] = useState(PROTOTYPE_TODAY);
  const [sproutErr, setSproutErr] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const isPrologue =
    derived.activeEntity.kind === "pregnancy" || derived.isPreSproutRewind;

  if (isPrologue && derived.effectivePregnancy) {
    const preg = derived.effectivePregnancy;
    const sizeSpec = getPrologueSizeForWeek(derived.pregnancyWeek);
    const nick = preg.babies[0]?.nickname ?? "Crevette";

    if (preg.archivedAsMemorial) {
      return (
        <section className="v2-surface v2-main-narrow">
          <h1 className="v2-h1">{nick}</h1>
          <p className="v2-sub">
            {fr
              ? "Conservé en mémorial discret. Aucun décompte ni notification ne sera affiché."
              : "Kept quietly as a memorial. No countdowns or notifications will appear."}
          </p>
        </section>
      );
    }

    return (
      <section className="v2-surface v2-main-narrow">
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <PrologueProduceSprite spriteId={sizeSpec.spriteId} size={64} />
          <div>
            <h1 className="v2-h1">{nick}</h1>
            <p className="v2-sub v2-mono">
              {fr
                ? `Semaine ${derived.pregnancyWeek} / 40 · ${t(sizeSpec.name, locale)} (${t(sizeSpec.approxLength, locale)})`
                : `Week ${derived.pregnancyWeek} / 40 · ${t(sizeSpec.name, locale)} (${t(sizeSpec.approxLength, locale)})`}
            </p>
          </div>
        </div>
        <p style={{ marginTop: 14, color: "var(--v2-muted)" }}>
          {t(sizeSpec.caption, locale)}
        </p>

        {!derived.isPreSproutRewind && !readOnly && (
          <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span>{fr ? "Nombre attendu :" : "Expected count:"}</span>
              <button
                type="button"
                className="v2-btn-secondary"
                disabled={preg.expectedCount <= 1}
                onClick={() =>
                  actions.updatePregnancyExpectedCount(
                    preg.id,
                    preg.expectedCount - 1,
                  )
                }
              >
                −
              </button>
              <strong className="v2-mono">{preg.expectedCount}</strong>
              <button
                type="button"
                className="v2-btn-secondary"
                disabled={preg.expectedCount >= MAX_EXPECTED_BABIES}
                onClick={() =>
                  actions.updatePregnancyExpectedCount(
                    preg.id,
                    preg.expectedCount + 1,
                  )
                }
              >
                +
              </button>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                className="v2-btn-primary"
                aria-expanded={sproutOpen}
                onClick={() => setSproutOpen((v) => !v)}
              >
                <UiIcon name="spark" size={16} />
                <span>{fr ? "Enregistrer l'éclosion" : "Record Sprout"}</span>
              </button>
              <button
                type="button"
                className="v2-btn-danger"
                aria-expanded={confirmEnd}
                onClick={() => setConfirmEnd((v) => !v)}
              >
                {fr ? "Clore la grossesse" : "End pregnancy"}
              </button>
            </div>

            {sproutOpen && (
              <form
                className="v2-star-sheet"
                style={{ marginTop: 4 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const eMsg = validateSproutBirthDate(
                    sproutDate,
                    preg.conceptionStartDate,
                    locale,
                  );
                  if (eMsg) {
                    setSproutErr(eMsg);
                    return;
                  }
                  setSproutErr(null);
                  actions.simulateSprout(preg.id, preg.expectedCount, sproutDate);
                }}
              >
                <label className="v2-field">
                  <span>{fr ? "Date de naissance" : "Birth date"}</span>
                  <input
                    type="date"
                    required
                    className="v2-input v2-mono"
                    min={preg.conceptionStartDate}
                    max={PROTOTYPE_TODAY}
                    value={sproutDate}
                    onChange={(e) => setSproutDate(e.target.value)}
                  />
                </label>
                {sproutErr && (
                  <p className="v2-error" role="alert">
                    {sproutErr}
                  </p>
                )}
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button type="submit" className="v2-btn-primary">
                    {fr ? "Confirmer l'éclosion" : "Confirm Sprout"}
                  </button>
                  <button
                    type="button"
                    className="v2-btn-secondary"
                    onClick={() => setSproutOpen(false)}
                  >
                    {fr ? "Annuler" : "Cancel"}
                  </button>
                </div>
              </form>
            )}

            {confirmEnd && (
              <div className="v2-star-sheet" style={{ marginTop: 4 }} role="alert">
                <strong>
                  {fr
                    ? "Archiver cette grossesse en mémorial discret ?"
                    : "Archive this pregnancy quietly as a memorial?"}
                </strong>
                <p className="v2-sub">
                  {fr
                    ? "Les décomptes de semaines et notifications seront coupés ; vos souvenirs du Prologue restent préservés."
                    : "Weekly countdowns and alerts stop immediately while Prologue memories remain safe."}
                </p>
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button
                    type="button"
                    className="v2-btn-danger"
                    onClick={() => {
                      actions.archivePregnancyMemorial(preg.id);
                      setConfirmEnd(false);
                    }}
                  >
                    {fr ? "Oui, archiver" : "Yes, archive"}
                  </button>
                  <button
                    type="button"
                    className="v2-btn-secondary"
                    onClick={() => setConfirmEnd(false)}
                  >
                    {fr ? "Annuler" : "Cancel"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  const childCtx = derived.ChildAsOfDate;
  if (!childCtx) return null;

  const byKind = new Map(derived.measurementsByKind.map((m) => [m.kind, m]));
  const gearKinds: MeasurementKind[] = [
    "clothing_size",
    "shoe_size",
    "teeth_count",
    "hair_length",
    "hair_colour",
  ];
  const curveKinds: MeasurementKind[] = [
    "weight",
    "length_height",
    "head_circumference",
  ];

  function openEditor(kind: MeasurementKind) {
    if (readOnly) return;
    if (editingKind === kind) {
      setEditingKind(null);
      return;
    }
    const item = byKind.get(kind);
    const spec = MEASUREMENT_SPECS.find((s) => s.kind === kind)!;
    setEditingKind(kind);
    setErr(null);
    setDate(PROTOTYPE_TODAY);
    if (spec.shape === "step" || spec.shape === "choice") {
      setVal(item?.latest?.stepValue ?? spec.steps?.[0]?.value ?? "");
    } else if (kind === "weight" && item?.latest?.numericValue) {
      setVal((item.latest.numericValue / 1000).toFixed(2));
    } else if (
      (kind === "length_height" || kind === "head_circumference") &&
      item?.latest?.numericValue
    ) {
      setVal((item.latest.numericValue / 10).toFixed(1));
    } else {
      setVal(
        item?.latest?.numericValue !== undefined
          ? String(item.latest.numericValue)
          : "",
      );
    }
  }

  const activeSpec = editingKind
    ? MEASUREMENT_SPECS.find((s) => s.kind === editingKind) ?? null
    : null;

  return (
    <div className="v2-two-col">
      {/* Left Column: Identity + RPG Gear Slots */}
      <section className="v2-surface">
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <CharacterPixelAvatar kind="child" size={56} />
          <div>
            <h1 className="v2-h1" style={{ fontSize: "1.6rem" }}>
              {childCtx.effectiveName}
            </h1>
            <p className="v2-sub">
              {childCtx.effectivePetName ? `« ${childCtx.effectivePetName} » · ` : ""}
              <span className="v2-mono">
                {formatAgeLabel(childCtx.chronologicalMonths, locale)}
              </span>
            </p>
          </div>
        </div>

        {childCtx.earlyWeeks > 0 && (
          <p
            style={{
              margin: "12px 0 0",
              padding: "8px 12px",
              borderRadius: 10,
              background: "var(--v2-surface-2)",
              fontSize: "0.84rem",
              color: "var(--v2-muted)",
            }}
          >
            {formatCorrectedAgeHint(
              childCtx.earlyWeeks,
              childCtx.correctedMonths,
              locale,
            )}
          </p>
        )}

        <h2 className="v2-h2" style={{ marginTop: 20 }}>
          {fr ? "Équipement & Traits" : "Gear & Traits"}
        </h2>

        <div className="v2-gear-grid">
          {gearKinds.map((kind) => {
            const spec = MEASUREMENT_SPECS.find((s) => s.kind === kind)!;
            const item = byKind.get(kind);
            const swatch =
              kind === "hair_colour"
                ? HAIR_COLOUR_CHOICES.find(
                    (c) => c.value === item?.latest?.stepValue,
                  )?.swatch
                : undefined;
            return (
              <button
                key={kind}
                type="button"
                aria-expanded={editingKind === kind}
                className={`v2-gear-slot ${editingKind === kind ? "is-open" : ""}`}
                onClick={() => openEditor(kind)}
              >
                <span style={{ fontSize: "0.78rem", color: "var(--v2-muted)" }}>
                  {t(spec.label, locale)}
                </span>
                <strong
                  className="v2-mono"
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.95rem" }}
                >
                  {swatch && (
                    <span
                      style={{
                        width: 13,
                        height: 13,
                        borderRadius: "50%",
                        background: swatch,
                        border: "1px solid var(--v2-border-strong)",
                      }}
                    />
                  )}
                  <span>
                    {item?.latest
                      ? formatMeasurementValue(item.latest, locale)
                      : "—"}
                  </span>
                </strong>
              </button>
            );
          })}
        </div>

        {editingKind && activeSpec && gearKinds.includes(editingKind) && (
          <form
            className="v2-star-sheet"
            onSubmit={(e) => {
              e.preventDefault();
              const res = validateMeasurementInput(
                editingKind,
                val,
                date,
                childCtx.child.birthDate,
                locale,
              );
              if (!res.ok) {
                setErr(res.error ?? "Erreur");
                return;
              }
              actions.addMeasurementBatch([
                {
                  kind: editingKind,
                  date,
                  numericValue:
                    activeSpec.shape === "count" ? res.numericValue : undefined,
                  stepValue:
                    activeSpec.shape === "step" || activeSpec.shape === "choice"
                      ? val
                      : undefined,
                },
              ]);
              setEditingKind(null);
            }}
          >
            <strong>{t(activeSpec.label, locale)}</strong>
            <div className="v2-form-grid">
              <label className="v2-field">
                <span>{fr ? "Valeur" : "Value"}</span>
                {activeSpec.shape === "step" || activeSpec.shape === "choice" ? (
                  <select
                    className="v2-select"
                    value={val}
                    onChange={(e) => setVal(e.target.value)}
                  >
                    {getStepOptionsForKind(editingKind, locale).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="v2-input v2-mono"
                    inputMode="numeric"
                    value={val}
                    onChange={(e) => setVal(e.target.value)}
                  />
                )}
              </label>
              <label className="v2-field">
                <span>Date</span>
                <input
                  type="date"
                  className="v2-input v2-mono"
                  min={childCtx.child.birthDate}
                  max={PROTOTYPE_TODAY}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
            </div>
            {err && (
              <p className="v2-error" role="alert">
                {err}
              </p>
            )}
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button type="submit" className="v2-btn-primary">
                {fr ? "Enregistrer" : "Save"}
              </button>
              <button
                type="button"
                className="v2-btn-secondary"
                onClick={() => setEditingKind(null)}
              >
                {fr ? "Annuler" : "Cancel"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Right Column: Personal Growth Curves + Soft-Delete History */}
      {canViewMeasurements && (
      <section className="v2-surface">
        <h2 className="v2-h2">
          {fr ? "Courbes de croissance" : "Growth curves"}
        </h2>
        <p className="v2-sub" style={{ marginBottom: 14 }}>
          {fr
            ? "Uniquement sa propre trajectoire, sans percentiles ni comparaison."
            : "Their own trajectory only — no percentiles or comparisons."}
        </p>

        {curveKinds.map((kind) => {
          const spec = MEASUREMENT_SPECS.find((s) => s.kind === kind)!;
          const item = byKind.get(kind);
          const pts = buildCurveSvgPoints(
            (item?.history ?? [])
              .filter((r) => typeof r.numericValue === "number")
              .map((r) => ({ date: r.date, value: r.numericValue! })),
            460,
            72,
          );
          const isAdd = editingKind === kind;
          const isHist = expandedHistory === kind;

          return (
            <div
              key={kind}
              style={{
                padding: "14px 0",
                borderBottom: "1px solid var(--v2-border)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <strong>{t(spec.label, locale)}</strong>
                    {item?.isStale && (
                      <span className="v2-kind-pill is-accent">
                        {fr ? "À actualiser" : "Needs refresh"}
                      </span>
                    )}
                  </div>
                  <div className="v2-mono" style={{ fontSize: "1.35rem", fontWeight: 700 }}>
                    {item?.latest
                      ? formatMeasurementValue(item.latest, locale)
                      : "—"}
                  </div>
                  {item?.deltaText && (
                    <span style={{ fontSize: "0.82rem", color: "var(--v2-muted)" }}>
                      {item.deltaText}
                    </span>
                  )}
                </div>

                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="v2-btn-secondary"
                    aria-expanded={isHist}
                    onClick={() => setExpandedHistory(isHist ? null : kind)}
                  >
                    {fr
                      ? `Historique (${item?.history.length ?? 0})`
                      : `History (${item?.history.length ?? 0})`}
                  </button>
                  {!readOnly && (
                    <button
                      type="button"
                      className="v2-btn-primary"
                      aria-expanded={isAdd}
                      onClick={() => openEditor(kind)}
                    >
                      <UiIcon name="plus" size={16} />
                    </button>
                  )}
                </div>
              </div>

              {pts.coords.length >= 2 && (
                <svg
                  style={{ width: "100%", height: 72, marginTop: 10, display: "block" }}
                  viewBox="0 0 460 72"
                  role="img"
                  aria-label={t(spec.label, locale)}
                >
                  <polyline
                    fill="none"
                    stroke="var(--v2-accent)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pts.polyline}
                  />
                  {pts.coords.map((pt) => (
                    <circle
                      key={`${pt.date}-${pt.x}`}
                      cx={pt.x}
                      cy={pt.y}
                      r="4"
                      fill="var(--v2-surface)"
                      stroke="var(--v2-accent)"
                      strokeWidth="2"
                    />
                  ))}
                </svg>
              )}

              {isAdd && (
                <form
                  className="v2-star-sheet"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const res = validateMeasurementInput(
                      kind,
                      val,
                      date,
                      childCtx.child.birthDate,
                      locale,
                    );
                    if (!res.ok) {
                      setErr(res.error ?? "Erreur");
                      return;
                    }
                    actions.addMeasurementBatch([
                      {
                        kind,
                        date,
                        numericValue: res.numericValue,
                        posture: kind === "length_height" ? posture : undefined,
                      },
                    ]);
                    setEditingKind(null);
                  }}
                >
                  <div className="v2-form-grid">
                    <label className="v2-field">
                      <span>
                        {t(spec.label, locale)} ({spec.unit})
                      </span>
                      <input
                        className="v2-input v2-mono"
                        inputMode="decimal"
                        value={val}
                        onChange={(e) => setVal(e.target.value)}
                      />
                    </label>
                    <label className="v2-field">
                      <span>Date</span>
                      <input
                        type="date"
                        className="v2-input v2-mono"
                        min={childCtx.child.birthDate}
                        max={PROTOTYPE_TODAY}
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                      />
                    </label>
                    {kind === "length_height" && (
                      <label className="v2-field">
                        <span>{fr ? "Position" : "Posture"}</span>
                        <select
                          className="v2-select"
                          value={posture}
                          onChange={(e) =>
                            setPosture(
                              e.target.value === "lying" ? "lying" : "standing",
                            )
                          }
                        >
                          <option value="standing">{fr ? "Debout" : "Standing"}</option>
                          <option value="lying">{fr ? "Couché" : "Lying"}</option>
                        </select>
                      </label>
                    )}
                  </div>
                  {err && (
                    <p className="v2-error" role="alert">
                      {err}
                    </p>
                  )}
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    <button type="submit" className="v2-btn-primary">
                      {fr ? "Enregistrer" : "Save"}
                    </button>
                    <button
                      type="button"
                      className="v2-btn-secondary"
                      onClick={() => setEditingKind(null)}
                    >
                      {fr ? "Annuler" : "Cancel"}
                    </button>
                  </div>
                </form>
              )}

              {isHist && item && (
                <div style={{ marginTop: 10 }}>
                  {item.history
                    .slice()
                    .reverse()
                    .map((rec) => (
                      <div key={rec.id} className="v2-row-sep">
                        <span className="v2-mono" style={{ fontSize: "0.84rem" }}>
                          {formatShortDate(rec.date, locale)} ·{" "}
                          <strong>{formatMeasurementValue(rec, locale)}</strong>
                        </span>
                        {!readOnly && (
                          <button
                            type="button"
                            className="v2-btn-ghost"
                            onClick={() => actions.softDeleteMeasurement(rec.id)}
                            aria-label={fr ? "Supprimer cette mesure" : "Delete measurement"}
                          >
                            <UiIcon name="trash" size={15} />
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
      )}
    </div>
  );
}

/* ==========================================================================
   SOINS & BADGES VIEW
   ========================================================================== */
function UnifiedCareView({
  store,
  derived,
  locale,
  actions,
  readOnly = false,
  canViewActions = true,
  canViewBadges = true,
}: Pick<WorldProps, "store" | "derived" | "locale" | "actions"> & {
  readOnly?: boolean;
  canViewActions?: boolean;
  canViewBadges?: boolean;
}) {
  const fr = locale === "fr";
  const [detailKind, setDetailKind] = useState<ActionKind | null>(null);
  const [amountMl, setAmountMl] = useState("180");
  const [note, setNote] = useState("");

  const isPrologue =
    derived.activeEntity.kind === "pregnancy" || derived.isPreSproutRewind;
  const shelf = deriveBadgeShelfForMember(
    store,
    store.badgeShelfTargetMembershipId,
    locale,
  );

  return (
    <div className="v2-two-col">
      {canViewActions && (
      <section className="v2-surface">
        <h1 className="v2-h1" style={{ fontSize: "1.6rem" }}>
          {readOnly
            ? fr
              ? "Journal de soins"
              : "Care log"
            : fr
              ? "Soins en 1 tap"
              : "1-Tap Care Log"}
        </h1>

        {isPrologue ? (
          <p className="v2-sub" style={{ marginTop: 10 }}>
            {fr
              ? "Le journal de soins démarre dès le jour de l'éclosion."
              : "Care logging begins on Sprout day."}
          </p>
        ) : (
          <>
            {!readOnly && derived.isRewound && (
              <p
                style={{
                  margin: "10px 0 0",
                  padding: "8px 12px",
                  borderRadius: 10,
                  background: "var(--v2-accent-soft)",
                  color: "var(--v2-accent)",
                  fontSize: "0.84rem",
                  fontWeight: 600,
                }}
              >
                {fr
                  ? "Rewind actif : tout soin rapide enregistré maintenant est daté à aujourd'hui."
                  : "Rewind active: new 1-tap care logs are always stamped for today."}
              </p>
            )}

            {!readOnly && (
              <div className="v2-care-grid">
                {ACTION_SPECS.map((spec) => (
                  <div
                    key={spec.kind}
                    style={{ display: "flex", flexDirection: "column", gap: 6 }}
                  >
                    <button
                      type="button"
                      className="v2-care-pad"
                      onClick={() => actions.logQuickCare(spec.kind)}
                    >
                      <ActionPixelIcon kind={spec.kind} size={26} />
                      <span>{t(spec.verb, locale)}</span>
                    </button>
                    <button
                      type="button"
                      className="v2-btn-secondary"
                      aria-expanded={detailKind === spec.kind}
                      onClick={() =>
                        setDetailKind(detailKind === spec.kind ? null : spec.kind)
                      }
                    >
                      {fr ? "+ détails" : "+ details"}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {!readOnly && detailKind && (
              <form
                className="v2-star-sheet"
                onSubmit={(e) => {
                  e.preventDefault();
                  actions.logCareAction({
                    kind: detailKind,
                    localDate: PROTOTYPE_TODAY,
                    localHour: new Date().getHours(),
                    feedSubtype: detailKind === "feed" ? "bottle" : undefined,
                    amountMl:
                      detailKind === "feed" ? Number(amountMl) || 180 : undefined,
                    note: note.trim() || undefined,
                  });
                  setNote("");
                  setDetailKind(null);
                }}
              >
                <strong>
                  {t(
                    ACTION_SPECS.find((s) => s.kind === detailKind)!.label,
                    locale,
                  )}
                </strong>
                <div className="v2-form-grid">
                  {detailKind === "feed" && (
                    <label className="v2-field">
                      <span>{fr ? "Volume (ml)" : "Amount (ml)"}</span>
                      <input
                        className="v2-input v2-mono"
                        inputMode="numeric"
                        value={amountMl}
                        onChange={(e) => setAmountMl(e.target.value)}
                      />
                    </label>
                  )}
                  <label className="v2-field">
                    <span>Note</span>
                    <input
                      className="v2-input"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </label>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button type="submit" className="v2-btn-primary">
                    {fr ? "Enregistrer" : "Save"}
                  </button>
                  <button
                    type="button"
                    className="v2-btn-secondary"
                    onClick={() => setDetailKind(null)}
                  >
                    {fr ? "Annuler" : "Cancel"}
                  </button>
                </div>
              </form>
            )}

            <h2 className="v2-h2" style={{ marginTop: 22 }}>
              {fr ? "Journal récent" : "Recent entries"}
            </h2>
            <div style={{ marginTop: 8 }}>
              {derived.careLogEntries.map((act) => (
                <div key={act.id} className="v2-row-sep">
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <ActionPixelIcon kind={act.kind} size={22} />
                    <div>
                      <strong>{formatActionSummary(act, locale)}</strong>
                      <div style={{ fontSize: "0.8rem", color: "var(--v2-muted)" }}>
                        <span className="v2-mono">
                          {formatShortDate(act.localDate, locale)} ·{" "}
                          {String(act.localHour).padStart(2, "0")}h
                        </span>{" "}
                        · {getMemberDisplay(store, act.authorMembershipId)}
                        {act.note ? ` — ${act.note}` : ""}
                      </div>
                    </div>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      className="v2-btn-ghost"
                      onClick={() => actions.softDeleteCareAction(act.id)}
                      aria-label={fr ? "Supprimer" : "Delete"}
                    >
                      <UiIcon name="trash" size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      )}

      {/* Caregiver Badge Shelf */}
      {canViewBadges && (
      <section className="v2-surface">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <h2 className="v2-h2">{fr ? "Badges des proches" : "Caregiver Badges"}</h2>
          <div style={{ display: "flex", gap: 6 }}>
            {store.members
              .filter((m) => m.id === "mem-damien" || m.id === "mem-helene")
              .map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={store.badgeShelfTargetMembershipId === m.id}
                  className={`v2-chip ${store.badgeShelfTargetMembershipId === m.id ? "is-active" : ""}`}
                  onClick={() => actions.setBadgeShelfTarget(m.id)}
                >
                  {m.displayName}
                </button>
              ))}
          </div>
        </div>

        <p className="v2-sub" style={{ marginBottom: 14 }}>
          {shelf.isOwnShelf
            ? fr
              ? "Votre étagère personnelle (1 tap sur + Couche 99→100 débloque Argent en direct)."
              : "Your personal shelf (1 tap on + Diaper 99→100 unlocks Silver live)."
            : fr
              ? "Vue proche : seuls les badges obtenus s'affichent, sans compteurs ni classement."
              : "Viewing another Caregiver: earned Badges only, no counts or rankings."}
        </p>

        {shelf.tracks
          .filter((tr) => shelf.isOwnShelf || tr.highestTier !== null)
          .map((tr) => (
            <div key={tr.key} className="v2-row-sep">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <BadgePixelMedallion tier={tr.highestTier ?? "none"} size={32} />
                <div>
                  <strong>{tr.title}</strong>
                  <div style={{ fontSize: "0.8rem", color: "var(--v2-muted)" }}>
                    {tr.highestTier
                      ? t(BADGE_TIER_LABELS[tr.highestTier], locale)
                      : fr
                        ? "En chemin"
                        : "Starting"}
                    {shelf.isOwnShelf && tr.nextThreshold
                      ? ` · ${tr.count} / ${tr.nextThreshold}`
                      : ""}
                  </div>
                </div>
              </div>
            </div>
          ))}
      </section>
      )}
    </div>
  );
}

/* ==========================================================================
   SINGLE-CARD CATCH-UP QUEST DECK
   ========================================================================== */
function UnifiedCatchUpDeck({
  derived,
  locale,
  actions,
}: Pick<WorldProps, "derived" | "locale" | "actions">) {
  const fr = locale === "fr";
  const [askMonth, setAskMonth] = useState(false);
  const [monthVal, setMonthVal] = useState("2026-08");
  const [staleVal, setStaleVal] = useState("");
  const [staleErr, setStaleErr] = useState<string | null>(null);

  const card = derived.catchUpMilestones[0] ?? null;
  const stale = derived.measurementsByKind.find((m) => m.isStale) ?? null;
  const staleSpec = stale
    ? MEASUREMENT_SPECS.find((s) => s.kind === stale.kind) ?? null
    : null;

  return (
    <div className="v2-main-narrow">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 14,
        }}
      >
        <button
          type="button"
          className="v2-btn-secondary"
          onClick={() => actions.navigateScreen("saga")}
        >
          <UiIcon name="arrow-left" size={16} />
          <span>{fr ? "Retour à la Saga" : "Back to Saga"}</span>
        </button>
        <span className="v2-mono" style={{ fontSize: "0.84rem", color: "var(--v2-muted)" }}>
          {fr
            ? `${derived.catchUpMilestones.length} cartes restantes`
            : `${derived.catchUpMilestones.length} cards left`}
        </span>
      </div>

      {card ? (
        <article className="v2-surface" style={{ padding: 26, borderColor: "var(--v2-accent)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <BranchPixelIcon branch={card.milestone.branch} size={24} />
            <span style={{ color: "var(--v2-muted)", fontWeight: 600 }}>
              {t(
                BRANCH_META.find((b) => b.key === card.milestone.branch)!.label,
                locale,
              )}
            </span>
          </div>
          <h1 className="v2-h1" style={{ marginTop: 10 }}>
            {t(card.milestone.title, locale)}
          </h1>
          <p className="v2-sub" style={{ fontSize: "1rem", marginTop: 8 }}>
            {t(card.milestone.flavor, locale)}
          </p>

          {!askMonth ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 22 }}>
              <button
                type="button"
                className="v2-btn-primary"
                onClick={() => setAskMonth(true)}
              >
                <UiIcon name="check" size={16} />
                <span>{fr ? "Déjà fait" : "Done"}</span>
              </button>
              <button
                type="button"
                className="v2-btn-secondary"
                onClick={() =>
                  actions.dismissCatchUpMilestone(card.milestone.key)
                }
              >
                {fr ? "Pas encore" : "Not yet"}
              </button>
              <button
                type="button"
                className="v2-btn-secondary"
                onClick={() =>
                  actions.unlockMilestone({
                    milestoneKey: card.milestone.key,
                    precision: "unknown",
                    fromCatchUp: true,
                  })
                }
              >
                {fr ? "Je ne sais plus" : "Don't remember"}
              </button>
            </div>
          ) : (
            <div className="v2-star-sheet">
              <label className="v2-field">
                <span>{fr ? "Vers quel mois ?" : "Around which month?"}</span>
                <input
                  type="month"
                  className="v2-input v2-mono"
                  value={monthVal}
                  onChange={(e) => setMonthVal(e.target.value)}
                />
              </label>
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button
                  type="button"
                  className="v2-btn-primary"
                  onClick={() => {
                    actions.unlockMilestone({
                      milestoneKey: card.milestone.key,
                      precision: "month",
                      date: `${monthVal}-15`,
                      fromCatchUp: true,
                    });
                    setAskMonth(false);
                  }}
                >
                  {fr ? "Valider" : "Confirm"}
                </button>
                <button
                  type="button"
                  className="v2-btn-secondary"
                  onClick={() => setAskMonth(false)}
                >
                  {fr ? "Retour" : "Back"}
                </button>
              </div>
            </div>
          )}
        </article>
      ) : stale && staleSpec && derived.ChildAsOfDate ? (
        <form
          className="v2-surface"
          onSubmit={(e) => {
            e.preventDefault();
            const res = validateMeasurementInput(
              stale.kind,
              staleVal,
              PROTOTYPE_TODAY,
              derived.ChildAsOfDate!.child.birthDate,
              locale,
            );
            if (!res.ok) {
              setStaleErr(res.error ?? "Erreur");
              return;
            }
            setStaleErr(null);
            actions.addMeasurementBatch([
              {
                kind: stale.kind,
                date: PROTOTYPE_TODAY,
                numericValue: res.numericValue,
                fromCatchUp: true,
              },
            ]);
            setStaleVal("");
          }}
        >
          <h1 className="v2-h1">
            {fr ? "Une mesure à actualiser" : "One measurement to refresh"}
          </h1>
          <p className="v2-sub">
            {t(staleSpec.label, locale)} ({staleSpec.unit ?? ""})
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
            <input
              className="v2-input v2-mono"
              style={{ flex: "1 1 180px" }}
              inputMode="decimal"
              placeholder="47,3"
              aria-label={t(staleSpec.label, locale)}
              value={staleVal}
              onChange={(e) => setStaleVal(e.target.value)}
            />
            <button type="submit" className="v2-btn-primary">
              {fr ? "Enregistrer" : "Save"}
            </button>
          </div>
          {staleErr && (
            <p className="v2-error" role="alert">
              {staleErr}
            </p>
          )}
        </form>
      ) : (
        <section className="v2-surface">
          <h1 className="v2-h1">{fr ? "Tout est à jour !" : "All caught up!"}</h1>
        </section>
      )}
    </div>
  );
}
