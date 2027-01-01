import { useState } from "react";
import { t } from "../catalogs";
import { UiIcon } from "../PrototypeArt";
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
        <UiIcon name="play" size={compact ? 14 : 18} />
      </span>
      <span className="sg-video-duration-pill v2-mono">
        <UiIcon name="play" size={9} />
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
  isFirstCard = false,
}: {
  items: GalleryMediaItem[];
  locale: Locale;
  onOpenLightbox: (index: number) => void;
  isFirstCard?: boolean;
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
            <img
              src={item.url}
              alt={t(item.alt, locale)}
              width={960}
              height={640}
              loading={isFirstCard && idx === 0 ? undefined : "lazy"}
              fetchPriority={isFirstCard && idx === 0 ? "high" : undefined}
              decoding={isFirstCard && idx === 0 ? "sync" : "async"}
            />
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
              <img
                src={item.url}
                alt={t(item.alt, locale)}
                width={idx === 0 ? 960 : 480}
                height={idx === 0 ? 640 : 340}
                loading={isFirstCard && idx === 0 ? undefined : "lazy"}
                fetchPriority={isFirstCard && idx === 0 ? "high" : undefined}
                decoding={isFirstCard && idx === 0 ? "sync" : "async"}
              />
              {item.kind === "video" && extra === 0 && (
                <VideoTileOverlay duration={item.duration} compact={idx > 0} />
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
            <img
              src={item.url}
              alt={t(item.alt, locale)}
              width={320}
              height={320}
              loading="lazy"
              decoding="async"
            />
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
        <UiIcon name="arrow-up" size={14} />
      </button>
    </div>
  );
}
