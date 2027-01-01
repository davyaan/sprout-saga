import { useEffect, useId, useRef, useState } from "react";
import { t } from "../catalogs";
import {
  daysBetween,
  formatAgeLabel,
  formatShortDate,
  PROTOTYPE_TODAY,
} from "../mockState";
import { UiIcon } from "../PrototypeArt";
import type { WorldProps } from "../shared/protoActions";
import { formatCircleWithMembers } from "../shared/prototypeHelpers";
import type {
  GalleryMediaItem,
  Locale,
  MemoryAttachment,
  MemoryPhoto,
  SagaEntry,
} from "../types";

export const SAGA_SAMPLE_PHOTOS: ReadonlyArray<MemoryPhoto> = [
  {
    id: "smp-leman",
    url: "/prototype-photos/leman-grass.jpg",
    alt: { fr: "Pieds nus au bord du Léman", en: "Bare feet by Lake Geneva" },
    caption: { fr: "Au bord du lac", en: "By the lake" },
  },
  {
    id: "smp-bouba",
    url: "/prototype-photos/bouba-pain.jpg",
    alt: { fr: "Brioche du matin sur la table", en: "Morning brioche on the table" },
    caption: { fr: "Petit-déjeuner", en: "Breakfast" },
  },
  {
    id: "smp-blocks",
    url: "/prototype-photos/wood-blocks.jpg",
    alt: { fr: "Tour de cubes en bois", en: "Wooden blocks tower" },
    caption: { fr: "Jeu au salon", en: "Living room play" },
  },
  {
    id: "smp-xmas",
    url: "/prototype-photos/first-christmas.jpg",
    alt: { fr: "Matin de Noël au coin du feu", en: "Christmas morning by the hearth" },
    caption: { fr: "Coin du feu", en: "By the hearth" },
  },
  {
    id: "smp-nursery",
    url: "/prototype-photos/nursery-mobile.jpg",
    alt: { fr: "Chambre et mobile en feutrine", en: "Nursery and felt mobile" },
    caption: { fr: "La chambre", en: "The nursery" },
  },
  {
    id: "smp-apricots",
    url: "/prototype-photos/apricot-announce.jpg",
    alt: { fr: "Abricots et café en terrasse", en: "Apricots and coffee on terrace" },
    caption: { fr: "En terrasse", en: "On the terrace" },
  },
];

export interface SagaLightboxState {
  entryTitle: string;
  entryDate: string;
  authorLabel?: string;
  items: GalleryMediaItem[];
  index: number;
}

export function formatMonthHeading(isoDate: string, locale: Locale): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const formatted = new Intl.DateTimeFormat(locale === "fr" ? "fr-CH" : "en-GB", {
    month: "long",
    year: "numeric",
  }).format(d);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatAgeAtDate(
  birthDate: string | undefined,
  entryDate: string,
  locale: Locale,
): string | null {
  if (!birthDate) return null;
  const days = daysBetween(birthDate, entryDate);
  if (days < 0) return "Prologue";
  if (days === 0) return locale === "fr" ? "Naissance" : "Sprout day";
  return formatAgeLabel(days / 30.4375, locale);
}

export function enrichSagaEntries(entries: SagaEntry[]): SagaEntry[] {
  return entries.map((entry) => {
    if (entry.kind === "unlock" && entry.id === "saga-un-un-16" && !entry.photos) {
      return {
        ...entry,
        photos: [SAGA_SAMPLE_PHOTOS[2]],
      };
    }
    if (
      entry.kind === "unlock" &&
      entry.id === "saga-un-un-9" &&
      !entry.attachments
    ) {
      return {
        ...entry,
        attachments: [
          {
            id: "att-first-steps-vid",
            kind: "video",
            label: { fr: "Quatre pas dans le salon", en: "Four steps in the living room" },
            meta: "0:14",
            duration: "0:14",
            posterUrl: "/prototype-photos/leman-grass.jpg",
          },
        ],
      };
    }
    return entry;
  });
}

export function getSagaKindMeta(
  entry: SagaEntry,
  locale: Locale,
): { label: string; accent: boolean } {
  const fr = locale === "fr";
  switch (entry.kind) {
    case "memory":
      return {
        label: entry.isPrologue ? "Prologue" : fr ? "Souvenir" : "Memory",
        accent: false,
      };
    case "unlock":
      return {
        label: entry.subtitle ?? (fr ? "Jalon" : "Milestone"),
        accent: true,
      };
    case "sprout":
      return { label: fr ? "Éclosion" : "Sprout", accent: true };
    case "measurement_day":
      return { label: fr ? "Croissance" : "Growth", accent: false };
    case "badge":
      return { label: "Badge", accent: false };
    case "profile_change":
      return { label: fr ? "Profil" : "Profile", accent: false };
  }
}

interface DraftVideoItem {
  id: string;
  label: string;
  duration: string;
  frames: Array<{ timeLabel: string; url: string; score: number }>;
  selectedFrameIndex: number;
}

interface DraftPdfItem {
  id: string;
  label: string;
  meta: string;
}

const SAMPLE_VIDEO_CANDIDATES: DraftVideoItem["frames"] = [
  { timeLabel: "0:03", url: "/prototype-photos/wood-blocks.jpg", score: 0.72 },
  { timeLabel: "0:06", url: "/prototype-photos/leman-grass.jpg", score: 0.94 },
  { timeLabel: "0:09", url: "/prototype-photos/bouba-pain.jpg", score: 0.85 },
  { timeLabel: "0:12", url: "/prototype-photos/first-christmas.jpg", score: 0.88 },
  { timeLabel: "0:15", url: "/prototype-photos/apricot-announce.jpg", score: 0.79 },
];

function scoreCanvasSharpnessAndContrast(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): number {
  const data = ctx.getImageData(0, 0, w, h).data;
  let sum = 0;
  let sumSq = 0;
  let edgeSum = 0;
  const total = w * h;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += lum;
    sumSq += lum * lum;
    if (i >= 4) {
      const prevLum =
        0.299 * data[i - 4] + 0.587 * data[i - 3] + 0.114 * data[i - 2];
      edgeSum += Math.abs(lum - prevLum);
    }
  }
  const mean = sum / total;
  const variance = Math.max(0, sumSq / total - mean * mean);
  const exposurePenalty = mean < 28 || mean > 235 ? 0.3 : 1;
  return (edgeSum / total + Math.sqrt(variance) * 0.5) * exposurePenalty;
}

function formatSecLabel(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

async function extractFramesFromLocalVideo(
  file: File,
): Promise<DraftVideoItem> {
  const objectUrl = URL.createObjectURL(file);
  const cleanTitle = file.name.replace(/\.[^.]+$/, "");
  try {
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("decode-failed"));
      window.setTimeout(() => reject(new Error("timeout")), 4500);
    });

    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 12;
    const fractions = [0.15, 0.3, 0.45, 0.6, 0.75];
    const w = 240;
    const h = Math.max(
      135,
      Math.round((w * (video.videoHeight || 9)) / (video.videoWidth || 16)),
    );
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const frames: DraftVideoItem["frames"] = [];
    for (const f of fractions) {
      const targetTime = Math.min(dur - 0.1, Math.max(0.1, dur * f));
      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener("seeked", onSeeked);
          resolve();
        };
        video.addEventListener("seeked", onSeeked);
        video.currentTime = targetTime;
        window.setTimeout(resolve, 900);
      });
      if (ctx) {
        ctx.drawImage(video, 0, 0, w, h);
        const score = scoreCanvasSharpnessAndContrast(ctx, w, h);
        const url = canvas.toDataURL("image/jpeg", 0.78);
        frames.push({ timeLabel: formatSecLabel(targetTime), url, score });
      }
    }

    if (frames.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < frames.length; i++) {
        if (frames[i].score > frames[bestIdx].score) bestIdx = i;
      }
      return {
        id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: cleanTitle,
        duration: formatSecLabel(dur),
        frames,
        selectedFrameIndex: bestIdx,
      };
    }
  } catch {
    // Fallback cleanly if browser cannot decode local video codec
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return {
    id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: cleanTitle,
    duration: "0:18",
    frames: SAMPLE_VIDEO_CANDIDATES,
    selectedFrameIndex: 1,
  };
}

/* Focused Modal Memory Composer (Unified Photos + Videos w/ 5-frame Cover Picker + PDFs + In-bar Tags + Multi-Circle Audience) */
export function SagaMemoryComposer({
  store,
  derived,
  locale,
  actions,
  onClose,
}: Pick<WorldProps, "store" | "derived" | "locale" | "actions"> & {
  onClose: () => void;
}) {
  const fr = locale === "fr";
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(PROTOTYPE_TODAY);
  const [audienceMode, setAudienceMode] = useState<"everyone" | "circles">(
    "everyone",
  );
  const [selectedCircleIds, setSelectedCircleIds] = useState<string[]>(() =>
    store.circles.length > 0 ? [store.circles[0].id] : [],
  );
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [pickedPhotos, setPickedPhotos] = useState<MemoryPhoto[]>([]);
  const [draftVideos, setDraftVideos] = useState<DraftVideoItem[]>([]);
  const [draftPdfs, setDraftPdfs] = useState<DraftPdfItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [extractingVideo, setExtractingVideo] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const inputTitleId = useId();
  const inputDateId = useId();
  const inputNoteId = useId();
  const inputTagId = useId();

  const isPrologue =
    derived.activeEntity.kind === "pregnancy" || derived.isPreSproutRewind;

  const isDirty =
    title.trim().length > 0 ||
    note.trim().length > 0 ||
    pickedPhotos.length > 0 ||
    draftVideos.length > 0 ||
    draftPdfs.length > 0;
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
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
    // Light-dismiss on backdrop click only when form is empty/pristine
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
      if (pressedOutside && isOutside(e) && !isDirtyRef.current) {
        dialog?.close();
      }
      pressedOutside = false;
    }
    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
      if (dialog.open) dialog.close();
    };
  }, []);

  const existingFamilyTags = Array.from(
    new Set(
      store.memories
        .flatMap((m) => m.tags)
        .map((tg) => tg.trim().toLowerCase())
        .filter((tg) => tg && tg !== "prologue"),
    ),
  );

  function addTagFromInput(raw: string) {
    const cleaned = raw
      .split(",")
      .map((s) => s.trim().toLowerCase().replace(/^#/, ""))
      .filter(Boolean);
    if (cleaned.length === 0) return;
    setTags((prev) => Array.from(new Set([...prev, ...cleaned])));
    setTagInput("");
  }

  async function handleLocalFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    const addedPhotos: MemoryPhoto[] = [];
    const addedPdfs: DraftPdfItem[] = [];
    const videoFiles: File[] = [];

    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      if (file.type.startsWith("image/")) {
        addedPhotos.push({
          id: `local-${Date.now()}-${i}`,
          url: URL.createObjectURL(file),
          alt: { fr: file.name, en: file.name },
          caption: {
            fr: file.name.replace(/\.[^.]+$/, ""),
            en: file.name.replace(/\.[^.]+$/, ""),
          },
        });
      } else if (file.type.startsWith("video/")) {
        videoFiles.push(file);
      } else if (
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf")
      ) {
        const kb = Math.max(1, Math.round(file.size / 1024));
        addedPdfs.push({
          id: `pdf-${Date.now()}-${i}`,
          label: file.name,
          meta: `PDF · ${kb} Ko`,
        });
      }
    }

    if (addedPhotos.length > 0) {
      setPickedPhotos((prev) => [...prev, ...addedPhotos]);
    }
    if (addedPdfs.length > 0) {
      setDraftPdfs((prev) => [...prev, ...addedPdfs]);
    }
    if (videoFiles.length > 0) {
      setExtractingVideo(true);
      const extracted = await Promise.all(
        videoFiles.map((f) => extractFramesFromLocalVideo(f)),
      );
      setDraftVideos((prev) => [...prev, ...extracted]);
      setExtractingVideo(false);
    }
  }

  function addSamplePhoto() {
    const next = SAGA_SAMPLE_PHOTOS.find(
      (ph) => !pickedPhotos.some((p) => p.id === ph.id),
    );
    const chosen =
      next ??
      SAGA_SAMPLE_PHOTOS[pickedPhotos.length % SAGA_SAMPLE_PHOTOS.length];
    setPickedPhotos((prev) => [
      ...prev,
      { ...chosen, id: `${chosen.id}-${Date.now()}` },
    ]);
  }

  function addSampleVideo() {
    setDraftVideos((prev) => [
      ...prev,
      {
        id: `sample-vid-${Date.now()}`,
        label: fr ? "Rires au salon" : "Living room giggles",
        duration: "0:18",
        frames: SAMPLE_VIDEO_CANDIDATES,
        selectedFrameIndex: 1, // Auto-picked sharpest frame (0:06)
      },
    ]);
  }

  function addSamplePdf() {
    setDraftPdfs((prev) => [
      ...prev,
      {
        id: `sample-pdf-${Date.now()}`,
        label: fr ? "Carnet-de-sante-16-mois.pdf" : "Checkup-summary-16m.pdf",
        meta: "PDF · 310 Ko",
      },
    ]);
  }

  function toggleCircle(cid: string) {
    setAudienceMode("circles");
    setSelectedCircleIds((prev) => {
      if (prev.includes(cid)) {
        const next = prev.filter((x) => x !== cid);
        if (next.length === 0) {
          setAudienceMode("everyone");
          return [];
        }
        return next;
      }
      return [...prev, cid];
    });
  }

  const totalMediaCount =
    pickedPhotos.length + draftVideos.length + draftPdfs.length;

  return (
    <dialog
      ref={dialogRef}
      className="mc-dialog"
      aria-labelledby={titleId}
      {...({ closedby: "closerequest" } as Record<string, string>)}
    >
      <form
        className="mc-sheet"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          const finalTags = Array.from(
            new Set([
              ...tags,
              ...tagInput
                .split(",")
                .map((s) => s.trim().toLowerCase().replace(/^#/, ""))
                .filter(Boolean),
              ...(isPrologue ? ["prologue"] : []),
            ]),
          );
          const attachments: MemoryAttachment[] = [
            ...draftVideos.map((v) => {
              const cover = v.frames[v.selectedFrameIndex] ?? v.frames[0];
              return {
                id: v.id,
                kind: "video" as const,
                label: { fr: v.label, en: v.label },
                meta: v.duration,
                duration: v.duration,
                posterUrl: cover?.url ?? "/prototype-photos/leman-grass.jpg",
              };
            }),
            ...draftPdfs.map((p) => ({
              id: p.id,
              kind: "pdf" as const,
              label: { fr: p.label, en: p.label },
              meta: p.meta,
            })),
          ];

          actions.addMemory({
            characterId: derived.activeEntity.id,
            date,
            title: title.trim(),
            note: note.trim(),
            tags: finalTags,
            photos: pickedPhotos.length > 0 ? pickedPhotos : undefined,
            attachments: attachments.length > 0 ? attachments : undefined,
            audience:
              audienceMode === "everyone" || selectedCircleIds.length === 0
                ? "everyone"
                : selectedCircleIds,
            isPrologue: derived.activeEntity.kind === "pregnancy",
          });
          dialogRef.current?.close();
        }}
      >
        <header className="mc-head">
          <div>
            <h1 id={titleId} className="v2-h2">
              {fr ? "Nouveau souvenir" : "New memory"}
            </h1>
          </div>
          <button
            type="button"
            className="v2-btn-ghost"
            onClick={() => dialogRef.current?.close()}
            aria-label={fr ? "Fermer" : "Close"}
          >
            <UiIcon name="close" size={18} />
          </button>
        </header>

        <div className="mc-body">
          {/* Title + Date */}
          <div className="mc-title-row">
            <div className="v2-field mc-field-title">
              <label htmlFor={inputTitleId}>{fr ? "Titre" : "Title"}</label>
              <input
                id={inputTitleId}
                type="text"
                required
                autoFocus
                className="v2-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  fr ? "Ex. Dimanche au bord du lac" : "e.g. Sunday by the lake"
                }
              />
            </div>
            <div className="v2-field mc-field-date">
              <label htmlFor={inputDateId}>Date</label>
              <input
                id={inputDateId}
                type="date"
                className="v2-input v2-mono"
                max={PROTOTYPE_TODAY}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          {/* Story */}
          <div className="v2-field">
            <label htmlFor={inputNoteId}>
              {fr ? "Récit (optionnel)" : "Story (optional)"}
            </label>
            <textarea
              id={inputNoteId}
              className="v2-textarea"
              style={{ minHeight: 74 }}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                fr
                  ? "Quelques lignes pour s'en souvenir..."
                  : "A few lines to remember..."
              }
            />
          </div>

          {/* Unified Media Dropzone (Photos + Videos + PDFs) */}
          <div className="mc-section">
            <div className="mc-section-head">
              <span className="mc-label">
                {fr ? "Médias & pièces jointes" : "Media & attachments"}
                {totalMediaCount > 0 && (
                  <span className="v2-mono" style={{ marginLeft: 6, color: "var(--v2-accent)" }}>
                    ({totalMediaCount})
                  </span>
                )}
              </span>
              <div className="mc-sample-actions">
                <button
                  type="button"
                  className="mc-quick-add"
                  onClick={addSamplePhoto}
                >
                  <UiIcon name="image" size={13} />
                  <span>{fr ? "+ Photo" : "+ Photo"}</span>
                </button>
                <button
                  type="button"
                  className="mc-quick-add"
                  onClick={addSampleVideo}
                >
                  <UiIcon name="video" size={13} />
                  <span>{fr ? "+ Vidéo" : "+ Video"}</span>
                </button>
                <button
                  type="button"
                  className="mc-quick-add"
                  onClick={addSamplePdf}
                >
                  <UiIcon name="file" size={13} />
                  <span>+ PDF</span>
                </button>
              </div>
            </div>

            <label
              className={`mc-dropzone ${isDragging ? "is-dragging" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleLocalFiles(e.dataTransfer.files);
              }}
            >
              <input
                type="file"
                accept="image/*,video/*,application/pdf"
                multiple
                style={{ display: "none" }}
                onChange={(e) => {
                  void handleLocalFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <span className="mc-drop-icons" aria-hidden="true">
                <UiIcon name="image" size={17} />
                <UiIcon name="video" size={17} />
                <UiIcon name="file" size={17} />
              </span>
              <span className="mc-drop-text">
                {extractingVideo
                  ? fr
                    ? "Extraction des aperçus vidéo en cours..."
                    : "Extracting video cover frames..."
                  : fr
                    ? "Glisser ou choisir des photos, vidéos ou PDF"
                    : "Drop or browse photos, videos, or PDFs"}
              </span>
            </label>

            {/* Attached Photos Preview Strip */}
            {pickedPhotos.length > 0 && (
              <div className="mc-photo-strip">
                {pickedPhotos.map((ph) => (
                  <div key={ph.id} className="mc-photo-thumb">
                    <img src={ph.url} alt={t(ph.alt, locale)} />
                    <button
                      type="button"
                      className="mc-remove-x"
                      onClick={() =>
                        setPickedPhotos((prev) =>
                          prev.filter((x) => x.id !== ph.id),
                        )
                      }
                      aria-label={fr ? "Retirer cette photo" : "Remove photo"}
                    >
                      <UiIcon name="close" size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Attached Videos + 5-Frame Client-Side Cover Selector */}
            {draftVideos.map((vid) => {
              const activeFrame =
                vid.frames[vid.selectedFrameIndex] ?? vid.frames[0];
              return (
                <div key={vid.id} className="mc-video-card">
                  <div className="mc-video-top">
                    <div className="mc-video-preview">
                      <img src={activeFrame?.url} alt={vid.label} />
                      <span className="sg-video-duration-pill v2-mono">
                        <UiIcon name="play" size={9} />
                        <span>{vid.duration}</span>
                      </span>
                    </div>
                    <div className="mc-video-info">
                      <div className="mc-video-title-row">
                        <strong style={{ fontSize: "0.88rem" }}>
                          {vid.label}
                        </strong>
                        <button
                          type="button"
                          className="v2-btn-ghost"
                          style={{ minHeight: 28, minWidth: 28, padding: 0 }}
                          onClick={() =>
                            setDraftVideos((prev) =>
                              prev.filter((x) => x.id !== vid.id),
                            )
                          }
                          aria-label={fr ? "Retirer cette vidéo" : "Remove video"}
                        >
                          <UiIcon name="close" size={14} />
                        </button>
                      </div>
                      <span className="mc-video-hint">
                        {fr
                          ? "Choisir l'image de couverture (miniature générée à l'upload) :"
                          : "Pick cover thumbnail (extracted at upload):"}
                      </span>
                      <div className="mc-frame-strip">
                        {vid.frames.map((frame, fIdx) => (
                          <button
                            key={`${vid.id}-f-${fIdx}`}
                            type="button"
                            aria-pressed={vid.selectedFrameIndex === fIdx}
                            className={`mc-frame-btn ${vid.selectedFrameIndex === fIdx ? "is-selected" : ""}`}
                            onClick={() =>
                              setDraftVideos((prev) =>
                                prev.map((x) =>
                                  x.id === vid.id
                                    ? { ...x, selectedFrameIndex: fIdx }
                                    : x,
                                ),
                              )
                            }
                            title={`${fr ? "Image à" : "Frame at"} ${frame.timeLabel}`}
                          >
                            <img src={frame.url} alt="" />
                            <span className="mc-frame-ts v2-mono">
                              {frame.timeLabel}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Attached PDF Pills */}
            {draftPdfs.length > 0 && (
              <div className="sa-attach-list">
                {draftPdfs.map((pdf) => (
                  <span key={pdf.id} className="sa-attach-chip">
                    <UiIcon name="file" size={14} />
                    <span>{pdf.label}</span>
                    <span className="v2-mono sa-attach-meta">{pdf.meta}</span>
                    <button
                      type="button"
                      className="mc-chip-x"
                      onClick={() =>
                        setDraftPdfs((prev) =>
                          prev.filter((x) => x.id !== pdf.id),
                        )
                      }
                      aria-label={fr ? "Retirer ce PDF" : "Remove PDF"}
                    >
                      <UiIcon name="close" size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Inline Token-Input Tags */}
          <div className="mc-section">
            <label htmlFor={inputTagId} className="mc-label">
              {fr ? "Tags (optionnel)" : "Tags (optional)"}
            </label>
            <div className="mc-tag-box">
              {tags.map((tg) => (
                <button
                  key={tg}
                  type="button"
                  className="sf-inbar-chip"
                  onClick={() =>
                    setTags((prev) => prev.filter((x) => x !== tg))
                  }
                >
                  <span>#{tg}</span>
                  <UiIcon name="close" size={11} />
                </button>
              ))}
              <input
                id={inputTagId}
                type="text"
                className="sf-v3-input"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTagFromInput(tagInput);
                  } else if (
                    e.key === "Backspace" &&
                    tagInput === "" &&
                    tags.length > 0
                  ) {
                    setTags((prev) => prev.slice(0, -1));
                  }
                }}
                placeholder={
                  tags.length > 0
                    ? fr
                      ? "Ajouter un tag..."
                      : "Add tag..."
                    : fr
                      ? "vacances, famille, rire (Entrée pour valider)"
                      : "summer, family, laugh (Enter to add)"
                }
              />
            </div>

            {existingFamilyTags.filter((tg) => !tags.includes(tg)).length > 0 && (
              <div className="mc-tag-suggestions">
                {existingFamilyTags
                  .filter((tg) => !tags.includes(tg))
                  .slice(0, 7)
                  .map((tg) => (
                    <button
                      key={tg}
                      type="button"
                      className="v2-tag-pill"
                      onClick={() =>
                        setTags((prev) => Array.from(new Set([...prev, tg])))
                      }
                    >
                      + #{tg}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Multi-Circle Audience Picker */}
          <div className="mc-section">
            <span className="mc-label">
              {fr ? "Qui peut voir ce souvenir ?" : "Who can see this memory?"}
            </span>
            <div className="mc-audience-row">
              <button
                type="button"
                aria-pressed={audienceMode === "everyone"}
                className={`v2-chip ${audienceMode === "everyone" ? "is-active" : ""}`}
                onClick={() => setAudienceMode("everyone")}
              >
                {fr ? "Toute la famille" : "Everyone in the Family"}
              </button>
              {store.circles.map((c) => {
                const active =
                  audienceMode === "circles" &&
                  selectedCircleIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    className={`v2-chip ${active ? "is-active" : ""}`}
                    onClick={() => toggleCircle(c.id)}
                    title={formatCircleWithMembers(store, c.id)}
                  >
                    <span>{c.name}</span>
                    <span className="v2-mono" style={{ fontSize: "0.72rem", opacity: 0.78 }}>
                      ({c.memberIds.length})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <footer className="mc-foot">
          <button
            type="button"
            className="v2-btn-secondary"
            onClick={() => dialogRef.current?.close()}
          >
            {fr ? "Annuler" : "Cancel"}
          </button>
          <button
            type="submit"
            className="v2-btn-primary"
            disabled={!title.trim() || extractingVideo}
          >
            {fr ? "Publier dans la Saga" : "Publish to Saga"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

/* Shared Interactive Lightbox (Photos & Videos) */
function parseDurationSeconds(dur?: string): number {
  if (!dur) return 12;
  const parts = dur.split(":").map(Number);
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return Math.max(1, parts[0] * 60 + parts[1]);
  }
  return 12;
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function SagaPhotoLightbox({
  lightbox,
  locale,
  onChange,
  onClose,
}: {
  lightbox: SagaLightboxState | null;
  locale: Locale;
  onChange: (next: SagaLightboxState) => void;
  onClose: () => void;
}) {
  const fr = locale === "fr";
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);

  const currentItem = lightbox ? lightbox.items[lightbox.index] : null;
  const totalSec = parseDurationSeconds(currentItem?.duration);
  const isOpen = Boolean(lightbox && currentItem);

  useEffect(() => {
    setPlaying(false);
    setElapsed(0);
  }, [lightbox?.index, lightbox?.entryTitle]);

  useEffect(() => {
    activeThumbRef.current?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [lightbox?.index]);

  useEffect(() => {
    if (!playing || currentItem?.kind !== "video") return;
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 0.25 >= totalSec) {
          setPlaying(false);
          return 0;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [playing, currentItem?.kind, totalSec]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    function handleClose() {
      if (!dialog?.open) {
        onCloseRef.current();
      }
    }
    dialog.addEventListener("close", handleClose);

    // Fallback for browsers without native <dialog closedby="any"> (e.g. Safari)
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
    };
  }, []);

  useEffect(() => {
    if (!lightbox) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") {
        onChange({
          ...lightbox!,
          index: (lightbox!.index + 1) % lightbox!.items.length,
        });
      }
      if (e.key === "ArrowLeft") {
        onChange({
          ...lightbox!,
          index:
            (lightbox!.index - 1 + lightbox!.items.length) %
            lightbox!.items.length,
        });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, onChange]);

  const pct = Math.min(100, (elapsed / totalSec) * 100);

  function goPrev() {
    if (!lightbox || lightbox.items.length <= 1) return;
    onChange({
      ...lightbox,
      index: (lightbox.index - 1 + lightbox.items.length) % lightbox.items.length,
    });
  }

  function goNext() {
    if (!lightbox || lightbox.items.length <= 1) return;
    onChange({
      ...lightbox,
      index: (lightbox.index + 1) % lightbox.items.length,
    });
  }

  return (
    <dialog
      ref={dialogRef}
      className="v2-lightbox-dialog"
      aria-label={lightbox?.entryTitle ?? (fr ? "Visionneuse" : "Gallery viewer")}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      {lightbox && currentItem && (
        <div className="v2-lightbox">
          <div className="v2-lightbox-top">
            <div className="v2-lightbox-meta">
              <strong className="v2-lightbox-title">{lightbox.entryTitle}</strong>
              <span
                className="v2-mono"
                style={{ display: "block", fontSize: "0.78rem", color: "#cbd5e1" }}
              >
                {lightbox.entryDate}
                {lightbox.authorLabel ? ` · ${lightbox.authorLabel}` : ""} ·{" "}
                {lightbox.index + 1} / {lightbox.items.length}
                {currentItem.kind === "video" && currentItem.duration
                  ? ` · ${fr ? "Vidéo" : "Video"} ${currentItem.duration}`
                  : ""}
              </span>
            </div>
            <button
              type="button"
              className="v2-btn-secondary v2-lightbox-close"
              onClick={() => dialogRef.current?.close()}
              aria-label={fr ? "Fermer la visionneuse" : "Close gallery"}
            >
              <UiIcon name="close" size={18} />
            </button>
          </div>

          <div
            className="v2-lightbox-stage"
            onPointerDown={(e) => {
              if (lightbox.items.length <= 1) return;
              if ((e.target as HTMLElement).closest("button")) return;
              swipeStartRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              const start = swipeStartRef.current;
              swipeStartRef.current = null;
              if (!start) return;
              const dx = e.clientX - start.x;
              const dy = e.clientY - start.y;
              if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                if (dx < 0) goNext();
                else goPrev();
              }
            }}
            onPointerCancel={() => {
              swipeStartRef.current = null;
            }}
          >
            {lightbox.items.length > 1 && (
              <button
                type="button"
                className="v2-lightbox-nav is-prev"
                aria-label={fr ? "Média précédent" : "Previous media"}
                onClick={goPrev}
              >
                <UiIcon name="chevron-left" size={20} />
              </button>
            )}

            {currentItem.kind === "video" ? (
              <div className="v2-lightbox-video-stage">
                <img
                  className={`v2-lightbox-img ${playing ? "is-playing-preview" : ""}`}
                  src={currentItem.url}
                  alt={t(currentItem.alt, locale)}
                  onClick={() => setPlaying((p) => !p)}
                />
                {!playing && (
                  <button
                    type="button"
                    className="v2-video-play-center"
                    onClick={() => setPlaying(true)}
                    aria-label={fr ? "Lire l'aperçu vidéo" : "Play video preview"}
                  >
                    <UiIcon name="play" size={24} />
                  </button>
                )}
                <div className="v2-video-controls">
                  <button
                    type="button"
                    className="v2-video-ctl-btn"
                    onClick={() => setPlaying((p) => !p)}
                    aria-label={
                      playing ? (fr ? "Pause" : "Pause") : fr ? "Lecture" : "Play"
                    }
                  >
                    {playing ? (
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 16 16"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <rect x="3" y="2.5" width="3.5" height="11" rx="1" />
                        <rect x="9.5" y="2.5" width="3.5" height="11" rx="1" />
                      </svg>
                    ) : (
                      <UiIcon name="play" size={14} />
                    )}
                  </button>
                  <div className="v2-video-scrub" aria-hidden="true">
                    <div
                      className="v2-video-scrub-fill"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="v2-mono v2-video-time">
                    {formatSeconds(elapsed)} /{" "}
                    {currentItem.duration ?? formatSeconds(totalSec)}
                  </span>
                </div>
              </div>
            ) : (
              <img
                className="v2-lightbox-img"
                src={currentItem.url}
                alt={t(currentItem.alt, locale)}
              />
            )}

            {lightbox.items.length > 1 && (
              <button
                type="button"
                className="v2-lightbox-nav is-next"
                aria-label={fr ? "Média suivant" : "Next media"}
                onClick={goNext}
              >
                <UiIcon name="chevron-right" size={20} />
              </button>
            )}
          </div>

          {currentItem.caption && (
            <p className="v2-lightbox-foot">{t(currentItem.caption, locale)}</p>
          )}

          {lightbox.items.length > 1 && (
            <div
              className="v2-lightbox-thumbs"
              role="group"
              aria-label={fr ? "Miniatures de l'album" : "Album thumbnails"}
            >
              {lightbox.items.map((item, idx) => (
                <button
                  key={item.id}
                  ref={idx === lightbox.index ? activeThumbRef : null}
                  type="button"
                  aria-pressed={idx === lightbox.index}
                  className={`v2-lightbox-thumb ${idx === lightbox.index ? "is-active" : ""}`}
                  onClick={() => onChange({ ...lightbox, index: idx })}
                  aria-label={`${idx + 1} / ${lightbox.items.length}`}
                >
                  <img src={item.url} alt="" width={54} height={42} loading="lazy" />
                  {item.kind === "video" && (
                    <span className="v2-thumb-vid-badge" aria-hidden="true">
                      <UiIcon name="play" size={9} />
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}

export function formatEntryDateShort(entry: SagaEntry, locale: Locale): string {
  return entry.undatedLabel ?? formatShortDate(entry.date, locale);
}
