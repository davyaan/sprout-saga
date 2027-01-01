import { useState } from "react";
import { t } from "../catalogs";
import type { GalleryMediaItem, Locale } from "../types";

function VideoTileOverlay({
  duration,
  compact,
}: {
  duration?: string;
  compact?: boolean;
}) {
  return (
    <>
      <span
        className={`sg-video-play-orb ${compact ? "is-compact" : ""}`}
        aria-hidden="true"
      >
        <svg
          width={compact ? 14 : 18}
          height={compact ? 14 : 18}
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M8 5.5v13l10.5-6.5L8 5.5z" />
        </svg>
      </span>
      <span className="sg-video-duration-pill v2-mono">
        <svg width="9" height="9" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M4 2.5v11l9-5.5L4 2.5z" />
        </svg>
        <span>{duration ?? "0:15"}</span>
      </span>
    </>
  );
}

/* ==========================================================================
   SAGA EVENT GALLERY — Calm 3-Item Mosaic (Photos + Videos) + Expandable Grid
   ========================================================================== */
export function SagaEventGallery({
  items,
  locale,
  onOpenLightbox,
}: {
  items: GalleryMediaItem[];
  locale: Locale;
  onOpenLightbox: (index: number) => void;
}) {
  const fr = locale === "fr";
  const [expanded, setExpanded] = useState(false);

  const photoCount = items.filter((i) => i.kind === "photo").length;
  const videoCount = items.filter((i) => i.kind === "video").length;
  const collapseSummary =
    videoCount > 0 && photoCount > 0
      ? fr
        ? `Réduire (${photoCount} photos, ${videoCount} ${videoCount > 1 ? "vidéos" : "vidéo"})`
        : `Collapse (${photoCount} photos, ${videoCount} ${videoCount > 1 ? "videos" : "video"})`
      : fr
        ? `Réduire les ${items.length} médias`
        : `Collapse ${items.length} items`;

  // 1 or 2 items: clean editorial spread
  if (items.length <= 2) {
    const galleryClass = items.length === 1 ? "count-1" : "count-2";
    return (
      <div className={`v2-gallery sa-album-gallery ${galleryClass}`}>
        {items.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            className={`v2-photo-tile ${item.kind === "video" ? "is-video" : ""}`}
            onClick={() => onOpenLightbox(idx)}
            aria-label={
              item.kind === "video"
                ? fr
                  ? `Lire la vidéo (${item.duration ?? ""}) : ${t(item.alt, locale)}`
                  : `Play video (${item.duration ?? ""}): ${t(item.alt, locale)}`
                : fr
                  ? `Agrandir : ${t(item.alt, locale)}`
                  : `View photo: ${t(item.alt, locale)}`
            }
          >
            <img src={item.url} alt={t(item.alt, locale)} loading="lazy" />
            {item.kind === "video" && (
              <VideoTileOverlay duration={item.duration} />
            )}
            {item.caption && (
              <span
                className={`v2-photo-caption-bar ${item.kind === "video" ? "has-video-pill" : ""}`}
              >
                {t(item.caption, locale)}
              </span>
            )}
          </button>
        ))}
      </div>
    );
  }

  // Collapsed calm 3-item mosaic (1 large + 2 stacked + "+N")
  if (!expanded) {
    return (
      <div className="v2-gallery sa-album-gallery count-3">
        {items.slice(0, 3).map((item, idx) => {
          const extra = idx === 2 && items.length > 3 ? items.length - 3 : 0;
          return (
            <button
              key={item.id}
              type="button"
              className={`v2-photo-tile ${item.kind === "video" ? "is-video" : ""}`}
              onClick={() =>
                extra > 0 ? setExpanded(true) : onOpenLightbox(idx)
              }
              aria-label={
                extra > 0
                  ? fr
                    ? `Afficher les ${items.length} médias`
                    : `Show all ${items.length} media items`
                  : item.kind === "video"
                    ? fr
                      ? `Lire la vidéo (${item.duration ?? ""}) : ${t(item.alt, locale)}`
                      : `Play video (${item.duration ?? ""}): ${t(item.alt, locale)}`
                    : fr
                      ? `Agrandir : ${t(item.alt, locale)}`
                      : `View photo: ${t(item.alt, locale)}`
              }
            >
              <img src={item.url} alt={t(item.alt, locale)} loading="lazy" />
              {item.kind === "video" && extra === 0 && (
                <VideoTileOverlay duration={item.duration} />
              )}
              {item.caption && extra === 0 && (
                <span
                  className={`v2-photo-caption-bar ${item.kind === "video" ? "has-video-pill" : ""}`}
                >
                  {t(item.caption, locale)}
                </span>
              )}
              {extra > 0 && (
                <span className="v2-photo-more-overlay">
                  <span>+{extra}</span>
                  <span className="sg-more-sub">
                    {fr ? "Voir toute la grille" : "Expand grid"}
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  // Expanded inline grid with quiet centered collapse bar directly beneath
  return (
    <div className="sg-expanded-wrap">
      <div className="sg-inline-grid">
        {items.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            className={`sg-grid-tile ${item.kind === "video" ? "is-video" : ""}`}
            onClick={() => onOpenLightbox(idx)}
            aria-label={
              item.kind === "video"
                ? fr
                  ? `Vidéo ${idx + 1} sur ${items.length} (${item.duration ?? ""}) : ${t(item.alt, locale)}`
                  : `Video ${idx + 1} of ${items.length} (${item.duration ?? ""}): ${t(item.alt, locale)}`
                : fr
                  ? `Photo ${idx + 1} sur ${items.length} : ${t(item.alt, locale)}`
                  : `Photo ${idx + 1} of ${items.length}: ${t(item.alt, locale)}`
            }
          >
            <img src={item.url} alt={t(item.alt, locale)} loading="lazy" />
            {item.kind === "video" && (
              <VideoTileOverlay duration={item.duration} compact />
            )}
            {item.caption && item.kind !== "video" && (
              <span className="sg-grid-cap">{t(item.caption, locale)}</span>
            )}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="sg-bottom-collapse"
        onClick={() => setExpanded(false)}
      >
        <span>{collapseSummary}</span>
        <span aria-hidden="true">↑</span>
      </button>
    </div>
  );
}
