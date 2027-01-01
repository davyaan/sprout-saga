// Unified iterative prototype V2 for minipo.ch (#24):
// Saga-first photo galleries, 4 live switchable accent palettes (Dark + Pure-White Light),
// togglable Rewind, discreet Family/Settings drawer, rebuilt Topological Constellations, and mobile PWA nav.

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ACTION_SPECS,
  BADGE_TIER_LABELS,
  BADGE_TIERS,
  BADGE_TRACKS,
  milestones,
  t,
} from "./catalogs";
import {
  computeAgesAtDate,
  createInitialPrototypeStore,
  daysBetween,
  deriveCharacterView,
  getEffectiveViewerContext,
  PROTOTYPE_TODAY,
  type PrototypeStore,
} from "./mockState";
import type { PrototypeActions, WorldProps } from "./shared/protoActions";
import { getQuickCareDefaults, MAX_EXPECTED_BABIES } from "./shared/prototypeHelpers";
import type {
  AccentPalette,
  Locale,
  ResolvedTheme,
  SagaDefaultView,
  ScreenKey,
  ThemePreference,
  ToastNotice,
} from "./types";
import { UnifiedApp } from "./v2/UnifiedApp";

function detectAutoNight(): ResolvedTheme {
  if (typeof window === "undefined") return "dark";
  const hour = new Date().getHours();
  const isQuietNightHour = hour >= 22 || hour < 8;
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  return isQuietNightHour || prefersDark ? "dark" : "light";
}

const VALID_PALETTES: readonly AccentPalette[] = [
  "emerald",
  "celestial",
  "lavender",
  "monochrome",
];

export function PrototypeScreensPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawScreen = searchParams.get("screen") as ScreenKey | null;
  const validScreens: readonly ScreenKey[] = [
    "saga",
    "tree",
    "sheet",
    "care",
    "catchup",
    "prologue",
    "inbox",
    "settings",
    "invites",
    "admin",
    "family",
  ];
  // Saga is now the focal default home screen!
  const screen: ScreenKey =
    rawScreen && validScreens.includes(rawScreen) ? rawScreen : "saga";

  const locale: Locale = searchParams.get("lang") === "en" ? "en" : "fr";

  const paramTheme = searchParams.get("theme");
  const [storedThemePref, setStoredThemePref] = useState<ThemePreference>(() => {
    if (typeof window === "undefined") return "auto";
    const saved = window.localStorage.getItem("minipoch-proto-theme");
    return saved === "dark" || saved === "light" || saved === "auto"
      ? saved
      : "auto";
  });

  const themePref: ThemePreference =
    paramTheme === "dark" || paramTheme === "light" || paramTheme === "auto"
      ? paramTheme
      : storedThemePref;

  const paramPalette = searchParams.get("palette") as AccentPalette | null;
  const [storedPalette, setStoredPalette] = useState<AccentPalette>(() => {
    if (typeof window === "undefined") return "lavender";
    const saved = window.localStorage.getItem(
      "minipoch-proto-palette",
    ) as AccentPalette | null;
    return saved && VALID_PALETTES.includes(saved) ? saved : "lavender";
  });

  const palette: AccentPalette =
    paramPalette && VALID_PALETTES.includes(paramPalette)
      ? paramPalette
      : storedPalette;

  const [autoResolved, setAutoResolved] = useState<ResolvedTheme>(
    detectAutoNight,
  );

  const [store, setStore] = useState<PrototypeStore>(() => {
    const initial = createInitialPrototypeStore();
    const paramChar = searchParams.get("char");
    const paramRewind = searchParams.get("rewind");
    const paramPreviewAs = searchParams.get("previewAs");
    let savedDefaultViews: Record<string, SagaDefaultView> = {};
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("minipoch-proto-saga-defaults");
        if (raw) savedDefaultViews = JSON.parse(raw) as Record<string, SagaDefaultView>;
      } catch {
        // ignore malformed localStorage
      }
    }
    const validPreview =
      paramPreviewAs &&
      initial.members.some(
        (m) =>
          m.id === paramPreviewAs &&
          m.status === "active" &&
          m.id !== initial.currentViewerMembershipId,
      )
        ? paramPreviewAs
        : null;
    return {
      ...initial,
      previewAsMembershipId: validPreview,
      sagaDefaultViewByMember: savedDefaultViews,
      activeCharacterId:
        paramChar &&
        (initial.children.some((c) => c.id === paramChar) ||
          initial.pregnancies.some((p) => p.id === paramChar))
          ? paramChar
          : initial.activeCharacterId,
      rewindDate:
        paramRewind && /^\d{4}-\d{2}-\d{2}$/.test(paramRewind)
          ? paramRewind
          : initial.rewindDate,
    };
  });

  const [toast, setToast] = useState<ToastNotice | null>(null);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const listener = () => setAutoResolved(detectAutoNight());
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  const resolvedTheme: ResolvedTheme =
    themePref === "auto" ? autoResolved : themePref;

  useEffect(() => {
    const root = document.documentElement;
    const prevScheme = root.style.colorScheme;
    const prevThemeAttr = root.dataset.v2Theme;
    const prevLang = root.lang;
    const prevTitle = document.title;

    root.style.colorScheme = resolvedTheme;
    root.dataset.v2Theme = resolvedTheme;
    root.lang = locale;

    const screenTitles: Record<ScreenKey, { fr: string; en: string }> = {
      saga: { fr: "Saga", en: "Saga" },
      tree: { fr: "Constellations", en: "Constellations" },
      sheet: { fr: "Fiche", en: "Character sheet" },
      care: { fr: "Soins & Badges", en: "Care & Badges" },
      catchup: { fr: "Rattrapage", en: "Catch-up" },
      prologue: { fr: "Prologue", en: "Prologue" },
      inbox: { fr: "Boîte de réception", en: "Inbox" },
      settings: { fr: "Paramètres", en: "Settings" },
      invites: { fr: "Invitations", en: "Invites" },
      admin: { fr: "Administration", en: "Administration" },
      family: { fr: "Administration", en: "Administration" },
    };
    document.title = `${screenTitles[screen][locale]} — minipo.ch`;

    const themeColor = resolvedTheme === "dark" ? "#121b2d" : "#ffffff";
    let dynamicMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"][data-v2-dynamic="true"]',
    );
    if (!dynamicMeta) {
      dynamicMeta = document.createElement("meta");
      dynamicMeta.name = "theme-color";
      dynamicMeta.dataset.v2Dynamic = "true";
      document.head.appendChild(dynamicMeta);
    }
    dynamicMeta.content = themeColor;

    return () => {
      root.style.colorScheme = prevScheme;
      if (prevThemeAttr === undefined) {
        delete root.dataset.v2Theme;
      } else {
        root.dataset.v2Theme = prevThemeAttr;
      }
      root.lang = prevLang;
      document.title = prevTitle;
    };
  }, [resolvedTheme, locale, screen]);

  useEffect(() => {
    document.documentElement.dataset.protoTheme = resolvedTheme;
    return () => {
      delete document.documentElement.dataset.protoTheme;
    };
  }, [resolvedTheme]);

  function showToast(notice: Omit<ToastNotice, "id">) {
    setToast({ id: `toast-${Date.now()}`, ...notice });
  }

  function handleLocaleChange(nextLocale: Locale) {
    const next = new URLSearchParams(searchParams);
    next.set("lang", nextLocale);
    setSearchParams(next, { replace: true });
  }

  function handleThemePrefChange(nextPref: ThemePreference) {
    setStoredThemePref(nextPref);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("minipoch-proto-theme", nextPref);
    }
    if (searchParams.has("theme")) {
      const next = new URLSearchParams(searchParams);
      next.delete("theme");
      setSearchParams(next, { replace: true });
    }
  }

  function handlePaletteChange(nextPal: AccentPalette) {
    setStoredPalette(nextPal);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("minipoch-proto-palette", nextPal);
    }
    const next = new URLSearchParams(searchParams);
    next.set("palette", nextPal);
    setSearchParams(next, { replace: true });
  }

  const derived = useMemo(
    () => deriveCharacterView(store, locale),
    [store, locale],
  );

  function navigateScreen(nextScreen: ScreenKey) {
    const next = new URLSearchParams(searchParams);
    next.set("screen", nextScreen);
    setSearchParams(next, { replace: true });
  }

  function syncUrlParam(key: string, value: string | null) {
    const next = new URLSearchParams(searchParams);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  }

  function logCareActionInternal(input: {
    kind: "diaper" | "feed" | "bath" | "medicine";
    localDate: string;
    localHour: number;
    diaperSubtype?: "wet" | "dirty" | "both";
    feedSubtype?: "breast" | "bottle" | "solids";
    amountMl?: number;
    medicineName?: string;
    dose?: string;
    note?: string;
  }) {
    const childId =
      store.children.find((c) => c.id === store.activeCharacterId)?.id ??
      store.children[0].id;
    const isBackfilled = daysBetween(input.localDate, PROTOTYPE_TODAY) > 7;
    const me = store.currentViewerMembershipId;
    const newId = `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const isNightHour = input.localHour >= 0 && input.localHour < 5;

    let unlockedBadgeText: string | null = null;

    setStore((prev) => {
      const nextAction = {
        id: newId,
        childId,
        kind: input.kind,
        occurredAtIso: `${input.localDate}T${String(input.localHour).padStart(2, "0")}:15:00Z`,
        localDate: input.localDate,
        localHour: input.localHour,
        diaperSubtype: input.diaperSubtype,
        feedSubtype: input.feedSubtype,
        amountMl: input.amountMl,
        medicineName: input.medicineName,
        dose: input.dose,
        note: input.note,
        authorMembershipId: me,
        backfilled: isBackfilled,
      };

      if (isBackfilled) {
        return {
          ...prev,
          careActions: [nextAction, ...prev.careActions],
        };
      }

      const prevCounts = prev.baseActionCounts[me] ?? {
        diaper: 0,
        feed: 0,
        bath: 0,
        medicine: 0,
        night_shift: 0,
        active_days: 1,
      };
      const updatedCounts = {
        ...prevCounts,
        [input.kind]: prevCounts[input.kind] + 1,
        night_shift: isNightHour
          ? prevCounts.night_shift + 1
          : prevCounts.night_shift,
      };

      const trackKeyMap = {
        diaper: "diapers",
        feed: "feeds",
        bath: "baths",
        medicine: "medicine",
      } as const;
      const trackKey = trackKeyMap[input.kind];
      const trackSpec = BADGE_TRACKS.find((tr) => tr.key === trackKey)!;
      const newVal = updatedCounts[input.kind];

      const nextEarned = [...prev.earnedBadges];
      const nextNotifs = [...prev.notifications];

      trackSpec.thresholds.forEach((th, idx) => {
        const tier = BADGE_TIERS[idx];
        const already = nextEarned.some(
          (eb) =>
            eb.membershipId === me &&
            eb.badgeKey === trackKey &&
            eb.tier === tier,
        );
        if (newVal >= th && !already) {
          nextEarned.push({
            id: `eb-live-${Date.now()}-${tier}`,
            membershipId: me,
            badgeKey: trackKey,
            tier,
            earnedAt: input.localDate,
            characterId: childId,
          });
          unlockedBadgeText = `${t(trackSpec.title, locale)} · ${t(BADGE_TIER_LABELS[tier], locale)}`;
          nextNotifs.unshift({
            id: `notif-live-${Date.now()}`,
            category: "my_badges",
            title: {
              fr: `Nouveau Badge : ${t(trackSpec.title, "fr")} · ${t(BADGE_TIER_LABELS[tier], "fr")}`,
              en: `New Badge: ${t(trackSpec.title, "en")} · ${t(BADGE_TIER_LABELS[tier], "en")}`,
            },
            body: {
              fr: `Palier ${th} atteint en direct au sein de la Famille.`,
              en: `Threshold ${th} reached live across the Family.`,
            },
            createdAtLabel: { fr: "À l'instant", en: "Just now" },
            date: input.localDate,
            unread: true,
            characterId: childId,
          });
        }
      });

      return {
        ...prev,
        careActions: [nextAction, ...prev.careActions],
        baseActionCounts: {
          ...prev.baseActionCounts,
          [me]: updatedCounts,
        },
        earnedBadges: nextEarned,
        notifications: nextNotifs,
      };
    });

    const spec = ACTION_SPECS.find((s) => s.kind === input.kind);
    const label = spec ? t(spec.label, locale) : input.kind;
    showToast({
      tone: "success",
      message: unlockedBadgeText
        ? locale === "fr"
          ? `${label} enregistré · Nouveau Badge : ${unlockedBadgeText} !`
          : `${label} logged · New Badge: ${unlockedBadgeText}!`
        : locale === "fr"
          ? `${label} enregistré (${String(input.localHour).padStart(2, "0")}h15)`
          : `${label} logged (${String(input.localHour).padStart(2, "0")}:15)`,
      undoLabel: locale === "fr" ? "Annuler" : "Undo",
      onUndo: () => {
        actions.softDeleteCareAction(newId);
        setToast(null);
      },
    });
    return newId;
  }

  const actions: PrototypeActions = {
    setActiveCharacter(id) {
      setStore((prev) => ({ ...prev, activeCharacterId: id }));
      syncUrlParam("char", id);
    },

    setRewindDate(isoDate) {
      setStore((prev) => ({ ...prev, rewindDate: isoDate }));
      syncUrlParam("rewind", isoDate === PROTOTYPE_TODAY ? null : isoDate);
    },

    navigateScreen,

    logQuickCare(kind) {
      const defaults = getQuickCareDefaults(kind);
      return logCareActionInternal({ kind, ...defaults });
    },

    logCareAction: logCareActionInternal,

    updateCareAction(id, patch) {
      setStore((prev) => ({
        ...prev,
        careActions: prev.careActions.map((a) => {
          if (a.id !== id) return a;
          const nextDate = patch.localDate ?? a.localDate;
          const nextHour = patch.localHour ?? a.localHour;
          return {
            ...a,
            ...patch,
            localDate: nextDate,
            localHour: nextHour,
            occurredAtIso: `${nextDate}T${String(nextHour).padStart(2, "0")}:15:00Z`,
          };
        }),
      }));
      showToast({
        tone: "success",
        message: locale === "fr" ? "Soin mis à jour." : "Care entry updated.",
      });
    },

    softDeleteCareAction(id) {
      const target = store.careActions.find((a) => a.id === id);
      if (!target || target.softDeleted) return;

      setStore((prev) => {
        const nextActions = prev.careActions.map((a) =>
          a.id === id ? { ...a, softDeleted: true } : a,
        );
        if (target.backfilled) return { ...prev, careActions: nextActions };
        const me = target.authorMembershipId;
        const curr = prev.baseActionCounts[me];
        if (!curr) return { ...prev, careActions: nextActions };
        const isNight = target.localHour >= 0 && target.localHour < 5;
        return {
          ...prev,
          careActions: nextActions,
          baseActionCounts: {
            ...prev.baseActionCounts,
            [me]: {
              ...curr,
              [target.kind]: Math.max(0, curr[target.kind] - 1),
              night_shift: isNight
                ? Math.max(0, curr.night_shift - 1)
                : curr.night_shift,
            },
          },
        };
      });

      showToast({
        message: locale === "fr" ? "Soin retiré." : "Care action removed.",
        undoLabel: locale === "fr" ? "Rétablir" : "Restore",
        onUndo: () => {
          setStore((prev) => {
            const nextActions = prev.careActions.map((a) =>
              a.id === id ? { ...a, softDeleted: false } : a,
            );
            if (target.backfilled) return { ...prev, careActions: nextActions };
            const me = target.authorMembershipId;
            const curr = prev.baseActionCounts[me];
            if (!curr) return { ...prev, careActions: nextActions };
            const isNight = target.localHour >= 0 && target.localHour < 5;
            return {
              ...prev,
              careActions: nextActions,
              baseActionCounts: {
                ...prev.baseActionCounts,
                [me]: {
                  ...curr,
                  [target.kind]: curr[target.kind] + 1,
                  night_shift: isNight
                    ? curr.night_shift + 1
                    : curr.night_shift,
                },
              },
            };
          });
          setToast(null);
        },
      });
    },

    unlockMilestone(input) {
      const childId =
        store.children.find((c) => c.id === store.activeCharacterId)?.id ??
        store.children[0].id;
      const isBackfilled =
        Boolean(input.fromCatchUp) ||
        input.precision === "unknown" ||
        (input.date ? daysBetween(input.date, PROTOTYPE_TODAY) > 7 : true);
      const ms = milestones.find((m) => m.key === input.milestoneKey);
      const previousUnlock = store.unlocks.find(
        (u) => u.childId === childId && u.milestoneKey === input.milestoneKey,
      );

      setStore((prev) => {
        const filtered = prev.unlocks.filter(
          (u) =>
            !(u.childId === childId && u.milestoneKey === input.milestoneKey),
        );
        const nextUnlocks = [
          ...filtered,
          {
            id: `un-${Date.now()}`,
            childId,
            milestoneKey: input.milestoneKey,
            date: input.date,
            precision: input.precision,
            unlockedByMembershipId: prev.currentViewerMembershipId,
            backfilled: isBackfilled,
            note: input.note,
          },
        ];

        const nextNotifs = [...prev.notifications];
        if (!isBackfilled && ms && !previousUnlock) {
          nextNotifs.unshift({
            id: `notif-un-${Date.now()}`,
            category: "family_moments",
            title: {
              fr: `Nouveau jalon débloqué : ${ms.title.fr}`,
              en: `Milestone unlocked: ${ms.title.en}`,
            },
            body: { fr: ms.flavor.fr, en: ms.flavor.en },
            createdAtLabel: { fr: "À l'instant", en: "Just now" },
            date: input.date ?? PROTOTYPE_TODAY,
            unread: true,
            heldByQuietHours: prev.notificationPrefs.quietHoursEnabled,
            characterId: childId,
          });
        }
        return { ...prev, unlocks: nextUnlocks, notifications: nextNotifs };
      });

      if (ms) {
        showToast({
          tone: "success",
          message:
            locale === "fr"
              ? `« ${t(ms.title, locale)} » enregistré.`
              : `'${t(ms.title, locale)}' saved.`,
          undoLabel: locale === "fr" ? "Annuler" : "Undo",
          onUndo: () => {
            setStore((prev) => {
              const without = prev.unlocks.filter(
                (u) =>
                  !(
                    u.childId === childId &&
                    u.milestoneKey === input.milestoneKey
                  ),
              );
              return {
                ...prev,
                unlocks: previousUnlock
                  ? [...without, previousUnlock]
                  : without,
              };
            });
            setToast(null);
          },
        });
      }
    },

    removeMilestoneUnlock(milestoneKey) {
      const childId =
        store.children.find((c) => c.id === store.activeCharacterId)?.id ??
        store.children[0].id;
      const existing = store.unlocks.find(
        (u) => u.childId === childId && u.milestoneKey === milestoneKey,
      );
      if (!existing) return;
      const ms = milestones.find((m) => m.key === milestoneKey);

      setStore((prev) => ({
        ...prev,
        unlocks: prev.unlocks.filter((u) => u.id !== existing.id),
      }));

      showToast({
        message:
          locale === "fr"
            ? `Déblocage retiré : « ${ms ? t(ms.title, locale) : milestoneKey} ».`
            : `Unlock removed: '${ms ? t(ms.title, locale) : milestoneKey}'.`,
        undoLabel: locale === "fr" ? "Rétablir" : "Restore",
        onUndo: () => {
          setStore((prev) => ({ ...prev, unlocks: [...prev.unlocks, existing] }));
          setToast(null);
        },
      });
    },

    dismissCatchUpMilestone(milestoneKey) {
      const child =
        store.children.find((c) => c.id === store.activeCharacterId) ??
        store.children[0];
      const ages = computeAgesAtDate(child, store.rewindDate);
      const ms = milestones.find((m) => m.key === milestoneKey);

      setStore((prev) => ({
        ...prev,
        catchUpDismissals: [
          ...prev.catchUpDismissals,
          {
            childId: child.id,
            milestoneKey,
            dismissedAtAgeMonths: ages.correctedMonths,
            expiresAtAgeMonths: ages.correctedMonths + 3,
          },
        ],
      }));

      showToast({
        message:
          locale === "fr"
            ? `« ${ms ? t(ms.title, locale) : milestoneKey} » mis de côté.`
            : `'${ms ? t(ms.title, locale) : milestoneKey}' tucked away.`,
        undoLabel: locale === "fr" ? "Annuler" : "Undo",
        onUndo: () => {
          actions.undoCatchUpDismissal(milestoneKey);
          setToast(null);
        },
      });
    },

    undoCatchUpDismissal(milestoneKey) {
      const childId =
        store.children.find((c) => c.id === store.activeCharacterId)?.id ??
        store.children[0].id;
      setStore((prev) => ({
        ...prev,
        catchUpDismissals: prev.catchUpDismissals.filter(
          (d) => !(d.childId === childId && d.milestoneKey === milestoneKey),
        ),
      }));
    },

    addMeasurementBatch(entries) {
      const childId =
        store.children.find((c) => c.id === store.activeCharacterId)?.id ??
        store.children[0].id;
      const addedIds: string[] = [];
      const created = entries.map((e, idx) => {
        const id = `ms-${Date.now()}-${idx}`;
        addedIds.push(id);
        return {
          id,
          childId,
          kind: e.kind,
          date: e.date,
          numericValue: e.numericValue,
          stepValue: e.stepValue,
          posture: e.posture,
          note: e.note,
          authorMembershipId: store.currentViewerMembershipId,
          backfilled:
            Boolean(e.fromCatchUp) ||
            daysBetween(e.date, PROTOTYPE_TODAY) > 7,
        };
      });

      setStore((prev) => ({
        ...prev,
        measurements: [...prev.measurements, ...created],
      }));

      showToast({
        tone: "success",
        message:
          locale === "fr"
            ? "Mesure enregistrée."
            : "Measurement saved.",
        undoLabel: locale === "fr" ? "Annuler" : "Undo",
        onUndo: () => {
          setStore((prev) => ({
            ...prev,
            measurements: prev.measurements.map((m) =>
              addedIds.includes(m.id) ? { ...m, softDeleted: true } : m,
            ),
          }));
          setToast(null);
        },
      });
    },

    softDeleteMeasurement(measurementId) {
      setStore((prev) => ({
        ...prev,
        measurements: prev.measurements.map((m) =>
          m.id === measurementId ? { ...m, softDeleted: true } : m,
        ),
      }));
      showToast({
        message: locale === "fr" ? "Mesure retirée." : "Measurement removed.",
        undoLabel: locale === "fr" ? "Rétablir" : "Restore",
        onUndo: () => {
          setStore((prev) => ({
            ...prev,
            measurements: prev.measurements.map((m) =>
              m.id === measurementId ? { ...m, softDeleted: false } : m,
            ),
          }));
          setToast(null);
        },
      });
    },

    addMemory(input) {
      const memId = `mem-${Date.now()}`;
      setStore((prev) => ({
        ...prev,
        memories: [
          ...prev.memories,
          {
            id: memId,
            characterId: input.characterId,
            date: input.date,
            title: input.title,
            note: input.note,
            tags: input.tags,
            photos: input.photos,
            attachments: input.attachments,
            audience: input.audience,
            authorMembershipId: prev.currentViewerMembershipId,
            isPrologue: input.isPrologue,
            backfilled:
              Boolean(input.backfilled) ||
              daysBetween(input.date, PROTOTYPE_TODAY) > 7,
          },
        ],
      }));
      showToast({
        tone: "success",
        message:
          locale === "fr"
            ? `Souvenir « ${input.title} » ajouté à la Saga.`
            : `Memory '${input.title}' added to the Saga.`,
        undoLabel: locale === "fr" ? "Annuler" : "Undo",
        onUndo: () => {
          setStore((prev) => ({
            ...prev,
            memories: prev.memories.filter((m) => m.id !== memId),
          }));
          setToast(null);
        },
      });
    },

    updateMemory(memoryId, patch) {
      setStore((prev) => ({
        ...prev,
        memories: prev.memories.map((m) =>
          m.id === memoryId ? { ...m, ...patch } : m,
        ),
      }));
      showToast({
        tone: "success",
        message: locale === "fr" ? "Souvenir mis à jour." : "Memory updated.",
      });
    },

    deleteMemory(memoryId) {
      const existing = store.memories.find((m) => m.id === memoryId);
      if (!existing) return;
      setStore((prev) => ({
        ...prev,
        memories: prev.memories.filter((m) => m.id !== memoryId),
      }));
      showToast({
        message:
          locale === "fr"
            ? `Souvenir « ${existing.title} » supprimé.`
            : `Memory '${existing.title}' deleted.`,
        undoLabel: locale === "fr" ? "Rétablir" : "Restore",
        onUndo: () => {
          setStore((prev) => ({ ...prev, memories: [...prev.memories, existing] }));
          setToast(null);
        },
      });
    },

    updatePregnancyExpectedCount(pregnancyId, count) {
      const safe = Math.max(1, Math.min(MAX_EXPECTED_BABIES, count));
      setStore((prev) => ({
        ...prev,
        pregnancies: prev.pregnancies.map((p) => {
          if (p.id !== pregnancyId) return p;
          const babies = Array.from({ length: safe }, (_, idx) => {
            return (
              p.babies[idx] ?? {
                slotIndex: idx,
                nickname: `Pousse #${idx + 1}`,
                sex: "unrevealed",
              }
            );
          });
          return { ...p, expectedCount: safe, babies };
        }),
      }));
    },

    updatePregnancyBabyNickname(pregnancyId, slotIndex, nickname) {
      setStore((prev) => ({
        ...prev,
        pregnancies: prev.pregnancies.map((p) =>
          p.id !== pregnancyId
            ? p
            : {
                ...p,
                babies: p.babies.map((b) =>
                  b.slotIndex === slotIndex ? { ...b, nickname } : b,
                ),
              },
        ),
      }));
    },

    simulateSprout(pregnancyId, sproutedCount, birthDate) {
      const preg = store.pregnancies.find((p) => p.id === pregnancyId);
      if (!preg || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return;
      const safeCount = Math.max(1, Math.min(MAX_EXPECTED_BABIES, sproutedCount));
      const gestWeeks = Math.max(
        24,
        Math.min(
          42,
          Math.round(daysBetween(preg.conceptionStartDate, birthDate) / 7),
        ),
      );
      const createdChildren = Array.from({ length: safeCount }, (_, idx) => {
        const slot = preg.babies[idx];
        const name = slot?.nickname || `Enfant ${idx + 1}`;
        return {
          id: `child-sprouted-${Date.now()}-${idx}`,
          kind: "child" as const,
          pregnancyId: preg.id,
          name,
          petName: name,
          birthDate,
          dueDate: preg.dueDate,
          gestationalWeeksAtBirth: gestWeeks,
        };
      });

      setStore((prev) => ({
        ...prev,
        children: [...prev.children, ...createdChildren],
        pregnancies: prev.pregnancies.map((p) =>
          p.id === pregnancyId
            ? { ...p, sproutedIntoChildIds: createdChildren.map((c) => c.id) }
            : p,
        ),
        activeCharacterId: createdChildren[0].id,
        rewindDate: PROTOTYPE_TODAY,
      }));
      syncUrlParam("char", createdChildren[0].id);
      navigateScreen("saga");
      showToast({
        tone: "success",
        message:
          locale === "fr"
            ? `Éclosion enregistrée ! Bienvenue à ${createdChildren.map((c) => c.name).join(" & ")}.`
            : `Sprout complete! Welcome ${createdChildren.map((c) => c.name).join(" & ")}.`,
      });
    },

    archivePregnancyMemorial(pregnancyId) {
      setStore((prev) => ({
        ...prev,
        pregnancies: prev.pregnancies.map((p) =>
          p.id === pregnancyId ? { ...p, archivedAsMemorial: true } : p,
        ),
        notifications: prev.notifications.filter(
          (n) => n.characterId !== pregnancyId,
        ),
      }));
      showToast({
        message:
          locale === "fr"
            ? "Grossesse archivée en mémorial discret. Notifications coupées."
            : "Pregnancy archived quietly as a memorial. Notifications silenced.",
      });
    },

    addNewPregnancy(nickname, dueDate) {
      const id = `preg-${Date.now()}`;
      const start = "2026-05-20";
      setStore((prev) => ({
        ...prev,
        pregnancies: [
          ...prev.pregnancies,
          {
            id,
            kind: "pregnancy",
            conceptionStartDate: start,
            dueDate: dueDate || "2027-02-24",
            expectedCount: 1,
            babies: [{ slotIndex: 0, nickname: nickname.trim() || "Noisette", sex: "unrevealed" }],
            sproutedIntoChildIds: [],
          },
        ],
        activeCharacterId: id,
        rewindDate: PROTOTYPE_TODAY,
      }));
      syncUrlParam("char", id);
      navigateScreen("sheet");
      showToast({
        tone: "success",
        message:
          locale === "fr"
            ? `Grossesse « ${nickname.trim() || "Noisette"} » ajoutée.`
            : `Pregnancy '${nickname.trim() || "Noisette"}' added.`,
      });
    },

    toggleShowProfileChanges() {
      setStore((prev) => ({
        ...prev,
        showProfileChangesInSaga: !prev.showProfileChangesInSaga,
      }));
    },

    setSagaDefaultView(view) {
      setStore((prev) => {
        const nextMap = {
          ...prev.sagaDefaultViewByMember,
          [prev.currentViewerMembershipId]: view,
        };
        if (typeof window !== "undefined") {
          try {
            window.localStorage.setItem(
              "minipoch-proto-saga-defaults",
              JSON.stringify(nextMap),
            );
          } catch {
            // ignore storage errors
          }
        }
        return { ...prev, sagaDefaultViewByMember: nextMap };
      });
      showToast({
        tone: "success",
        message:
          locale === "fr"
            ? "Vue par défaut de la Saga enregistrée."
            : "Default Saga view saved.",
      });
    },

    startPreviewAs(membershipId) {
      const target = store.members.find((x) => x.id === membershipId);
      if (!target || target.status !== "active") return;
      setStore((prev) => {
        const previewStore: PrototypeStore = {
          ...prev,
          previewAsMembershipId: membershipId,
        };
        const ctx = getEffectiveViewerContext(previewStore);
        let nextActiveChar = prev.activeCharacterId;
        if (!ctx.visibleCharacterIds.has(nextActiveChar)) {
          const firstVisible =
            prev.children.find((c) => ctx.visibleCharacterIds.has(c.id))?.id ??
            prev.pregnancies.find((p) => ctx.visibleCharacterIds.has(p.id))?.id ??
            prev.activeCharacterId;
          nextActiveChar = firstVisible;
        }
        return {
          ...previewStore,
          activeCharacterId: nextActiveChar,
        };
      });
      const next = new URLSearchParams(searchParams);
      next.set("screen", "saga");
      setSearchParams(next, { replace: true });
      showToast({
        message:
          locale === "fr"
            ? `Aperçu lecture seule actif : ${target.displayName} (${target.relationshipLabel}).`
            : `Read-only preview active: ${target.displayName} (${target.relationshipLabel}).`,
      });
    },

    stopPreviewAs() {
      setStore((prev) => ({
        ...prev,
        previewAsMembershipId: null,
      }));
      if (searchParams.has("previewAs")) {
        const next = new URLSearchParams(searchParams);
        next.delete("previewAs");
        setSearchParams(next, { replace: true });
      }
      showToast({
        message:
          locale === "fr"
            ? "Retour à votre vue Gardien."
            : "Returned to your Guardian view.",
      });
    },

    setBadgeShelfTarget(membershipId) {
      setStore((prev) => ({
        ...prev,
        badgeShelfTargetMembershipId: membershipId,
      }));
    },

    markAllNotificationsRead() {
      setStore((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
      }));
    },

    toggleNotificationPref(field) {
      setStore((prev) => {
        if (field === "webPushThisDevice" || field === "quietHoursEnabled") {
          return {
            ...prev,
            notificationPrefs: {
              ...prev.notificationPrefs,
              [field]: !prev.notificationPrefs[field],
            },
          };
        }
        return {
          ...prev,
          notificationPrefs: {
            ...prev.notificationPrefs,
            categories: {
              ...prev.notificationPrefs.categories,
              [field]: !prev.notificationPrefs.categories[field],
            },
          },
        };
      });
    },

    updateQuietHoursWindow(start, end) {
      setStore((prev) => ({
        ...prev,
        notificationPrefs: {
          ...prev.notificationPrefs,
          quietHoursStart: start,
          quietHoursEnd: end,
        },
      }));
    },

    assignMemberRole(membershipId, roleId) {
      const guardianRoleIds = new Set(
        store.roles.filter((r) => r.isGuardian).map((r) => r.id),
      );
      const target = store.members.find((m) => m.id === membershipId);
      const activeGuardians = store.members.filter(
        (m) => m.status === "active" && guardianRoleIds.has(m.roleId),
      );
      if (
        target &&
        guardianRoleIds.has(target.roleId) &&
        !guardianRoleIds.has(roleId) &&
        activeGuardians.length <= 1
      ) {
        const msg =
          locale === "fr"
            ? "La Famille doit toujours conserver au moins un Gardien actif."
            : "A Family must always keep at least one active Guardian.";
        showToast({ tone: "warn", message: msg });
        return { ok: false, error: msg };
      }

      setStore((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === membershipId ? { ...m, roleId } : m,
        ),
      }));
      return { ok: true };
    },

    setMemberScope(membershipId, scopeKind, scopedCharacterIds) {
      setStore((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === membershipId
            ? {
                ...m,
                scopeKind,
                scopedCharacterIds: scopeKind === "all" ? [] : scopedCharacterIds,
              }
            : m,
        ),
      }));
    },

    createCustomRole(name, rights) {
      setStore((prev) => ({
        ...prev,
        roles: [
          ...prev.roles,
          { id: `role-${Date.now()}`, name, isGuardian: false, rights },
        ],
      }));
      showToast({
        tone: "success",
        message:
          locale === "fr" ? `Rôle « ${name} » créé.` : `Role '${name}' created.`,
      });
    },

    toggleCircleMember(circleId, membershipId) {
      setStore((prev) => ({
        ...prev,
        circles: prev.circles.map((c) =>
          c.id !== circleId
            ? c
            : {
                ...c,
                memberIds: c.memberIds.includes(membershipId)
                  ? c.memberIds.filter((id) => id !== membershipId)
                  : [...c.memberIds, membershipId],
              },
        ),
      }));
    },

    createInvite(input) {
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const suffix = Array.from({ length: 4 }, (_, i) =>
        alphabet[(Date.now() + i * 7) % alphabet.length],
      ).join("");
      const code = `SPRT-${suffix}`;
      setStore((prev) => ({
        ...prev,
        invites: [
          {
            id: `inv-${Date.now()}`,
            code,
            relationshipLabel: input.relationshipLabel,
            roleId: input.roleId,
            scopeKind: input.scopeKind,
            scopedCharacterIds:
              input.scopeKind === "selected" ? input.scopedCharacterIds : [],
            circleIds: input.circleIds,
            expiresAt: "2027-01-06",
            createdByMembershipId: prev.currentViewerMembershipId,
          },
          ...prev.invites,
        ],
      }));
      showToast({
        tone: "success",
        message:
          locale === "fr"
            ? `Invitation générée : ${code}`
            : `Invite generated: ${code}`,
      });
    },

    revokeInvite(inviteId) {
      const existing = store.invites.find((i) => i.id === inviteId);
      if (!existing) return;
      setStore((prev) => ({
        ...prev,
        invites: prev.invites.filter((i) => i.id !== inviteId),
      }));
      showToast({
        message:
          locale === "fr"
            ? `Invitation ${existing.code} révoquée.`
            : `Invite ${existing.code} revoked.`,
        undoLabel: locale === "fr" ? "Rétablir" : "Restore",
        onUndo: () => {
          setStore((prev) => ({ ...prev, invites: [existing, ...prev.invites] }));
          setToast(null);
        },
      });
    },
  };

  const worldProps: WorldProps = {
    store,
    derived,
    screen,
    locale,
    onLocaleChange: handleLocaleChange,
    themePref,
    resolvedTheme,
    onThemePrefChange: handleThemePrefChange,
    palette,
    onPaletteChange: handlePaletteChange,
    actions,
    toast,
    onDismissToast: () => setToast(null),
  };

  return <UnifiedApp {...worldProps} />;
}
