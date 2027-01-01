import { useEffect, useMemo, useRef, useState } from "react";
import { t } from "../catalogs";
import {
  formatMeasurementValue,
  formatShortDate,
  getDefaultSagaViewForMember,
  getEffectiveViewerContext,
} from "../mockState";
import { BranchPixelIcon, UiIcon } from "../PrototypeArt";
import type { WorldProps } from "../shared/protoActions";
import type {
  GalleryMediaItem,
  Locale,
  SagaEntry,
  SagaFilterKind,
} from "../types";
import {
  SagaSearchFilterBar,
  type FilterCounts,
} from "./SagaFilterPrototypes";
import { SagaEventGallery } from "./SagaGalleryPrototypes";
import {
  enrichSagaEntries,
  formatAgeAtDate,
  formatEntryDateShort,
  getSagaKindMeta,
  SagaMemoryComposer,
  SagaPhotoLightbox,
  type SagaLightboxState,
} from "./SagaShared";

function formatMonthOnly(isoDate: string, locale: Locale): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const formatted = new Intl.DateTimeFormat(locale === "fr" ? "fr-CH" : "en-GB", {
    month: "long",
  }).format(d);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

interface AttachmentCounts {
  photos: number;
  videos: number;
  pdfs: number;
}

function buildGalleryItems(entry: SagaEntry): GalleryMediaItem[] {
  const photos: GalleryMediaItem[] = (entry.photos ?? []).map((ph) => ({
    id: ph.id,
    kind: "photo",
    url: ph.url,
    alt: ph.alt,
    caption: ph.caption,
  }));
  const videos: GalleryMediaItem[] = (entry.attachments ?? [])
    .filter((att) => att.kind === "video")
    .map((att) => ({
      id: att.id,
      kind: "video",
      url: att.posterUrl ?? "/prototype-photos/leman-grass.jpg",
      alt: att.label,
      caption: att.label,
      duration: att.duration ?? att.meta ?? "0:15",
    }));
  if (photos.length >= 2 && videos.length > 0) {
    return [photos[0], videos[0], ...photos.slice(1), ...videos.slice(1)];
  }
  return [...photos, ...videos];
}

function countEntryAttachments(entry: SagaEntry): AttachmentCounts {
  const photos = entry.photos?.length ?? 0;
  let videos = 0;
  let pdfs = 0;
  for (const att of entry.attachments ?? []) {
    if (att.kind === "video") videos += 1;
    if (att.kind === "pdf") pdfs += 1;
  }
  return { photos, videos, pdfs };
}

function MediaCountBadges({
  counts,
  locale,
}: {
  counts: AttachmentCounts;
  locale: Locale;
}) {
  const fr = locale === "fr";
  if (counts.photos === 0 && counts.videos === 0 && counts.pdfs === 0) {
    return null;
  }
  return (
    <span className="sa-media-badges">
      {counts.photos > 0 && (
        <span
          className="sa-media-pill v2-mono"
          title={
            fr
              ? `${counts.photos} ${counts.photos > 1 ? "photos" : "photo"}`
              : `${counts.photos} ${counts.photos > 1 ? "photos" : "photo"}`
          }
          aria-label={`${counts.photos} photos`}
        >
          <UiIcon name="image" size={13} />
          <span>{counts.photos}</span>
        </span>
      )}
      {counts.videos > 0 && (
        <span
          className="sa-media-pill v2-mono"
          title={
            fr
              ? `${counts.videos} ${counts.videos > 1 ? "vidéos" : "vidéo"}`
              : `${counts.videos} ${counts.videos > 1 ? "videos" : "video"}`
          }
          aria-label={`${counts.videos} videos`}
        >
          <UiIcon name="video" size={13} />
          <span>{counts.videos}</span>
        </span>
      )}
      {counts.pdfs > 0 && (
        <span
          className="sa-media-pill v2-mono"
          title={
            fr
              ? `${counts.pdfs} ${counts.pdfs > 1 ? "documents PDF" : "document PDF"}`
              : `${counts.pdfs} ${counts.pdfs > 1 ? "PDF files" : "PDF file"}`
          }
          aria-label={`${counts.pdfs} PDF`}
        >
          <UiIcon name="file" size={13} />
          <span>{counts.pdfs}</span>
        </span>
      )}
    </span>
  );
}

interface YearGroup {
  year: string;
  totalMoments: number;
  media: AttachmentCounts;
  items: SagaEntry[];
  months: Array<{
    ym: string;
    label: string;
    count: number;
    media: AttachmentCounts;
  }>;
}

export function SagaGalleryView({
  store,
  derived,
  locale,
  actions,
}: Pick<WorldProps, "store" | "derived" | "locale" | "actions">) {
  const fr = locale === "fr";
  const viewer = getEffectiveViewerContext(store);
  const defaultView = getDefaultSagaViewForMember(
    store,
    viewer.effectiveMember.id,
  );

  const [filter, setFilter] = useState<SagaFilterKind>(defaultView.filter);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [onlyPhotos, setOnlyPhotos] = useState<boolean>(defaultView.onlyPhotos);
  const [onlyVideos, setOnlyVideos] = useState<boolean>(
    Boolean(defaultView.onlyVideos),
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [composerOpen, setComposerOpen] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("compose") === "1",
  );
  const [lightbox, setLightbox] = useState<SagaLightboxState | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNote, setEditNote] = useState("");

  // Sync active filters whenever the effective viewer or their saved default view changes
  const viewerSyncKey = `${viewer.effectiveMember.id}:${defaultView.filter}:${defaultView.onlyPhotos}:${Boolean(defaultView.onlyVideos)}`;
  const prevViewerSyncRef = useRef(viewerSyncKey);
  useEffect(() => {
    if (prevViewerSyncRef.current === viewerSyncKey) return;
    prevViewerSyncRef.current = viewerSyncKey;
    setFilter(defaultView.filter);
    setOnlyPhotos(defaultView.onlyPhotos);
    setOnlyVideos(Boolean(defaultView.onlyVideos));
    setActiveTag(null);
    setComposerOpen(false);
    setEditingId(null);
  }, [
    viewerSyncKey,
    defaultView.filter,
    defaultView.onlyPhotos,
    defaultView.onlyVideos,
  ]);

  const birthDate = derived.ChildAsOfDate?.child.birthDate;
  const byKind = new Map(derived.measurementsByKind.map((m) => [m.kind, m]));
  const staleCount = derived.measurementsByKind.filter((m) => m.isStale).length;
  const catchUpTotal = derived.catchUpMilestones.length + staleCount;

  const enrichedEntries = useMemo(
    () => enrichSagaEntries(derived.sagaEntries),
    [derived.sagaEntries],
  );

  const filterCounts: FilterCounts = useMemo(() => {
    const c: FilterCounts = {
      all: 0,
      memory: 0,
      unlock: 0,
      measurement_day: 0,
      badge: 0,
      profile_change: 0,
      withPhotos: 0,
      withVideos: 0,
    };
    for (const e of enrichedEntries) {
      if (e.kind !== "profile_change") c.all += 1;
      if (e.kind === "memory") c.memory += 1;
      if (e.kind === "unlock") c.unlock += 1;
      if (e.kind === "measurement_day") c.measurement_day += 1;
      if (e.kind === "badge") c.badge += 1;
      if (e.kind === "profile_change") c.profile_change += 1;
      if (e.kind !== "profile_change" && (e.photos?.length ?? 0) > 0) {
        c.withPhotos += 1;
      }
      if (
        e.kind !== "profile_change" &&
        (e.attachments ?? []).some((a) => a.kind === "video")
      ) {
        c.withVideos += 1;
      }
    }
    return c;
  }, [enrichedEntries]);

  const familyTags = useMemo(
    () =>
      Array.from(
        new Set(
          store.memories
            .flatMap((m) => m.tags)
            .map((tg) => tg.trim().toLowerCase())
            .filter((tg) => tg && tg !== "prologue"),
        ),
      ),
    [store.memories],
  );

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedEntries.filter((e) => {
      if (e.kind === "profile_change" && filter !== "profile_change") {
        return false;
      }
      if (onlyPhotos || onlyVideos) {
        const hasPhotos = (e.photos?.length ?? 0) > 0;
        const hasVideos = (e.attachments ?? []).some((a) => a.kind === "video");
        if (onlyPhotos && onlyVideos) {
          if (!hasPhotos && !hasVideos) return false;
        } else if (onlyPhotos) {
          if (!hasPhotos) return false;
        } else if (onlyVideos) {
          if (!hasVideos) return false;
        }
      }
      if (activeTag && !(e.tags ?? []).includes(activeTag)) {
        return false;
      }
      if (q) {
        const hay = [
          e.title,
          e.detail ?? "",
          e.authorLabel ?? "",
          ...(e.tags ?? []).map((x) => `#${x}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === "all") return true;
      return e.kind === filter;
    });
  }, [enrichedEntries, filter, onlyPhotos, onlyVideos, activeTag, searchQuery]);

  // Group entries cleanly by Year (for subtle Year divider + collapsible Year→Month jump tree)
  const yearGroups: YearGroup[] = useMemo(() => {
    const map = new Map<string, YearGroup>();
    for (const e of visibleEntries) {
      const year = e.date.slice(0, 4);
      const ym = e.date.slice(0, 7);
      let yg = map.get(year);
      if (!yg) {
        yg = {
          year,
          totalMoments: 0,
          media: { photos: 0, videos: 0, pdfs: 0 },
          items: [],
          months: [],
        };
        map.set(year, yg);
      }
      const c = countEntryAttachments(e);
      yg.totalMoments += 1;
      yg.media.photos += c.photos;
      yg.media.videos += c.videos;
      yg.media.pdfs += c.pdfs;
      yg.items.push(e);

      let m = yg.months.find((x) => x.ym === ym);
      if (!m) {
        m = {
          ym,
          label: formatMonthOnly(e.date, locale),
          count: 0,
          media: { photos: 0, videos: 0, pdfs: 0 },
        };
        yg.months.push(m);
      }
      m.count += 1;
      m.media.photos += c.photos;
      m.media.videos += c.videos;
      m.media.pdfs += c.pdfs;
    }
    return Array.from(map.values());
  }, [visibleEntries, locale]);

  // Only the latest / current year is expanded by default; older years stay collapsed until clicked!
  const latestYear = yearGroups[0]?.year ?? "2026";
  const [expandedYears, setExpandedYears] = useState<Record<string, boolean>>({});

  function isYearExpanded(year: string): boolean {
    if (year in expandedYears) return expandedYears[year];
    return year === latestYear;
  }

  function toggleYear(year: string) {
    setExpandedYears((prev) => ({
      ...prev,
      [year]: !isYearExpanded(year),
    }));
  }

  function jumpToMonth(ym: string) {
    const el = document.getElementById(`saga-month-${ym}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function resetFilters() {
    setFilter("all");
    setOnlyPhotos(false);
    setOnlyVideos(false);
    setActiveTag(null);
    setSearchQuery("");
  }

  return (
    <div>
      {/* Unified Search + Inline Filters Bar */}
      <SagaSearchFilterBar
        filter={filter}
        setFilter={setFilter}
        onlyPhotos={onlyPhotos}
        setOnlyPhotos={setOnlyPhotos}
        onlyVideos={onlyVideos}
        setOnlyVideos={setOnlyVideos}
        activeTag={activeTag}
        setActiveTag={setActiveTag}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        defaultView={defaultView}
        onSaveAsDefault={actions.setSagaDefaultView}
        counts={filterCounts}
        familyTags={familyTags}
        locale={locale}
        composerOpen={composerOpen}
        onToggleComposer={() => setComposerOpen((v) => !v)}
        readOnly={viewer.isPreviewing}
        canAddMemory={viewer.canWrite && viewer.can("memory.add")}
      />

      {composerOpen && viewer.canWrite && (
        <SagaMemoryComposer
          store={store}
          derived={derived}
          locale={locale}
          actions={actions}
          onClose={() => setComposerOpen(false)}
        />
      )}

      <div className="v2-saga-desktop-grid">
        {/* Main Column: Smooth Album Feed without Month Chapter Walls */}
        <div className="v2-saga-primary">
          {visibleEntries.length === 0 ? (
            <div className="v2-surface" style={{ textAlign: "center" }}>
              <p className="v2-sub" style={{ marginBottom: 12 }}>
                {fr
                  ? "Aucun moment ne correspond à ces filtres pour cette date."
                  : "No moments match these filters at this date."}
              </p>
              <button
                type="button"
                className="v2-btn-secondary"
                onClick={resetFilters}
              >
                {fr ? "Réinitialiser les filtres" : "Reset filters"}
              </button>
            </div>
          ) : (
            yearGroups.map((yg, yIdx) => {
              const seenMonths = new Set<string>();
              return (
                <section
                  key={yg.year}
                  id={`saga-year-${yg.year}`}
                  className="sa-year-section"
                >
                  {/* Subtle Year Divider (shown cleanly between years; omitted above first year unless multi-year context helps) */}
                  {(yIdx > 0 || yearGroups.length > 1) && (
                    <div className="sa-year-divider">
                      <h2 className="sa-year-title v2-mono">{yg.year}</h2>
                      <span className="sa-year-rule" aria-hidden="true" />
                      <span className="sa-year-tally v2-mono">
                        <span>
                          {yg.totalMoments}{" "}
                          {yg.totalMoments > 1 ? "moments" : "moment"}
                        </span>
                        <MediaCountBadges counts={yg.media} locale={locale} />
                      </span>
                    </div>
                  )}

                  <div className="sa-chapter-stack">
                    {yg.items.map((entry) => {
                      const ym = entry.date.slice(0, 7);
                      const isFirstOfMonth = !seenMonths.has(ym);
                      if (isFirstOfMonth) seenMonths.add(ym);
                      const monthAnchorId = isFirstOfMonth
                        ? `saga-month-${ym}`
                        : undefined;

                      const mediaItems = buildGalleryItems(entry);
                      const docAttachments = (entry.attachments ?? []).filter(
                        (att) => att.kind !== "video",
                      );
                      const meta = getSagaKindMeta(entry, locale);
                      const ageTag = formatAgeAtDate(birthDate, entry.date, locale);
                      const rawMem =
                        entry.kind === "memory" && entry.sourceId
                          ? store.memories.find((m) => m.id === entry.sourceId) ??
                            null
                          : null;
                      const canEdit =
                        viewer.canWrite &&
                        rawMem &&
                        rawMem.authorMembershipId ===
                          store.currentViewerMembershipId;
                      const isEditing = rawMem && editingId === rawMem.id;

                      // Media-bearing moments (Photos & Videos): Adaptive Gallery Spread
                      if (mediaItems.length > 0) {
                        const formattedDate = formatShortDate(
                          entry.date,
                          locale,
                        );
                        return (
                          <article
                            key={entry.id}
                            id={monthAnchorId}
                            className="sa-album-card sa-scroll-anchor"
                          >
                            <SagaEventGallery
                              items={mediaItems}
                              locale={locale}
                              onOpenLightbox={(idx) =>
                                setLightbox({
                                  entryTitle: entry.title,
                                  entryDate: formattedDate,
                                  authorLabel: entry.authorLabel,
                                  items: mediaItems,
                                  index: idx,
                                })
                              }
                            />

                            <div className="sa-album-body">
                              <div className="sa-album-meta">
                                <span
                                  className={`v2-kind-pill ${meta.accent ? "is-accent" : ""}`}
                                >
                                  {entry.branch && (
                                    <BranchPixelIcon
                                      branch={entry.branch}
                                      size={14}
                                    />
                                  )}
                                  <span>{meta.label}</span>
                                </span>
                                <span className="v2-mono">
                                  {formatEntryDateShort(entry, locale)}
                                </span>
                                {ageTag && (
                                  <span className="v2-mono">· {ageTag}</span>
                                )}
                                {entry.authorLabel && (
                                  <span>· {entry.authorLabel}</span>
                                )}
                                {entry.audienceLabel && (
                                  <span>· {entry.audienceLabel}</span>
                                )}
                                {canEdit && !isEditing && (
                                  <div
                                    style={{
                                      marginLeft: "auto",
                                      display: "inline-flex",
                                      gap: 2,
                                    }}
                                  >
                                    <button
                                      type="button"
                                      className="v2-btn-ghost"
                                      style={{ minHeight: 36, minWidth: 36 }}
                                      onClick={() => {
                                        setEditingId(rawMem.id);
                                        setEditTitle(rawMem.title);
                                        setEditNote(rawMem.note);
                                      }}
                                      aria-label={fr ? "Modifier" : "Edit"}
                                    >
                                      <UiIcon name="edit" size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      className="v2-btn-ghost"
                                      style={{ minHeight: 36, minWidth: 36 }}
                                      onClick={() =>
                                        actions.deleteMemory(rawMem.id)
                                      }
                                      aria-label={fr ? "Supprimer" : "Delete"}
                                    >
                                      <UiIcon name="trash" size={15} />
                                    </button>
                                  </div>
                                )}
                              </div>

                              {isEditing ? (
                                <div
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 8,
                                    marginTop: 8,
                                  }}
                                >
                                  <input
                                    type="text"
                                    className="v2-input"
                                    aria-label={fr ? "Titre" : "Title"}
                                    value={editTitle}
                                    onChange={(e) => setEditTitle(e.target.value)}
                                  />
                                  <textarea
                                    className="v2-textarea"
                                    aria-label={fr ? "Récit" : "Note"}
                                    value={editNote}
                                    onChange={(e) => setEditNote(e.target.value)}
                                  />
                                  <div style={{ display: "flex", gap: 8 }}>
                                    <button
                                      type="button"
                                      className="v2-btn-primary"
                                      onClick={() => {
                                        actions.updateMemory(rawMem.id, {
                                          title: editTitle.trim() || rawMem.title,
                                          note: editNote.trim(),
                                          date: rawMem.date,
                                          audience: rawMem.audience,
                                        });
                                        setEditingId(null);
                                      }}
                                    >
                                      {fr ? "Enregistrer" : "Save"}
                                    </button>
                                    <button
                                      type="button"
                                      className="v2-btn-secondary"
                                      onClick={() => setEditingId(null)}
                                    >
                                      {fr ? "Annuler" : "Cancel"}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <h3 className="sa-album-title">
                                    {entry.title}
                                  </h3>
                                  {entry.detail && (
                                    <p className="v2-event-note">
                                      {entry.detail}
                                    </p>
                                  )}
                                  {docAttachments.length > 0 && (
                                    <div className="sa-attach-list">
                                      {docAttachments.map((att) => (
                                        <span key={att.id} className="sa-attach-chip">
                                          <UiIcon name="file" size={14} />
                                          <span>{t(att.label, locale)}</span>
                                          {att.meta && (
                                            <span className="v2-mono sa-attach-meta">
                                              {att.meta}
                                            </span>
                                          )}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                            {entry.tags && entry.tags.length > 0 && (
                                    <div
                                      className="v2-tag-row"
                                      style={{ marginTop: 10 }}
                                    >
                                      {entry.tags.map((tg) => (
                                        <button
                                          key={tg}
                                          type="button"
                                          aria-pressed={activeTag === tg}
                                          className={`v2-tag-pill ${activeTag === tg ? "is-active" : ""}`}
                                          onClick={() =>
                                            setActiveTag((curr) =>
                                              curr === tg ? null : tg,
                                            )
                                          }
                                        >
                                          #{tg}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </article>
                        );
                      }

                      // Non-photo moments: Sleek Condensed Horizontal Strip
                      return (
                        <article
                          key={entry.id}
                          id={monthAnchorId}
                          className={`sa-compact-strip sa-scroll-anchor ${entry.kind === "sprout" ? "is-sprout" : ""}`}
                        >
                          <div className="sa-strip-icon">
                            {entry.branch ? (
                              <BranchPixelIcon branch={entry.branch} size={20} />
                            ) : (
                              <UiIcon
                                name={
                                  entry.kind === "sprout"
                                    ? "spark"
                                    : entry.kind === "measurement_day"
                                      ? "sheet"
                                      : "saga"
                                }
                                size={17}
                              />
                            )}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="sa-strip-line">
                              <strong>{entry.title}</strong>
                              <span className="v2-mono sa-strip-date">
                                {formatEntryDateShort(entry, locale)}
                                {ageTag ? ` · ${ageTag}` : ""}
                              </span>
                            </div>
                            {entry.detail && (
                              <p className="sa-strip-detail">{entry.detail}</p>
                            )}
                            {entry.levelUpLines &&
                              entry.levelUpLines.length > 0 && (
                                <p className="sa-strip-levelup">
                                  {entry.levelUpLines.join(" · ")}
                                </p>
                              )}
                            {entry.attachments && entry.attachments.length > 0 && (
                              <div className="sa-attach-list">
                                {entry.attachments.map((att) => (
                                  <span key={att.id} className="sa-attach-chip">
                                    <UiIcon
                                      name={att.kind === "video" ? "video" : "file"}
                                      size={14}
                                    />
                                    <span>{t(att.label, locale)}</span>
                                    {att.meta && (
                                      <span className="v2-mono sa-attach-meta">
                                        {att.meta}
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}
                            {entry.tags && entry.tags.length > 0 && (
                              <div
                                className="v2-tag-row"
                                style={{ marginTop: 6 }}
                              >
                                {entry.tags.map((tg) => (
                                  <button
                                    key={tg}
                                    type="button"
                                    aria-pressed={activeTag === tg}
                                    className={`v2-tag-pill ${activeTag === tg ? "is-active" : ""}`}
                                    onClick={() =>
                                      setActiveTag((curr) =>
                                        curr === tg ? null : tg,
                                      )
                                    }
                                  >
                                    #{tg}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Desktop Right Rail: Year→Month Accordion + Vitals */}
        <aside className="v2-saga-aside">
          <section className="v2-surface v2-aside-card">
              <h2
                className="v2-h2"
                style={{ fontSize: "0.98rem", marginBottom: 8 }}
              >
                {fr ? "Parcourir par année" : "Browse by year"}
              </h2>

              <nav
                className="sa-year-tree"
                aria-label={fr ? "Accès rapide par année et mois" : "Jump by year and month"}
              >
                {yearGroups.map((yg) => {
                  const open = isYearExpanded(yg.year);
                  return (
                    <div key={yg.year} className="sa-year-group">
                      <button
                        type="button"
                        aria-expanded={open}
                        className={`sa-year-toggle ${open ? "is-open" : ""}`}
                        onClick={() => toggleYear(yg.year)}
                      >
                        <span className="sa-year-toggle-left">
                          <span className={`sa-chevron ${open ? "is-open" : ""}`}>
                            <UiIcon name="chevron-right" size={14} />
                          </span>
                          <strong className="v2-mono">{yg.year}</strong>
                        </span>
                        <span className="sa-year-right-meta">
                          <MediaCountBadges counts={yg.media} locale={locale} />
                          <span
                            className="v2-mono"
                            style={{ fontSize: "0.74rem", color: "var(--v2-muted)" }}
                          >
                            {yg.totalMoments}
                          </span>
                        </span>
                      </button>

                      {open && (
                        <div className="sa-month-sublist">
                          {yg.months.map((m) => {
                            const hasMedia =
                              m.media.photos + m.media.videos + m.media.pdfs > 0;
                            return (
                              <button
                                key={m.ym}
                                type="button"
                                className="sa-jump-link"
                                onClick={() => jumpToMonth(m.ym)}
                              >
                                <span>{m.label}</span>
                                {hasMedia ? (
                                  <MediaCountBadges
                                    counts={m.media}
                                    locale={locale}
                                  />
                                ) : (
                                  <span
                                    className="v2-mono"
                                    style={{
                                      fontSize: "0.72rem",
                                      color: "var(--v2-muted)",
                                    }}
                                  >
                                    {m.count}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            </section>

            {derived.ChildAsOfDate &&
              !derived.isPreSproutRewind &&
              viewer.can("measurement.view") && (
              <section className="v2-surface v2-aside-card">
                <div className="v2-aside-head">
                  <h2 className="v2-h2" style={{ fontSize: "0.98rem" }}>
                    {fr ? "Repères actuels" : "Current vitals"}
                  </h2>
                  <button
                    type="button"
                    className="v2-btn-ghost"
                    style={{
                      minHeight: 34,
                      padding: "0 8px",
                      fontSize: "0.78rem",
                    }}
                    onClick={() => actions.navigateScreen("sheet")}
                  >
                    {fr ? "Fiche" : "Sheet"} →
                  </button>
                </div>
                <dl className="v2-aside-stats">
                  <div>
                    <dt>{fr ? "Poids" : "Weight"}</dt>
                    <dd className="v2-mono">
                      {byKind.get("weight")?.latest
                        ? formatMeasurementValue(
                            byKind.get("weight")!.latest!,
                            locale,
                          )
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>{fr ? "Taille" : "Height"}</dt>
                    <dd className="v2-mono">
                      {byKind.get("length_height")?.latest
                        ? formatMeasurementValue(
                            byKind.get("length_height")!.latest!,
                            locale,
                          ).replace(/\s*\(.+\)/, "")
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>{fr ? "Pointure" : "Shoes"}</dt>
                    <dd className="v2-mono">
                      {byKind.get("shoe_size")?.latest
                        ? formatMeasurementValue(
                            byKind.get("shoe_size")!.latest!,
                            locale,
                          )
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>{fr ? "Vêtements" : "Clothing"}</dt>
                    <dd className="v2-mono">
                      {byKind.get("clothing_size")?.latest
                        ? `T. ${byKind.get("clothing_size")!.latest!.stepValue}`
                        : "—"}
                    </dd>
                  </div>
                </dl>

                {viewer.canWrite && !derived.isRewound && catchUpTotal > 0 && (
                  <button
                    type="button"
                    className="v2-btn-secondary"
                    style={{ width: "100%", marginTop: 12 }}
                    onClick={() => actions.navigateScreen("catchup")}
                  >
                    <span>
                      {fr
                        ? `Rattrapage (${derived.catchUpMilestones.length})`
                        : `Catch-up (${derived.catchUpMilestones.length})`}
                    </span>
                  </button>
                )}
              </section>
            )}
          </aside>
      </div>

      <SagaPhotoLightbox
        lightbox={lightbox}
        locale={locale}
        onChange={setLightbox}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
