import { useEffect, useId, useMemo, useRef, useState } from "react";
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
import type { ActionKind, Locale, MeasurementKind, ScreenKey, ToastNotice } from "../types";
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
  const [charPickerOpen, setCharPickerOpen] = useState(false);
  const menuId = useId();
  const charPickerId = useId();
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const menuPopRef = useRef<HTMLDivElement | null>(null);
  const charPickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const pop = menuPopRef.current;
    if (!pop) return;
    function onToggle(e: Event) {
      const ev = e as ToggleEvent;
      setMenuOpen(ev.newState === "open");
    }
    function onBeforeToggle(e: Event) {
      const ev = e as ToggleEvent;
      if (ev.newState !== "open") return;
      if (
        typeof CSS !== "undefined" &&
        CSS.supports("position-area: block-end")
      ) {
        return;
      }
      const btn = menuTriggerRef.current;
      if (!btn || !pop) return;
      const rect = btn.getBoundingClientRect();
      pop.style.top = `${Math.round(rect.bottom + 8)}px`;
      pop.style.right = `${Math.max(12, Math.round(window.innerWidth - rect.right))}px`;
      pop.style.left = "auto";
    }
    pop.addEventListener("toggle", onToggle);
    pop.addEventListener("beforetoggle", onBeforeToggle);
    return () => {
      pop.removeEventListener("toggle", onToggle);
      pop.removeEventListener("beforetoggle", onBeforeToggle);
    };
  }, []);

  function closeMenuPopover() {
    const pop = menuPopRef.current;
    if (pop && pop.matches(":popover-open")) {
      pop.hidePopover();
    }
    setMenuOpen(false);
  }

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

  useEffect(() => {
    const pop = charPickerRef.current;
    if (!pop) return;
    function onToggle(e: Event) {
      const ev = e as ToggleEvent;
      setCharPickerOpen(ev.newState === "open");
    }
    pop.addEventListener("toggle", onToggle);
    return () => pop.removeEventListener("toggle", onToggle);
  }, []);

  function closeCharPicker() {
    const pop = charPickerRef.current as
      | (HTMLDivElement & { hidePopover?: () => void })
      | null;
    try {
      pop?.hidePopover?.();
    } catch {
      /* ignore */
    }
    setCharPickerOpen(false);
  }

  return (
    <div
      className="v2-shell"
      data-theme={resolvedTheme}
      data-palette={palette}
    >
      <a href="#v2-main-content" className="v2-skip-link">
        {fr ? "Aller au contenu principal" : "Skip to main content"}
      </a>

      {/* Ultra-Clean Single-Row Header */}
      <header className="v2-header">
        <div className="v2-header-inner">
          <div className="v2-header-left">
            <button
              type="button"
              className="v2-brand-btn"
              aria-label={fr ? "Accueil — Saga" : "Home — Saga"}
              onClick={() => actions.navigateScreen("saga")}
            >
              <SproutPixelEmblem size={26} />
            </button>

            {allHeaderChars.length === 1 && (() => {
              const onlyEnt = allHeaderChars[0];
              const onlyInfo = getCharacterSwitcherLabel(
                onlyEnt,
                store.rewindDate,
                locale,
              );
              const onlyName =
                onlyEnt.kind === "child"
                  ? onlyEnt.name
                  : onlyEnt.babies[0]?.nickname ?? "Grossesse";
              return (
                <span className="v2-single-char-title">
                  <span className="v2-single-char-name">{onlyName}</span>
                  <span className="v2-char-pill-age">{onlyInfo.subtitle}</span>
                </span>
              );
            })()}

            {allHeaderChars.length > 1 && (() => {
              const activeEnt =
                allHeaderChars.find((e) => e.id === store.activeCharacterId) ??
                allHeaderChars[0];
              const activeInfo = getCharacterSwitcherLabel(
                activeEnt,
                store.rewindDate,
                locale,
              );
              const activeShort =
                activeEnt.kind === "child"
                  ? activeEnt.name
                  : activeEnt.babies[0]?.nickname ?? "Grossesse";
              return (
                <div className="v2-char-picker-wrap">
                  <button
                    type="button"
                    popoverTarget={charPickerId}
                    aria-expanded={charPickerOpen}
                    aria-controls={charPickerId}
                    className={`v2-char-picker-btn ${charPickerOpen ? "is-open" : ""}`}
                    aria-label={fr ? "Changer d'enfant" : "Switch child"}
                  >
                    <span className="v2-char-pill-name">{activeShort}</span>
                    <span className="v2-char-pill-age">
                      {activeInfo.subtitle}
                    </span>
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="v2-char-picker-chevron"
                    >
                      <path d="M4.5 6.5L8 10l3.5-3.5" />
                    </svg>
                  </button>

                  <div
                    ref={charPickerRef}
                    id={charPickerId}
                    popover="auto"
                    className="v2-char-picker-pop"
                  >
                    <div
                      className="v2-menu-list"
                      role="listbox"
                      aria-label={
                        fr ? "Choisir l'enfant" : "Choose child"
                      }
                    >
                      {allHeaderChars.map((ent) => {
                        const info = getCharacterSwitcherLabel(
                          ent,
                          store.rewindDate,
                          locale,
                        );
                        const isActive = store.activeCharacterId === ent.id;
                        const shortTitle =
                          ent.kind === "child"
                            ? ent.name
                            : ent.babies[0]?.nickname ?? "Grossesse";
                        return (
                          <button
                            key={ent.id}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            className={`v2-menu-item ${isActive ? "is-active" : ""}`}
                            onClick={() => {
                              actions.setActiveCharacter(ent.id);
                              closeCharPicker();
                            }}
                          >
                            <span style={{ flex: 1 }}>{shortTitle}</span>
                            <span className="v2-char-pill-age">
                              {info.subtitle}
                            </span>
                            {isActive && <UiIcon name="check" size={15} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          <nav
            className="v2-desktop-nav"
            aria-label={fr ? "Principale" : "Primary"}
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

            {/* Native Popover Menu Trigger (opens dedicated pages, NOT a drawer!) */}
            <div className="v2-menu-wrap">
              <button
                ref={menuTriggerRef}
                type="button"
                popoverTarget={menuId}
                aria-expanded={menuOpen}
                aria-controls={menuId}
                className={`v2-hdr-btn v2-menu-trigger ${menuOpen || isMenuPage ? "is-active" : ""}`}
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

              <div
                ref={menuPopRef}
                id={menuId}
                popover="auto"
                className="v2-menu-dropdown"
              >
                <nav
                  className="v2-menu-list"
                  aria-label={fr ? "Menu secondaire" : "Secondary"}
                >
                  {viewer.isPreviewing ? (
                    <button
                      type="button"
                      className="v2-menu-item is-active"
                      onClick={() => {
                        actions.stopPreviewAs();
                        closeMenuPopover();
                      }}
                    >
                      <UiIcon name="arrow-left" size={17} />
                      <span style={{ flex: 1 }}>
                        {fr ? "Quitter l'aperçu" : "Exit preview"}
                      </span>
                    </button>
                  ) : (
                    <>
                      {viewer.canWrite &&
                        !derived.isRewound &&
                        derived.catchUpMilestones.length > 0 && (
                          <>
                            <button
                              type="button"
                              aria-current={
                                activeScreen === "catchup" ? "page" : undefined
                              }
                              className={`v2-menu-item ${activeScreen === "catchup" ? "is-active" : ""}`}
                              onClick={() => {
                                actions.navigateScreen("catchup");
                                closeMenuPopover();
                              }}
                            >
                              <UiIcon name="spark" size={17} />
                              <span style={{ flex: 1 }}>
                                {fr ? "Rattrapage" : "Catch-up"}
                              </span>
                              <span className="v2-menu-count v2-mono">
                                {derived.catchUpMilestones.length}
                              </span>
                            </button>
                            <div className="v2-menu-sep" role="separator" />
                          </>
                        )}
                      {(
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
                          aria-current={
                            activeScreen === item.key ? "page" : undefined
                          }
                          className={`v2-menu-item ${activeScreen === item.key ? "is-active" : ""}`}
                          onClick={() => {
                            actions.navigateScreen(item.key);
                            closeMenuPopover();
                          }}
                        >
                          <UiIcon name={item.icon} size={17} />
                          <span style={{ flex: 1 }}>{item.label}</span>
                          {"badge" in item && item.badge && (
                            <span className="v2-unread-pip">{item.badge}</span>
                          )}
                        </button>
                      ))}
                    </>
                  )}
                </nav>
              </div>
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
              <span className="v2-mono v2-rewind-pill-label">
                {fr ? "Rewind actif · " : "Rewind active · "}
                <span className="v2-nowrap">
                  {formatShortDate(store.rewindDate, locale)}
                </span>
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
      <main id="v2-main-content" tabIndex={-1} className="v2-main">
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
        aria-label={fr ? "Onglets mobiles" : "Mobile tabs"}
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

      {/* Top-Layer Redesigned Snackbar Region */}
      <SnackbarRegion
        toast={toast}
        locale={locale}
        onDismiss={onDismissToast}
      />
    </div>
  );
}

function SnackbarRegion({
  toast,
  locale,
  onDismiss,
}: {
  toast: ToastNotice | null;
  locale: Locale;
  onDismiss: () => void;
}) {
  const fr = locale === "fr";
  const popId = useId();
  const popRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const [liveText, setLiveText] = useState("");
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  function clearDismissTimer() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function startDismissTimer(durationMs: number) {
    clearDismissTimer();
    if (pausedRef.current) return;
    timerRef.current = window.setTimeout(() => {
      onDismissRef.current();
    }, durationMs);
  }

  useEffect(() => {
    const el = popRef.current;
    clearDismissTimer();
    pausedRef.current = false;

    if (!toast) {
      if (el && "hidePopover" in el) {
        try {
          if (el.matches(":popover-open")) el.hidePopover();
        } catch {
          /* ignore */
        }
      }
      return;
    }

    if (el && "showPopover" in el) {
      try {
        if (!el.matches(":popover-open")) el.showPopover();
      } catch {
        /* ignore */
      }
    }

    const announcement =
      toast.onUndo && toast.undoLabel
        ? `${toast.message}. ${fr ? "Actions disponibles." : "Actions available."}`
        : toast.message;

    const docWithNotify = document as Document & {
      ariaNotify?: (text: string) => void;
    };
    if (typeof docWithNotify.ariaNotify === "function") {
      docWithNotify.ariaNotify(announcement);
    } else {
      setLiveText("");
      requestAnimationFrame(() => setLiveText(announcement));
    }

    startDismissTimer(toast.onUndo ? 6800 : 4800);
    return clearDismissTimer;
  }, [toast, fr]);

  return (
    <div
      className="v2-toast-region"
      role="region"
      aria-label={fr ? "Notifications" : "Notifications"}
    >
      <div className="v2-sr-only" aria-live="polite" aria-atomic="true">
        {liveText}
      </div>

      {toast && (
        <div
          ref={popRef}
          id={popId}
          popover="manual"
          className={`v2-toast is-${toast.tone}`}
          onMouseEnter={() => {
            pausedRef.current = true;
            clearDismissTimer();
          }}
          onMouseLeave={() => {
            pausedRef.current = false;
            startDismissTimer(3200);
          }}
          onFocusCapture={() => {
            pausedRef.current = true;
            clearDismissTimer();
          }}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              pausedRef.current = false;
              startDismissTimer(3200);
            }
          }}
        >
          <span className="v2-toast-icon" aria-hidden="true">
            <UiIcon
              name={toast.tone === "success" ? "check" : "info"}
              size={14}
            />
          </span>
          <p className="v2-toast-msg">{toast.message}</p>
          {toast.onUndo && toast.undoLabel && (
            <button
              type="button"
              className="v2-toast-action"
              onClick={toast.onUndo}
            >
              {toast.undoLabel}
            </button>
          )}
          <button
            type="button"
            className="v2-toast-close"
            popoverTarget={popId}
            popoverTargetAction="hide"
            onClick={onDismiss}
            aria-label={fr ? "Fermer la notification" : "Dismiss notification"}
          >
            <UiIcon name="close" size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   FICHE & PROLOGUE VIEW
   ========================================================================== */
function SheetModalDialogInner({
  titleId,
  onClose,
  children,
}: {
  titleId: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    function handleClose() {
      if (!dialog?.open) onCloseRef.current();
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
      if (pressedOutside && isOutside(e)) dialog?.close();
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
      className="v2-sheet-dialog"
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className="v2-star-dialog-grab" aria-hidden="true" />
      {children}
    </dialog>
  );
}

function SheetModalDialog({
  open,
  titleId,
  onClose,
  children,
}: {
  open: boolean;
  titleId: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <SheetModalDialogInner titleId={titleId} onClose={onClose}>
      {children}
    </SheetModalDialogInner>
  );
}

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
  const [val, setVal] = useState("");
  const [date, setDate] = useState(PROTOTYPE_TODAY);
  const [posture, setPosture] = useState<"lying" | "standing">("standing");
  const [err, setErr] = useState<string | null>(null);

  const [sproutOpen, setSproutOpen] = useState(false);
  const [sproutDate, setSproutDate] = useState(PROTOTYPE_TODAY);
  const [sproutErr, setSproutErr] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const editorTitleId = useId();
  const valueInputId = useId();
  const dateInputId = useId();
  const postureInputId = useId();
  const errId = useId();
  const sproutTitleId = useId();
  const sproutDateId = useId();
  const endTitleId = useId();
  const gradBaseId = useId().replace(/:/g, "");

  const isPrologue =
    derived.activeEntity.kind === "pregnancy" || derived.isPreSproutRewind;

  if (isPrologue && derived.effectivePregnancy) {
    const preg = derived.effectivePregnancy;
    const sizeSpec = getPrologueSizeForWeek(derived.pregnancyWeek);
    const nick = preg.babies[0]?.nickname ?? "Crevette";
    const weekPct = Math.min(
      100,
      Math.max(0, Math.round((derived.pregnancyWeek / 40) * 100)),
    );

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
        <div className="v2-prologue-head">
          <div className="v2-avatar-frame">
            <PrologueProduceSprite spriteId={sizeSpec.spriteId} size={64} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1 className="v2-h1">{nick}</h1>
            <p className="v2-sub v2-mono">
              {fr
                ? `Semaine ${derived.pregnancyWeek} / 40 · ${t(sizeSpec.name, locale)} (${t(sizeSpec.approxLength, locale)})`
                : `Week ${derived.pregnancyWeek} / 40 · ${t(sizeSpec.name, locale)} (${t(sizeSpec.approxLength, locale)})`}
            </p>
          </div>
        </div>

        <div className="v2-prologue-progress-wrap">
          <div className="v2-prologue-progress-meta">
            <span>{t(sizeSpec.caption, locale)}</span>
            <span className="v2-mono v2-nowrap">
              {fr ? "Terme" : "Due"} · {formatShortDate(preg.dueDate, locale)}
            </span>
          </div>
          <div className="v2-prologue-track" aria-hidden="true">
            <div
              className="v2-prologue-fill"
              style={{ width: `${weekPct}%` }}
            />
          </div>
        </div>

        {derived.isPreSproutRewind ? (
          <div className="v2-star-actions">
            <button
              type="button"
              className="v2-btn-secondary"
              onClick={() => actions.navigateScreen("saga")}
            >
              <UiIcon name="saga" size={16} />
              <span>
                {fr ? "Voir les souvenirs du Prologue" : "View Prologue memories"}
              </span>
            </button>
            <button
              type="button"
              className="v2-btn-primary"
              onClick={() => actions.setRewindDate(PROTOTYPE_TODAY)}
            >
              {fr ? "Revenir à aujourd'hui" : "Return to today"}
            </button>
          </div>
        ) : (
          !readOnly && (
            <div className="v2-prologue-controls">
              <div className="v2-stepper-row">
                <span>{fr ? "Nombre attendu :" : "Expected count:"}</span>
                <div className="v2-stepper-group">
                  <button
                    type="button"
                    className="v2-btn-secondary"
                    aria-label={
                      fr
                        ? "Diminuer le nombre attendu"
                        : "Decrease expected count"
                    }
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
                  <strong className="v2-mono v2-stepper-val">
                    {preg.expectedCount}
                  </strong>
                  <button
                    type="button"
                    className="v2-btn-secondary"
                    aria-label={
                      fr
                        ? "Augmenter le nombre attendu"
                        : "Increase expected count"
                    }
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
              </div>

              <div className="v2-star-actions">
                <button
                  type="button"
                  className="v2-btn-primary"
                  aria-expanded={sproutOpen}
                  onClick={() => setSproutOpen(true)}
                >
                  <UiIcon name="spark" size={16} />
                  <span>{fr ? "Enregistrer l'éclosion" : "Record Sprout"}</span>
                </button>
                <button
                  type="button"
                  className="v2-btn-danger"
                  aria-expanded={confirmEnd}
                  onClick={() => setConfirmEnd(true)}
                >
                  {fr ? "Clore la grossesse" : "End pregnancy"}
                </button>
              </div>
            </div>
          )
        )}

        {/* Native <dialog> for Record Sprout */}
        <SheetModalDialog
          open={sproutOpen}
          titleId={sproutTitleId}
          onClose={() => setSproutOpen(false)}
        >
          <form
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
              setSproutOpen(false);
            }}
          >
            <div className="v2-star-head">
              <h1 id={sproutTitleId} className="v2-h2">
                {fr ? "Enregistrer l'éclosion" : "Record Sprout"}
              </h1>
              <button
                type="button"
                className="v2-btn-ghost"
                onClick={() => setSproutOpen(false)}
                aria-label={fr ? "Fermer" : "Close"}
              >
                <UiIcon name="close" size={18} />
              </button>
            </div>
            <div className="v2-field" style={{ marginTop: 14 }}>
              <label htmlFor={sproutDateId}>
                {fr ? "Date de naissance" : "Birth date"}
              </label>
              <input
                id={sproutDateId}
                type="date"
                required
                autoFocus
                className="v2-input v2-mono"
                min={preg.conceptionStartDate}
                max={PROTOTYPE_TODAY}
                value={sproutDate}
                onChange={(e) => setSproutDate(e.target.value)}
              />
            </div>
            {sproutErr && (
              <p className="v2-error" role="alert">
                {sproutErr}
              </p>
            )}
            <div className="v2-star-actions">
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
        </SheetModalDialog>

        {/* Native <dialog> for Destructive End Pregnancy Confirmation (autofocus on Cancel!) */}
        <SheetModalDialog
          open={confirmEnd}
          titleId={endTitleId}
          onClose={() => setConfirmEnd(false)}
        >
          <div>
            <div className="v2-star-head">
              <h1 id={endTitleId} className="v2-h2">
                {fr
                  ? "Archiver cette grossesse en mémorial discret ?"
                  : "Archive this pregnancy quietly as a memorial?"}
              </h1>
              <button
                type="button"
                className="v2-btn-ghost"
                onClick={() => setConfirmEnd(false)}
                aria-label={fr ? "Fermer" : "Close"}
              >
                <UiIcon name="close" size={18} />
              </button>
            </div>
            <p className="v2-sub" style={{ marginTop: 8 }}>
              {fr
                ? "Les décomptes de semaines et notifications seront coupés ; vos souvenirs du Prologue restent préservés."
                : "Weekly countdowns and alerts stop immediately while Prologue memories remain safe."}
            </p>
            <div className="v2-star-actions">
              <button
                type="button"
                autoFocus
                className="v2-btn-secondary"
                onClick={() => setConfirmEnd(false)}
              >
                {fr ? "Annuler" : "Cancel"}
              </button>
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
            </div>
          </div>
        </SheetModalDialog>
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
  const activeItem = editingKind ? byKind.get(editingKind) ?? null : null;

  return (
    <div className="v2-two-col">
      {/* Left Column: Identity + RPG Gear Slots */}
      <section className="v2-surface">
        <div className="v2-sheet-identity">
          <div className="v2-avatar-frame">
            <CharacterPixelAvatar kind="child" size={52} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 className="v2-h1 v2-sheet-name">{childCtx.effectiveName}</h1>
            <p className="v2-sub">
              {childCtx.effectivePetName
                ? `« ${childCtx.effectivePetName} » · `
                : ""}
              <span className="v2-mono">
                {formatAgeLabel(childCtx.chronologicalMonths, locale)}
              </span>
            </p>
          </div>
        </div>

        {childCtx.earlyWeeks > 0 && (
          <p className="v2-corrected-banner">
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
            const label = t(spec.label, locale);
            const formatted = item?.latest
              ? formatMeasurementValue(item.latest, locale)
              : "—";
            return (
              <button
                key={kind}
                type="button"
                disabled={readOnly}
                aria-expanded={editingKind === kind}
                aria-label={
                  readOnly
                    ? `${label} : ${formatted}`
                    : fr
                      ? `Modifier ${label} (${formatted})`
                      : `Edit ${label} (${formatted})`
                }
                className={`v2-gear-slot ${editingKind === kind ? "is-open" : ""}`}
                onClick={() => openEditor(kind)}
              >
                <span className="v2-gear-slot-head">
                  <span className="v2-gear-slot-label">{label}</span>
                  {!readOnly && (
                    <span className="v2-gear-slot-cue" aria-hidden="true">
                      <UiIcon name="edit" size={13} />
                    </span>
                  )}
                </span>
                <strong className="v2-mono v2-gear-slot-val">
                  {swatch && (
                    <span
                      className="v2-hair-swatch"
                      style={{ background: swatch }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{formatted}</span>
                </strong>
              </button>
            );
          })}
        </div>
      </section>

      {/* Right Column: Personal Growth Curves + Accessible Semantic Data Tables */}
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
            const label = t(spec.label, locale);
            const item = byKind.get(kind);
            const numericHistory = (item?.history ?? []).filter(
              (r) => typeof r.numericValue === "number",
            );
            const pts = buildCurveSvgPoints(
              numericHistory.map((r) => ({
                date: r.date,
                value: r.numericValue!,
              })),
              460,
              76,
            );
            const firstRec = numericHistory[0];
            const lastRec = numericHistory[numericHistory.length - 1];
            const areaPoints =
              pts.coords.length >= 2
                ? `${pts.coords[0].x},76 ${pts.polyline} ${pts.coords[pts.coords.length - 1].x},76`
                : "";
            const gradId = `${gradBaseId}-${kind}`;

            return (
              <div key={kind} className="v2-curve-block">
                <div className="v2-curve-head">
                  <div style={{ minWidth: 0 }}>
                    <div className="v2-curve-title-row">
                      <h3 className="v2-curve-title">{label}</h3>
                      {item?.isStale && (
                        <span className="v2-kind-pill is-accent">
                          {fr ? "À actualiser" : "Needs refresh"}
                        </span>
                      )}
                    </div>
                    <div className="v2-mono v2-curve-latest">
                      {item?.latest
                        ? formatMeasurementValue(item.latest, locale)
                        : "—"}
                    </div>
                    {item?.deltaText && (
                      <span className="v2-curve-delta">{item.deltaText}</span>
                    )}
                  </div>

                  {!readOnly && (
                    <button
                      type="button"
                      className="v2-btn-primary"
                      aria-label={
                        fr ? `Ajouter une mesure : ${label}` : `Add ${label}`
                      }
                      onClick={() => openEditor(kind)}
                    >
                      <UiIcon name="plus" size={16} />
                      <span className="v2-curve-add-label">
                        {fr ? "Ajouter" : "Add"}
                      </span>
                    </button>
                  )}
                </div>

                {pts.coords.length >= 2 && (
                  <figure className="v2-curve-fig">
                    <svg
                      className="v2-curve-svg"
                      viewBox="0 0 460 76"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient
                          id={gradId}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="var(--v2-accent)"
                            stopOpacity="0.22"
                          />
                          <stop
                            offset="100%"
                            stopColor="var(--v2-accent)"
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>
                      <line
                        x1="8"
                        y1="72"
                        x2="452"
                        y2="72"
                        stroke="var(--v2-border)"
                        strokeWidth="1"
                      />
                      {areaPoints && (
                        <polygon points={areaPoints} fill={`url(#${gradId})`} />
                      )}
                      <polyline
                        fill="none"
                        stroke="var(--v2-accent)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={pts.polyline}
                      />
                      {pts.coords.map((pt, i) => (
                        <circle
                          key={`${pt.date}-${pt.x}`}
                          cx={pt.x}
                          cy={pt.y}
                          r={i === pts.coords.length - 1 ? 4.5 : 3.5}
                          fill={
                            i === pts.coords.length - 1
                              ? "var(--v2-accent)"
                              : "var(--v2-surface)"
                          }
                          stroke="var(--v2-accent)"
                          strokeWidth="2"
                        />
                      ))}
                    </svg>
                    {firstRec && lastRec && (
                      <figcaption className="v2-curve-range v2-mono">
                        <span>
                          {formatShortDate(firstRec.date, locale)} ·{" "}
                          {formatMeasurementValue(firstRec, locale)}
                        </span>
                        <span>
                          {formatShortDate(lastRec.date, locale)} ·{" "}
                          {formatMeasurementValue(lastRec, locale)}
                        </span>
                      </figcaption>
                    )}
                  </figure>
                )}

                {item && item.history.length > 0 && (
                  <details className="v2-history-details">
                    <summary className="v2-history-summary">
                      <span className="sa-chevron" aria-hidden="true">
                        <UiIcon name="chevron-right" size={14} />
                      </span>
                      <span>
                        {fr
                          ? `Historique — ${label} (${item.history.length})`
                          : `${label} history (${item.history.length})`}
                      </span>
                    </summary>
                    <div className="v2-history-body">
                      <table className="v2-data-table">
                        <caption className="v2-visually-hidden">
                          {fr
                            ? `Historique des mesures : ${label}`
                            : `${label} measurement history`}
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Date</th>
                            <th scope="col">{fr ? "Mesure" : "Value"}</th>
                            {!readOnly && (
                              <th scope="col" className="v2-col-action">
                                <span className="v2-visually-hidden">
                                  {fr ? "Actions" : "Actions"}
                                </span>
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {item.history
                            .slice()
                            .reverse()
                            .map((rec) => {
                              const recVal = formatMeasurementValue(rec, locale);
                              const recDate = formatShortDate(rec.date, locale);
                              return (
                                <tr key={rec.id}>
                                  <td className="v2-mono">{recDate}</td>
                                  <td className="v2-mono">
                                    <strong>{recVal}</strong>
                                  </td>
                                  {!readOnly && (
                                    <td className="v2-col-action">
                                      <button
                                        type="button"
                                        className="v2-btn-ghost"
                                        onClick={() =>
                                          actions.softDeleteMeasurement(rec.id)
                                        }
                                        aria-label={
                                          fr
                                            ? `Supprimer ${label} (${recVal}, ${recDate})`
                                            : `Delete ${label} (${recVal}, ${recDate})`
                                        }
                                      >
                                        <UiIcon name="trash" size={15} />
                                      </button>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  </details>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Native <dialog> Editor for BOTH Gear Slots & Growth Measurements (Bottom sheet on mobile!) */}
      <SheetModalDialog
        open={Boolean(editingKind && activeSpec)}
        titleId={editorTitleId}
        onClose={() => setEditingKind(null)}
      >
        {editingKind && activeSpec && (
          <form
            noValidate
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
                    activeSpec.shape === "number" ||
                    activeSpec.shape === "count"
                      ? res.numericValue
                      : undefined,
                  stepValue:
                    activeSpec.shape === "step" ||
                    activeSpec.shape === "choice"
                      ? val
                      : undefined,
                  posture:
                    editingKind === "length_height" ? posture : undefined,
                },
              ]);
              setEditingKind(null);
            }}
          >
            <div className="v2-star-head">
              <h1 id={editorTitleId} className="v2-h2">
                {t(activeSpec.label, locale)}
              </h1>
              <button
                type="button"
                className="v2-btn-ghost"
                onClick={() => setEditingKind(null)}
                aria-label={fr ? "Fermer" : "Close"}
              >
                <UiIcon name="close" size={18} />
              </button>
            </div>

            {editingKind === "hair_colour" ? (
              <div className="v2-field" style={{ marginTop: 14 }}>
                <span>{fr ? "Couleur" : "Colour"}</span>
                <div
                  className="v2-swatch-grid"
                  role="group"
                  aria-label={t(activeSpec.label, locale)}
                >
                  {HAIR_COLOUR_CHOICES.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      aria-pressed={val === c.value}
                      className={`v2-chip ${val === c.value ? "is-active" : ""}`}
                      onClick={() => setVal(c.value)}
                    >
                      <span
                        className="v2-hair-swatch"
                        style={{ background: c.swatch }}
                        aria-hidden="true"
                      />
                      <span>{t(c.label, locale)}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="v2-form-grid">
                <div className="v2-field">
                  <label htmlFor={valueInputId}>
                    {activeSpec.unit
                      ? `${fr ? "Valeur" : "Value"} (${activeSpec.unit})`
                      : fr
                        ? "Valeur"
                        : "Value"}
                  </label>
                  {activeSpec.shape === "step" ||
                  activeSpec.shape === "choice" ? (
                    <select
                      id={valueInputId}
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
                      id={valueInputId}
                      type="text"
                      required
                      autoFocus
                      className="v2-input v2-mono"
                      inputMode={
                        activeSpec.shape === "count" ? "numeric" : "decimal"
                      }
                      aria-invalid={err ? "true" : "false"}
                      aria-describedby={err ? errId : undefined}
                      value={val}
                      onChange={(e) => setVal(e.target.value)}
                    />
                  )}
                </div>

                {editingKind === "length_height" && (
                  <div className="v2-field">
                    <label htmlFor={postureInputId}>
                      {fr ? "Position" : "Posture"}
                    </label>
                    <select
                      id={postureInputId}
                      className="v2-select"
                      value={posture}
                      onChange={(e) =>
                        setPosture(
                          e.target.value === "lying" ? "lying" : "standing",
                        )
                      }
                    >
                      <option value="standing">
                        {fr ? "Debout" : "Standing"}
                      </option>
                      <option value="lying">{fr ? "Couché" : "Lying"}</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            <div className="v2-field" style={{ marginTop: 12 }}>
              <label htmlFor={dateInputId}>Date</label>
              <input
                id={dateInputId}
                type="date"
                required
                className="v2-input v2-mono"
                min={childCtx.child.birthDate}
                max={PROTOTYPE_TODAY}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            {err && (
              <p id={errId} className="v2-error" role="alert">
                {err}
              </p>
            )}

            <div className="v2-star-actions">
              <button type="submit" className="v2-btn-primary">
                <UiIcon name="check" size={16} />
                <span>{fr ? "Enregistrer" : "Save"}</span>
              </button>
              <button
                type="button"
                className="v2-btn-secondary"
                onClick={() => setEditingKind(null)}
              >
                {fr ? "Annuler" : "Cancel"}
              </button>
            </div>

            {/* Recent history + soft-delete for gear traits too */}
            {gearKinds.includes(editingKind) &&
              activeItem &&
              activeItem.history.length > 0 && (
                <div className="v2-sheet-mini-hist">
                  <div className="sf-pop-heading" style={{ paddingLeft: 0 }}>
                    {fr ? "Historique récent" : "Recent history"}
                  </div>
                  {activeItem.history
                    .slice()
                    .reverse()
                    .slice(0, 4)
                    .map((rec) => {
                      const recVal = formatMeasurementValue(rec, locale);
                      const recDate = formatShortDate(rec.date, locale);
                      return (
                        <div key={rec.id} className="v2-row-sep">
                          <span
                            className="v2-mono"
                            style={{ fontSize: "0.84rem" }}
                          >
                            {recDate} · <strong>{recVal}</strong>
                          </span>
                          <button
                            type="button"
                            className="v2-btn-ghost"
                            onClick={() =>
                              actions.softDeleteMeasurement(rec.id)
                            }
                            aria-label={
                              fr
                                ? `Supprimer ${t(activeSpec.label, locale)} (${recVal}, ${recDate})`
                                : `Delete ${t(activeSpec.label, locale)} (${recVal}, ${recDate})`
                            }
                          >
                            <UiIcon name="trash" size={15} />
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}
          </form>
        )}
      </SheetModalDialog>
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
  const [mobilePane, setMobilePane] = useState<"care" | "badges">("care");
  const [careFilter, setCareFilter] = useState<ActionKind | "all">("all");

  // Inline quick-choice panel (closed by default; 1 tap opens, double-tap logs immediately)
  const [inlineKind, setInlineKind] = useState<ActionKind | null>(null);
  const [justLoggedKind, setJustLoggedKind] = useState<ActionKind | null>(null);
  const lastTapRef = useRef<{ kind: ActionKind; time: number } | null>(null);
  const singleTapTimerRef = useRef<number | null>(null);
  const justLoggedTimerRef = useRef<number | null>(null);

  // Edit dialog state (opened via pencil icon on any journal entry)
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [detailKind, setDetailKind] = useState<ActionKind>("diaper");

  const [diaperSubtype, setDiaperSubtype] = useState<"wet" | "dirty" | "both">(
    "wet",
  );
  const [feedSubtype, setFeedSubtype] = useState<
    "bottle" | "breast" | "solids"
  >("bottle");
  const [amountMl, setAmountMl] = useState("180");
  const [medicineName, setMedicineName] = useState("");
  const [actionDate, setActionDate] = useState(PROTOTYPE_TODAY);
  const [actionHour, setActionHour] = useState(() =>
    String(new Date().getHours()).padStart(2, "0"),
  );
  const [note, setNote] = useState("");

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
      }
      if (justLoggedTimerRef.current !== null) {
        window.clearTimeout(justLoggedTimerRef.current);
      }
    };
  }, []);

  const detailTitleId = useId();
  const amountId = useId();
  const medNameId = useId();
  const dateId = useId();
  const hourId = useId();
  const noteId = useId();
  const inlineAmountId = useId();
  const inlineMedId = useId();
  const inlineDateId = useId();
  const inlineHourId = useId();
  const inlineNoteId = useId();

  const isPrologue =
    derived.activeEntity.kind === "pregnancy" || derived.isPreSproutRewind;
  const shelf = deriveBadgeShelfForMember(
    store,
    store.badgeShelfTargetMembershipId,
    locale,
  );

  const visibleTracks = shelf.tracks.filter(
    (tr) => shelf.isOwnShelf || tr.highestTier !== null,
  );
  const earnedStandalones = shelf.standalones.filter((s) => s.earned);
  const hiddenStandalonesCount = shelf.standalones.filter(
    (s) => !s.earned && s.spec.hiddenUntilEarned,
  ).length;
  const visibleUnearnedStandalones = shelf.isOwnShelf
    ? shelf.standalones.filter((s) => !s.earned && !s.spec.hiddenUntilEarned)
    : [];
  const totalEarnedCount =
    shelf.tracks.filter((tr) => tr.highestTier !== null).length +
    earnedStandalones.length;

  const filteredCareEntries = useMemo(
    () =>
      careFilter === "all"
        ? derived.careLogEntries
        : derived.careLogEntries.filter((a) => a.kind === careFilter),
    [derived.careLogEntries, careFilter],
  );

  function resetDraftForKind(kind: ActionKind) {
    setDetailKind(kind);
    setActionDate(PROTOTYPE_TODAY);
    setActionHour(String(new Date().getHours()).padStart(2, "0"));
    setNote("");
    if (kind === "diaper") setDiaperSubtype("wet");
    if (kind === "feed") {
      setFeedSubtype("bottle");
      setAmountMl("180");
    }
    if (kind === "medicine") setMedicineName("");
  }

  function openEditAction(actionId: string) {
    const existing = store.careActions.find((a) => a.id === actionId);
    if (!existing) return;
    setEditingActionId(existing.id);
    setDetailKind(existing.kind);
    setActionDate(existing.localDate);
    setActionHour(String(existing.localHour).padStart(2, "0"));
    setDiaperSubtype(existing.diaperSubtype ?? "wet");
    setFeedSubtype(existing.feedSubtype ?? "bottle");
    setAmountMl(existing.amountMl ? String(existing.amountMl) : "180");
    setMedicineName(existing.medicineName ?? "");
    setNote(existing.note ?? "");
    setDialogOpen(true);
  }

  function triggerLoggedFlash(kind: ActionKind) {
    setJustLoggedKind(kind);
    if (justLoggedTimerRef.current !== null) {
      window.clearTimeout(justLoggedTimerRef.current);
    }
    justLoggedTimerRef.current = window.setTimeout(() => {
      setJustLoggedKind(null);
    }, 900);
  }

  function handlePadTap(kind: ActionKind) {
    const now = Date.now();
    const prev = lastTapRef.current;
    if (singleTapTimerRef.current !== null) {
      window.clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
    }
    if (prev && prev.kind === kind && now - prev.time < 320) {
      lastTapRef.current = null;
      actions.logQuickCare(kind);
      setInlineKind(null);
      triggerLoggedFlash(kind);
      return;
    }
    lastTapRef.current = { kind, time: now };
    singleTapTimerRef.current = window.setTimeout(() => {
      singleTapTimerRef.current = null;
      lastTapRef.current = null;
      setInlineKind((curr) => {
        if (curr === kind) return null;
        resetDraftForKind(kind);
        return kind;
      });
    }, 230);
  }

  function submitCarePayload(kind: ActionKind, isEdit: boolean) {
    const parsedHour = Math.min(
      23,
      Math.max(0, Number.parseInt(actionHour, 10) || 0),
    );
    const payload = {
      kind,
      localDate: actionDate,
      localHour: parsedHour,
      diaperSubtype: kind === "diaper" ? diaperSubtype : undefined,
      feedSubtype: kind === "feed" ? feedSubtype : undefined,
      amountMl:
        kind === "feed" && feedSubtype === "bottle"
          ? Number(amountMl) || 180
          : undefined,
      medicineName:
        kind === "medicine" && medicineName.trim()
          ? medicineName.trim()
          : undefined,
      note: note.trim() || undefined,
    };
    if (isEdit && editingActionId) {
      actions.updateCareAction(editingActionId, payload);
    } else {
      actions.logCareAction(payload);
      setInlineKind(null);
      triggerLoggedFlash(kind);
    }
  }

  const activeSpec =
    ACTION_SPECS.find((s) => s.kind === detailKind) ?? ACTION_SPECS[0];
  const inlineSpec = inlineKind
    ? ACTION_SPECS.find((s) => s.kind === inlineKind) ?? null
    : null;

  return (
    <div>
      {/* Mobile-only 2-pane switcher so Badges are 1 tap away without scrolling past the log */}
      {canViewActions && canViewBadges && (
        <div
          className="v2-care-mobile-tabs"
          role="group"
          aria-label={fr ? "Section Soins ou Badges" : "Care or Badges view"}
        >
          <button
            type="button"
            aria-pressed={mobilePane === "care"}
            className={`v2-seg-btn ${mobilePane === "care" ? "is-active" : ""}`}
            onClick={() => setMobilePane("care")}
          >
            <UiIcon name="care" size={15} />
            <span>{fr ? "Soins" : "Care"}</span>
          </button>
          <button
            type="button"
            aria-pressed={mobilePane === "badges"}
            className={`v2-seg-btn ${mobilePane === "badges" ? "is-active" : ""}`}
            onClick={() => setMobilePane("badges")}
          >
            <UiIcon name="spark" size={15} />
            <span>
              {fr ? "Badges" : "Badges"} ({totalEarnedCount})
            </span>
          </button>
        </div>
      )}

      <div className="v2-two-col">
        {canViewActions && (
          <section
            className={`v2-surface v2-care-pane ${mobilePane === "care" || !canViewBadges ? "is-mobile-active" : ""}`}
          >
            <h1 className="v2-h1 v2-sheet-name">
              {fr ? "Soins" : "Care log"}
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
                  <p className="v2-care-rewind-note" role="status">
                    {fr
                      ? "Rewind actif : tout soin rapide enregistré maintenant est daté à aujourd'hui."
                      : "Rewind active: new quick care logs are always stamped for today."}
                  </p>
                )}

                {!readOnly && (
                  <>
                    <div className="v2-care-grid">
                      {ACTION_SPECS.map((spec) => {
                        const selected = inlineKind === spec.kind;
                        const logged = justLoggedKind === spec.kind;
                        return (
                          <button
                            key={spec.kind}
                            type="button"
                            aria-expanded={selected}
                            className={`v2-care-pad ${selected ? "is-selected" : ""} ${logged ? "is-just-logged" : ""}`}
                            onClick={() => handlePadTap(spec.kind)}
                          >
                            {logged ? (
                              <>
                                <UiIcon name="check" size={26} />
                                <span>{fr ? "Noté" : "Logged"}</span>
                              </>
                            ) : (
                              <>
                                <ActionPixelIcon kind={spec.kind} size={28} />
                                <span>{t(spec.label, locale)}</span>
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {!inlineKind && (
                      <p className="v2-care-gesture-hint">
                        {fr
                          ? "1 tap pour préciser · double-tap pour noter directement"
                          : "Tap for options · double-tap to log right away"}
                      </p>
                    )}

                    {inlineKind && inlineSpec && (
                      <form
                        className="v2-care-inline-panel"
                        onSubmit={(e) => {
                          e.preventDefault();
                          submitCarePayload(inlineKind, false);
                          setNote("");
                          setMedicineName("");
                        }}
                      >
                        <div className="v2-care-inline-head">
                          <span className="v2-care-inline-title">
                            <ActionPixelIcon kind={inlineKind} size={20} />
                            <strong>{t(inlineSpec.label, locale)}</strong>
                            <span className="v2-care-now-pill">
                              {fr ? "Maintenant" : "Now"}
                            </span>
                          </span>
                          <button
                            type="button"
                            className="v2-btn-ghost"
                            onClick={() => setInlineKind(null)}
                            aria-label={fr ? "Fermer le panneau" : "Close panel"}
                          >
                            <UiIcon name="close" size={16} />
                          </button>
                        </div>

                        {inlineKind === "diaper" && (
                          <div
                            className="v2-swatch-grid"
                            role="group"
                            aria-label={fr ? "Type de couche" : "Diaper type"}
                          >
                            {(
                              [
                                { key: "wet", label: fr ? "Mouillée" : "Wet" },
                                { key: "dirty", label: fr ? "Selle" : "Dirty" },
                                { key: "both", label: fr ? "Mixte" : "Both" },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.key}
                                type="button"
                                aria-pressed={diaperSubtype === opt.key}
                                className={`v2-chip ${diaperSubtype === opt.key ? "is-active" : ""}`}
                                onClick={() => setDiaperSubtype(opt.key)}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        )}

                        {inlineKind === "feed" && (
                          <div className="v2-care-inline-stack">
                            <div
                              className="v2-swatch-grid"
                              role="group"
                              aria-label={fr ? "Type de repas" : "Feed type"}
                            >
                              {(
                                [
                                  {
                                    key: "bottle",
                                    label: fr ? "Biberon" : "Bottle",
                                  },
                                  {
                                    key: "breast",
                                    label: fr ? "Allaitement" : "Breast",
                                  },
                                  {
                                    key: "solids",
                                    label: fr ? "Solides" : "Solids",
                                  },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.key}
                                  type="button"
                                  aria-pressed={feedSubtype === opt.key}
                                  className={`v2-chip ${feedSubtype === opt.key ? "is-active" : ""}`}
                                  onClick={() => setFeedSubtype(opt.key)}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                            {feedSubtype === "bottle" && (
                              <div className="v2-care-ml-row">
                                {(["120", "150", "180", "210"] as const).map(
                                  (ml) => (
                                    <button
                                      key={ml}
                                      type="button"
                                      aria-pressed={amountMl === ml}
                                      className={`v2-chip v2-mono ${amountMl === ml ? "is-active" : ""}`}
                                      onClick={() => setAmountMl(ml)}
                                    >
                                      {ml} ml
                                    </button>
                                  ),
                                )}
                                <input
                                  id={inlineAmountId}
                                  type="text"
                                  inputMode="numeric"
                                  aria-label={
                                    fr ? "Volume personnalisé (ml)" : "Custom ml"
                                  }
                                  className="v2-input v2-mono v2-care-ml-input"
                                  value={amountMl}
                                  onChange={(e) => setAmountMl(e.target.value)}
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {inlineKind === "medicine" && (
                          <div className="v2-care-inline-stack">
                            <div
                              className="v2-swatch-grid"
                              role="group"
                              aria-label={
                                fr ? "Soins fréquents" : "Common remedies"
                              }
                            >
                              {[
                                "Vitamine D3",
                                "Sérum phy",
                                "Doliprane",
                              ].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  aria-pressed={medicineName === preset}
                                  className={`v2-chip ${medicineName === preset ? "is-active" : ""}`}
                                  onClick={() => setMedicineName(preset)}
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                            <input
                              id={inlineMedId}
                              type="text"
                              className="v2-input"
                              aria-label={
                                fr ? "Nom du soin" : "Medicine or remedy name"
                              }
                              value={medicineName}
                              onChange={(e) => setMedicineName(e.target.value)}
                              placeholder={
                                fr
                                  ? "Autre soin ou dose…"
                                  : "Other remedy or dose…"
                              }
                            />
                          </div>
                        )}

                        <details className="v2-care-more-details">
                          <summary>
                            {fr
                              ? "Autre heure ou note…"
                              : "Different time or note…"}
                          </summary>
                          <div className="v2-form-grid" style={{ marginTop: 10 }}>
                            <div className="v2-field">
                              <label htmlFor={inlineDateId}>Date</label>
                              <input
                                id={inlineDateId}
                                type="date"
                                className="v2-input v2-mono"
                                max={PROTOTYPE_TODAY}
                                value={actionDate}
                                onChange={(e) => setActionDate(e.target.value)}
                              />
                            </div>
                            <div className="v2-field">
                              <label htmlFor={inlineHourId}>
                                {fr ? "Heure" : "Hour"}
                              </label>
                              <select
                                id={inlineHourId}
                                className="v2-select v2-mono"
                                value={actionHour}
                                onChange={(e) => setActionHour(e.target.value)}
                              >
                                {Array.from({ length: 24 }, (_, h) => {
                                  const hh = String(h).padStart(2, "0");
                                  return (
                                    <option key={hh} value={hh}>
                                      {hh}h00
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          </div>
                          <div className="v2-field" style={{ marginTop: 10 }}>
                            <label htmlFor={inlineNoteId}>
                              {fr ? "Note (optionnel)" : "Note (optional)"}
                            </label>
                            <input
                              id={inlineNoteId}
                              type="text"
                              className="v2-input"
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                              placeholder={
                                fr
                                  ? "Ex. Biberon bu d'une traite"
                                  : "e.g. Finished calmly"
                              }
                            />
                          </div>
                        </details>

                        <button
                          type="submit"
                          className="v2-btn-primary v2-care-inline-submit"
                        >
                          <UiIcon name="check" size={16} />
                          <span>
                            {fr
                              ? `Enregistrer · ${t(inlineSpec.label, locale)}`
                              : `Save · ${t(inlineSpec.label, locale)}`}
                          </span>
                        </button>
                      </form>
                    )}
                  </>
                )}

                <div className="v2-care-log-head">
                  <h2 className="v2-h2">
                    {fr ? "Journal récent" : "Recent entries"}
                  </h2>
                  <span className="v2-mono v2-care-count">
                    {filteredCareEntries.length}
                  </span>
                </div>

                {/* Compact Kind Filter Bar */}
                <div
                  className="v2-filter-bar v2-scroll-fade v2-care-filter-bar"
                  role="group"
                  aria-label={fr ? "Filtrer les soins" : "Filter care entries"}
                >
                  <button
                    type="button"
                    aria-pressed={careFilter === "all"}
                    className={`v2-chip ${careFilter === "all" ? "is-active" : ""}`}
                    onClick={() => setCareFilter("all")}
                  >
                    {fr ? "Tout" : "All"}
                  </button>
                  {ACTION_SPECS.map((spec) => (
                    <button
                      key={spec.kind}
                      type="button"
                      aria-pressed={careFilter === spec.kind}
                      className={`v2-chip ${careFilter === spec.kind ? "is-active" : ""}`}
                      onClick={() => setCareFilter(spec.kind)}
                    >
                      {t(spec.label, locale)}
                    </button>
                  ))}
                </div>

                <div className="v2-care-feed">
                  {filteredCareEntries.length === 0 ? (
                    <div className="v2-empty-inline">
                      <p className="v2-sub" style={{ marginBottom: 10 }}>
                        {fr
                          ? "Aucun soin enregistré dans cette catégorie pour cette date."
                          : "No care entries in this category at this date."}
                      </p>
                      {careFilter !== "all" && (
                        <button
                          type="button"
                          className="v2-btn-secondary"
                          onClick={() => setCareFilter("all")}
                        >
                          {fr
                            ? "Afficher tous les soins"
                            : "Show all care entries"}
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredCareEntries.map((act) => {
                      const summary = formatActionSummary(act, locale);
                      const dateStr = formatShortDate(act.localDate, locale);
                      const hourStr = `${String(act.localHour).padStart(2, "0")}h`;
                      return (
                        <div key={act.id} className="v2-row-sep">
                          <div className="v2-care-entry-main">
                            <ActionPixelIcon kind={act.kind} size={22} />
                            <div style={{ minWidth: 0 }}>
                              <strong>{summary}</strong>
                              <div className="v2-care-entry-meta">
                                <span className="v2-mono">
                                  {dateStr} · {hourStr}
                                </span>{" "}
                                ·{" "}
                                {getMemberDisplay(store, act.authorMembershipId)}
                                {act.note ? ` — ${act.note}` : ""}
                              </div>
                            </div>
                          </div>
                          {!readOnly && (
                            <div className="v2-care-entry-actions">
                              <button
                                type="button"
                                className="v2-btn-ghost"
                                onClick={() => openEditAction(act.id)}
                                aria-label={
                                  fr
                                    ? `Modifier ${summary} (${dateStr}, ${hourStr})`
                                    : `Edit ${summary} (${dateStr}, ${hourStr})`
                                }
                              >
                                <UiIcon name="edit" size={15} />
                              </button>
                              <button
                                type="button"
                                className="v2-btn-ghost"
                                onClick={() =>
                                  actions.softDeleteCareAction(act.id)
                                }
                                aria-label={
                                  fr
                                    ? `Supprimer ${summary} (${dateStr}, ${hourStr})`
                                    : `Delete ${summary} (${dateStr}, ${hourStr})`
                                }
                              >
                                <UiIcon name="trash" size={15} />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* Caregiver Badge Shelf */}
        {canViewBadges && (
          <section
            className={`v2-surface v2-care-pane ${mobilePane === "badges" || !canViewActions ? "is-mobile-active" : ""}`}
          >
            <div className="v2-badge-head">
              <h2 className="v2-h2">
                {fr ? "Badges des proches" : "Caregiver Badges"}
              </h2>
              <div
                className="v2-badge-member-switch"
                role="group"
                aria-label={
                  fr ? "Choisir le proche à afficher" : "Choose caregiver shelf"
                }
              >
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
                  ? "Votre progression personnelle sur toute la famille — les autres ne voient que vos badges obtenus."
                  : "Your personal Family-wide progress — others see earned Badges only, never counts or rankings."
                : fr
                  ? "Badges obtenus uniquement, sans compteurs ni classement."
                  : "Earned Badges only — no counts, progress, or rankings."}
            </p>

            <div>
              {visibleTracks.length === 0 ? (
                <p className="v2-sub">
                  {fr
                    ? "Aucun badge obtenu pour le moment."
                    : "No Badges earned yet."}
                </p>
              ) : (
                visibleTracks.map((tr) => (
                  <div key={tr.key} className="v2-row-sep v2-badge-row">
                    <BadgePixelMedallion
                      tier={tr.highestTier ?? "none"}
                      size={32}
                    />
                    <div className="v2-badge-info">
                      <div className="v2-badge-title-line">
                        <strong>{tr.title}</strong>
                        <span className="v2-mono v2-badge-tier-tag">
                          {tr.highestTier
                            ? t(BADGE_TIER_LABELS[tr.highestTier], locale)
                            : fr
                              ? "En chemin"
                              : "Starting"}
                        </span>
                      </div>
                      {shelf.isOwnShelf && tr.nextThreshold && (
                        <div className="v2-badge-progress-row">
                          <div
                            className="v2-badge-progress-track"
                            aria-hidden="true"
                          >
                            <div
                              className="v2-badge-progress-fill"
                              style={{ width: `${tr.progressPct}%` }}
                            />
                          </div>
                          <span className="v2-mono v2-badge-progress-num">
                            {tr.count} / {tr.nextThreshold}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Standalone & Mystery Badges */}
            {(earnedStandalones.length > 0 ||
              visibleUnearnedStandalones.length > 0 ||
              (shelf.isOwnShelf && hiddenStandalonesCount > 0)) && (
              <div className="v2-standalone-section">
                <h3 className="v2-standalone-heading">
                  {fr ? "Badges spéciaux" : "Special Badges"}
                </h3>

                <div className="v2-standalone-list">
                  {earnedStandalones.map((st) => (
                    <div key={st.spec.key} className="v2-standalone-item">
                      <BadgePixelMedallion tier="standalone" size={28} />
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ fontSize: "0.88rem" }}>
                          {t(st.spec.title, locale)}
                        </strong>
                        <div className="v2-care-entry-meta">
                          {t(st.spec.flavor, locale)}
                          {st.earnedAt
                            ? ` · ${formatShortDate(st.earnedAt, locale)}`
                            : ""}
                        </div>
                      </div>
                    </div>
                  ))}

                  {visibleUnearnedStandalones.map((st) => (
                    <div
                      key={st.spec.key}
                      className="v2-standalone-item is-upcoming"
                    >
                      <BadgePixelMedallion tier="none" size={28} />
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ fontSize: "0.88rem" }}>
                          {t(st.spec.title, locale)}
                        </strong>
                        <div className="v2-care-entry-meta">
                          {t(st.spec.flavor, locale)}
                        </div>
                      </div>
                    </div>
                  ))}

                  {shelf.isOwnShelf && hiddenStandalonesCount > 0 && (
                    <div className="v2-standalone-mystery">
                      <BadgePixelMedallion tier="none" mystery size={24} />
                      <span>
                        {fr
                          ? `${hiddenStandalonesCount} badges surprises restent cachés jusqu'à leur découverte.`
                          : `${hiddenStandalonesCount} hidden surprise Badges waiting to be discovered.`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Native <dialog> for Editing an existing Care Entry (Bottom sheet on mobile!) */}
      <SheetModalDialog
        open={Boolean(!readOnly && dialogOpen)}
        titleId={detailTitleId}
        onClose={() => setDialogOpen(false)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitCarePayload(detailKind, true);
            setDialogOpen(false);
          }}
        >
          <div className="v2-star-head">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <ActionPixelIcon kind={detailKind} size={24} />
              <h2 id={detailTitleId} className="v2-h2">
                {fr
                  ? `Modifier · ${t(activeSpec.label, locale)}`
                  : `Edit · ${t(activeSpec.label, locale)}`}
              </h2>
            </div>
            <button
              type="button"
              className="v2-btn-ghost"
              onClick={() => setDialogOpen(false)}
              aria-label={fr ? "Fermer" : "Close"}
            >
              <UiIcon name="close" size={18} />
            </button>
          </div>

          {detailKind === "diaper" && (
            <div className="v2-field" style={{ marginTop: 14 }}>
              <span>{fr ? "Type" : "Type"}</span>
              <div
                className="v2-swatch-grid"
                role="group"
                aria-label={fr ? "Type de couche" : "Diaper type"}
              >
                {(
                  [
                    { key: "wet", label: fr ? "Mouillée" : "Wet" },
                    { key: "dirty", label: fr ? "Selle" : "Dirty" },
                    { key: "both", label: fr ? "Mixte" : "Both" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={diaperSubtype === opt.key}
                    className={`v2-chip ${diaperSubtype === opt.key ? "is-active" : ""}`}
                    onClick={() => setDiaperSubtype(opt.key)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {detailKind === "feed" && (
            <>
              <div className="v2-field" style={{ marginTop: 14 }}>
                <span>{fr ? "Type de repas" : "Feed type"}</span>
                <div
                  className="v2-swatch-grid"
                  role="group"
                  aria-label={fr ? "Type de repas" : "Feed type"}
                >
                  {(
                    [
                      { key: "bottle", label: fr ? "Biberon" : "Bottle" },
                      { key: "breast", label: fr ? "Allaitement" : "Breast" },
                      { key: "solids", label: fr ? "Solides" : "Solids" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={feedSubtype === opt.key}
                      className={`v2-chip ${feedSubtype === opt.key ? "is-active" : ""}`}
                      onClick={() => setFeedSubtype(opt.key)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              {feedSubtype === "bottle" && (
                <div className="v2-field" style={{ marginTop: 12 }}>
                  <label htmlFor={amountId}>
                    {fr ? "Volume (ml)" : "Amount (ml)"}
                  </label>
                  <div className="v2-care-ml-row">
                    {(["120", "150", "180", "210"] as const).map((ml) => (
                      <button
                        key={ml}
                        type="button"
                        aria-pressed={amountMl === ml}
                        className={`v2-chip v2-mono ${amountMl === ml ? "is-active" : ""}`}
                        onClick={() => setAmountMl(ml)}
                      >
                        {ml}
                      </button>
                    ))}
                    <input
                      id={amountId}
                      type="text"
                      className="v2-input v2-mono v2-care-ml-input"
                      inputMode="numeric"
                      value={amountMl}
                      onChange={(e) => setAmountMl(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {detailKind === "medicine" && (
            <div className="v2-field" style={{ marginTop: 14 }}>
              <label htmlFor={medNameId}>
                {fr ? "Nom du soin / médicament" : "Medicine / remedy name"}
              </label>
              <input
                id={medNameId}
                type="text"
                className="v2-input"
                value={medicineName}
                onChange={(e) => setMedicineName(e.target.value)}
                placeholder={fr ? "Ex. Vitamine D3" : "e.g. Vitamin D3"}
              />
            </div>
          )}

          <div className="v2-form-grid">
            <div className="v2-field">
              <label htmlFor={dateId}>Date</label>
              <input
                id={dateId}
                type="date"
                required
                className="v2-input v2-mono"
                max={PROTOTYPE_TODAY}
                value={actionDate}
                onChange={(e) => setActionDate(e.target.value)}
              />
            </div>
            <div className="v2-field">
              <label htmlFor={hourId}>{fr ? "Heure" : "Hour"}</label>
              <select
                id={hourId}
                className="v2-select v2-mono"
                value={actionHour}
                onChange={(e) => setActionHour(e.target.value)}
              >
                {Array.from({ length: 24 }, (_, h) => {
                  const hh = String(h).padStart(2, "0");
                  return (
                    <option key={hh} value={hh}>
                      {hh}h00
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="v2-field" style={{ marginTop: 12 }}>
            <label htmlFor={noteId}>
              {fr ? "Note (optionnel)" : "Note (optional)"}
            </label>
            <input
              id={noteId}
              type="text"
              className="v2-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                fr ? "Ex. Biberon bu d'une traite" : "e.g. Finished calmly"
              }
            />
          </div>

          <div className="v2-star-actions">
            <button type="submit" className="v2-btn-primary">
              <UiIcon name="check" size={16} />
              <span>{fr ? "Enregistrer" : "Save"}</span>
            </button>
            <button
              type="button"
              className="v2-btn-secondary"
              onClick={() => setDialogOpen(false)}
            >
              {fr ? "Annuler" : "Cancel"}
            </button>
          </div>
        </form>
      </SheetModalDialog>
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
  const monthInputId = useId();
  const staleInputId = useId();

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
          gap: 10,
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
        <span
          className="v2-mono"
          style={{ fontSize: "0.84rem", color: "var(--v2-muted)" }}
        >
          {fr
            ? `${derived.catchUpMilestones.length} cartes restantes`
            : `${derived.catchUpMilestones.length} cards left`}
        </span>
      </div>

      {card ? (
        <article
          className="v2-surface"
          style={{ padding: 24, borderColor: "var(--v2-accent)" }}
        >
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
            <div className="v2-star-actions" style={{ marginTop: 22 }}>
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
            <div className="v2-sheet-mini-hist">
              <div className="v2-field">
                <label htmlFor={monthInputId}>
                  {fr ? "Vers quel mois ?" : "Around which month?"}
                </label>
                <input
                  id={monthInputId}
                  type="month"
                  className="v2-input v2-mono"
                  value={monthVal}
                  onChange={(e) => setMonthVal(e.target.value)}
                />
              </div>
              <div className="v2-star-actions">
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
          <div className="v2-field" style={{ marginTop: 14 }}>
            <label htmlFor={staleInputId}>
              {t(staleSpec.label, locale)}
              {staleSpec.unit ? ` (${staleSpec.unit})` : ""}
            </label>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <input
                id={staleInputId}
                className="v2-input v2-mono"
                style={{ flex: "1 1 180px" }}
                inputMode="decimal"
                placeholder="47,3"
                value={staleVal}
                onChange={(e) => setStaleVal(e.target.value)}
              />
              <button type="submit" className="v2-btn-primary">
                {fr ? "Enregistrer" : "Save"}
              </button>
            </div>
          </div>
          {staleErr && (
            <p className="v2-error" role="alert">
              {staleErr}
            </p>
          )}
        </form>
      ) : (
        <section className="v2-surface" style={{ textAlign: "center" }}>
          <h1 className="v2-h1">{fr ? "Tout est à jour !" : "All caught up!"}</h1>
          <p className="v2-sub" style={{ marginBottom: 16 }}>
            {fr
              ? "Les jalons et mesures de rattrapage sont complétés."
              : "Catch-up milestones and measurements are all up to date."}
          </p>
          <div className="v2-star-actions" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className="v2-btn-primary"
              onClick={() => actions.navigateScreen("saga")}
            >
              {fr ? "Retour à la Saga" : "Back to Saga"}
            </button>
            <button
              type="button"
              className="v2-btn-secondary"
              onClick={() => actions.navigateScreen("tree")}
            >
              {fr ? "Voir les Constellations" : "Open Constellations"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
