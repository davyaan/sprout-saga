import { useEffect, useId, useRef, useState } from "react";
import { UiIcon } from "../PrototypeArt";
import type { Locale, SagaDefaultView, SagaFilterKind } from "../types";

export interface FilterCounts {
  all: number;
  memory: number;
  unlock: number;
  measurement_day: number;
  badge: number;
  profile_change: number;
  withPhotos: number;
  withVideos: number;
}

export interface SagaSearchFilterBarProps {
  filter: SagaFilterKind;
  setFilter: (v: SagaFilterKind) => void;
  onlyPhotos: boolean;
  setOnlyPhotos: (fn: (v: boolean) => boolean) => void;
  onlyVideos: boolean;
  setOnlyVideos: (fn: (v: boolean) => boolean) => void;
  activeTag: string | null;
  setActiveTag: (t: string | null) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  defaultView: SagaDefaultView;
  onSaveAsDefault: (view: SagaDefaultView) => void;
  counts: FilterCounts;
  familyTags: string[];
  locale: Locale;
  composerOpen: boolean;
  onToggleComposer: () => void;
  readOnly?: boolean;
  canAddMemory?: boolean;
}

export const SAGA_DEFAULT_PRESETS: ReadonlyArray<{
  id: string;
  view: SagaDefaultView;
  label: { fr: string; en: string };
}> = [
  {
    id: "all",
    view: { filter: "all", onlyPhotos: false, onlyVideos: false },
    label: { fr: "Tout afficher", en: "Show everything" },
  },
  {
    id: "memories_media",
    view: { filter: "memory", onlyPhotos: true, onlyVideos: true },
    label: { fr: "Souvenirs (photos & vidéos)", en: "Photo & video memories" },
  },
  {
    id: "all_media",
    view: { filter: "all", onlyPhotos: true, onlyVideos: true },
    label: { fr: "Photos & vidéos", en: "Photos & videos" },
  },
  {
    id: "all_photos",
    view: { filter: "all", onlyPhotos: true, onlyVideos: false },
    label: { fr: "Photos uniquement", en: "Photos only" },
  },
  {
    id: "memories",
    view: { filter: "memory", onlyPhotos: false, onlyVideos: false },
    label: { fr: "Souvenirs uniquement", en: "Memories only" },
  },
];

function kindLabel(key: SagaFilterKind, fr: boolean): string {
  switch (key) {
    case "all":
      return fr ? "Tout" : "All";
    case "memory":
      return fr ? "Souvenirs" : "Memories";
    case "unlock":
      return fr ? "Jalons" : "Milestones";
    case "measurement_day":
      return fr ? "Croissance" : "Growth";
    case "badge":
      return "Badges";
    case "profile_change":
      return fr ? "Modifications profil" : "Profile edits";
  }
}

/* ==========================================================================
   SAGA SEARCH + INLINE FILTERS BAR (with Default View support)
   ========================================================================== */
export function SagaSearchFilterBar({
  filter,
  setFilter,
  onlyPhotos,
  setOnlyPhotos,
  onlyVideos,
  setOnlyVideos,
  activeTag,
  setActiveTag,
  searchQuery,
  setSearchQuery,
  defaultView,
  onSaveAsDefault,
  counts,
  familyTags,
  locale,
  composerOpen,
  onToggleComposer,
  readOnly = false,
  canAddMemory = true,
}: SagaSearchFilterBarProps) {
  const fr = locale === "fr";
  const [popOpen, setPopOpen] = useState(false);
  const popoverId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const pop = popRef.current;
    if (!pop) return;
    function onToggle(e: Event) {
      const ev = e as ToggleEvent;
      setPopOpen(ev.newState === "open");
    }
    function onBeforeToggle(e: Event) {
      const ev = e as ToggleEvent;
      if (ev.newState !== "open") return;
      if (window.matchMedia("(max-width: 800px)").matches) {
        pop!.style.top = "";
        pop!.style.right = "";
        pop!.style.left = "";
        return;
      }
      if (
        typeof CSS !== "undefined" &&
        CSS.supports("position-area: block-end")
      ) {
        return;
      }
      const btn = triggerRef.current;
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

  function closeFilterPopover() {
    const pop = popRef.current;
    if (pop && pop.matches(":popover-open")) {
      pop.hidePopover();
    }
    setPopOpen(false);
  }

  const matchesDefault =
    filter === defaultView.filter &&
    onlyPhotos === defaultView.onlyPhotos &&
    onlyVideos === Boolean(defaultView.onlyVideos);
  const hasAnyActiveFilter =
    filter !== "all" || onlyPhotos || onlyVideos || activeTag !== null;
  const hasClearable = searchQuery.length > 0 || hasAnyActiveFilter;

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && searchQuery === "") {
      if (activeTag) {
        setActiveTag(null);
      } else if (onlyVideos) {
        setOnlyVideos(() => false);
      } else if (onlyPhotos) {
        setOnlyPhotos(() => false);
      } else if (filter !== "all") {
        setFilter("all");
      }
    }
  }

  const allRows: ReadonlyArray<{
    key: SagaFilterKind;
    label: string;
    count: number;
  }> = [
    { key: "all", label: fr ? "Tout afficher" : "Show all", count: counts.all },
    { key: "memory", label: fr ? "Souvenirs" : "Memories", count: counts.memory },
    { key: "unlock", label: fr ? "Jalons débloqués" : "Milestones", count: counts.unlock },
    { key: "measurement_day", label: fr ? "Croissance" : "Growth", count: counts.measurement_day },
    { key: "badge", label: "Badges", count: counts.badge },
    {
      key: "profile_change",
      label: fr ? "Modifications profil" : "Profile edits",
      count: counts.profile_change,
    },
  ];
  const rows = allRows.filter((r) => r.key === "all" || !readOnly || r.count > 0);

  return (
    <div className="sf-wrap">
      <div className="sf-v3-bar">
        <div className="sf-v3-search-box">
          {hasAnyActiveFilter && (
            <div className="sf-v3-chips">
              {filter !== "all" && (
                <button
                  type="button"
                  className="sf-inbar-chip"
                  onClick={() => setFilter("all")}
                  aria-label={
                    fr
                      ? `Retirer le filtre ${kindLabel(filter, fr)}`
                      : `Remove ${kindLabel(filter, fr)} filter`
                  }
                >
                  <span>{kindLabel(filter, fr)}</span>
                  <UiIcon name="close" size={11} />
                </button>
              )}
              {onlyPhotos && (
                <button
                  type="button"
                  className="sf-inbar-chip"
                  onClick={() => setOnlyPhotos(() => false)}
                  aria-label={fr ? "Retirer le filtre Photos" : "Remove Photos filter"}
                >
                  <UiIcon name="image" size={11} />
                  <span>{fr ? "Photos" : "Photos"}</span>
                  <UiIcon name="close" size={11} />
                </button>
              )}
              {onlyVideos && (
                <button
                  type="button"
                  className="sf-inbar-chip"
                  onClick={() => setOnlyVideos(() => false)}
                  aria-label={fr ? "Retirer le filtre Vidéos" : "Remove Videos filter"}
                >
                  <UiIcon name="video" size={11} />
                  <span>{fr ? "Vidéos" : "Videos"}</span>
                  <UiIcon name="close" size={11} />
                </button>
              )}
              {activeTag && (
                <button
                  type="button"
                  className="sf-inbar-chip"
                  onClick={() => setActiveTag(null)}
                  aria-label={fr ? `Retirer #${activeTag}` : `Remove #${activeTag}`}
                >
                  <span>#{activeTag}</span>
                  <UiIcon name="close" size={11} />
                </button>
              )}
            </div>
          )}

          <input
            type="search"
            className="sf-v3-input"
            aria-label={fr ? "Rechercher dans la Saga" : "Search in Saga"}
            placeholder={
              hasAnyActiveFilter
                ? fr
                  ? "Rechercher…"
                  : "Search…"
                : fr
                  ? "Rechercher dans la Saga…"
                  : "Search Saga…"
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
          />

          <div className="sf-v3-trailing">
            {hasClearable && (
              <button
                type="button"
                className="sf-v3-inline-btn"
                onClick={() => {
                  setSearchQuery("");
                  setFilter("all");
                  setOnlyPhotos(() => false);
                  setOnlyVideos(() => false);
                  setActiveTag(null);
                }}
                title={fr ? "Tout effacer" : "Clear all"}
                aria-label={fr ? "Tout effacer" : "Clear all"}
              >
                <UiIcon name="close" size={14} />
              </button>
            )}
            <button
              type="button"
              aria-pressed={onlyPhotos}
              className={`sf-v3-inline-btn ${onlyPhotos ? "is-on" : ""}`}
              onClick={() => setOnlyPhotos((v) => !v)}
              title={fr ? "Avec photos" : "With photos"}
              aria-label={fr ? "Avec photos" : "With photos"}
            >
              <UiIcon name="image" size={16} />
            </button>
            <button
              type="button"
              aria-pressed={onlyVideos}
              className={`sf-v3-inline-btn ${onlyVideos ? "is-on" : ""}`}
              onClick={() => setOnlyVideos((v) => !v)}
              title={fr ? "Avec vidéos" : "With videos"}
              aria-label={fr ? "Avec vidéos" : "With videos"}
            >
              <UiIcon name="video" size={16} />
            </button>
            <div className="sf-filter-anchor-wrap">
              <button
                ref={triggerRef}
                type="button"
                popoverTarget={popoverId}
                aria-expanded={popOpen}
                aria-controls={popoverId}
                className={`sf-v3-inline-btn sf-filter-trigger ${filter !== "all" || activeTag ? "is-on" : ""}`}
                title={fr ? "Filtrer par catégorie ou tag" : "Filter by type or tag"}
                aria-label={fr ? "Filtrer par catégorie ou tag" : "Filter by type or tag"}
              >
                <UiIcon name="sliders" size={16} />
              </button>

              <div
                ref={popRef}
                id={popoverId}
                popover="auto"
                className="sf-popover"
              >
                <div className="sf-sheet-grab" aria-hidden="true" />
                <div className="sf-sheet-head">
                  <strong>{fr ? "Filtres de la Saga" : "Saga filters"}</strong>
                  <button
                    type="button"
                    className="v2-btn-ghost"
                    onClick={closeFilterPopover}
                    aria-label={fr ? "Fermer les filtres" : "Close filters"}
                  >
                    <UiIcon name="close" size={16} />
                  </button>
                </div>

                <div className="sf-pop-section">
                  <div className="sf-pop-heading">
                    {fr ? "Catégorie" : "Category"}
                  </div>
                  {rows.map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      aria-pressed={filter === r.key}
                      className={`sf-pop-row ${filter === r.key ? "is-active" : ""}`}
                      onClick={() => setFilter(r.key)}
                    >
                      <span>{r.label}</span>
                      <span className="v2-mono sf-pop-count">{r.count}</span>
                    </button>
                  ))}
                </div>

                <div className="sf-pop-section">
                  <div className="sf-pop-heading">{fr ? "Médias" : "Media"}</div>
                  <button
                    type="button"
                    aria-pressed={onlyPhotos}
                    className={`sf-pop-row ${onlyPhotos ? "is-active" : ""}`}
                    onClick={() => setOnlyPhotos((v) => !v)}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                      <UiIcon name="image" size={14} />
                      <span>{fr ? "Avec photos" : "With photos"}</span>
                    </span>
                    <span className="v2-mono sf-pop-count">{counts.withPhotos}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={onlyVideos}
                    className={`sf-pop-row ${onlyVideos ? "is-active" : ""}`}
                    onClick={() => setOnlyVideos((v) => !v)}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                      <UiIcon name="video" size={14} />
                      <span>{fr ? "Avec vidéos" : "With videos"}</span>
                    </span>
                    <span className="v2-mono sf-pop-count">{counts.withVideos}</span>
                  </button>
                </div>

                {familyTags.length > 0 && (
                  <div className="sf-pop-section">
                    <div className="sf-pop-heading">Tags</div>
                    <div className="v2-tag-row">
                      {familyTags.slice(0, 8).map((tg) => (
                        <button
                          key={tg}
                          type="button"
                          aria-pressed={activeTag === tg}
                          className={`v2-tag-pill ${activeTag === tg ? "is-active" : ""}`}
                          onClick={() => {
                            setActiveTag(activeTag === tg ? null : tg);
                            closeFilterPopover();
                          }}
                        >
                          #{tg}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!readOnly ? (
                  <div className="sf-pop-footer">
                    {matchesDefault ? (
                      <span className="sf-default-status">
                        <UiIcon name="check" size={13} />
                        <span>
                          {fr ? "Vue par défaut actuelle" : "Current default view"}
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="sf-pop-default-btn"
                        onClick={() => {
                          onSaveAsDefault({ filter, onlyPhotos, onlyVideos });
                          closeFilterPopover();
                        }}
                      >
                        <UiIcon name="check" size={14} />
                        <span>
                          {fr
                            ? "Définir comme vue par défaut"
                            : "Set as default view"}
                        </span>
                      </button>
                    )}
                  </div>
                ) : (
                  matchesDefault && (
                    <div className="sf-pop-footer">
                      <span className="sf-default-status">
                        <UiIcon name="check" size={13} />
                        <span>
                          {fr
                            ? "Vue par défaut de ce membre"
                            : "This member's default view"}
                        </span>
                      </span>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        </div>

        {!readOnly && canAddMemory && (
          <button
            type="button"
            className="v2-btn-primary sf-add-btn"
            aria-expanded={composerOpen}
            aria-label={fr ? "Ajouter un souvenir" : "Add memory"}
            onClick={onToggleComposer}
          >
            <UiIcon name="plus" size={16} />
            <span className="sf-add-label-desktop">
              {fr ? "Ajouter un souvenir" : "Add memory"}
            </span>
            <span className="sf-add-label-mobile">
              {fr ? "Souvenir" : "Memory"}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
