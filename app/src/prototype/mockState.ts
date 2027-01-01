import {
  ACTION_SPECS,
  BADGE_TIER_LABELS,
  BADGE_TIERS,
  BADGE_TRACKS,
  BRANCH_META,
  CLOTHING_STEPS,
  getPrologueSizeForWeek,
  HAIR_COLOUR_CHOICES,
  HAIR_LENGTH_STEPS,
  MEASUREMENT_SPECS,
  milestones,
  STANDALONE_BADGES,
  t,
} from "./catalogs";
import type { GrantableRight } from "../lib/rights";
import type {
  BadgeTier,
  CaregiverActionRecord,
  CatchUpDismissalRecord,
  CharacterEntity,
  ChildProfile,
  EarnedBadgeRecord,
  FamilyCircle,
  FamilyInvite,
  FamilyMember,
  FamilyRole,
  Locale,
  MeasurementKind,
  MeasurementRecord,
  MemoryRecord,
  MilestoneNodeView,
  MilestoneUnlockRecord,
  NotificationItem,
  NotificationPreferences,
  PregnancyProfile,
  ProfileChangeRecord,
  SagaDefaultView,
  SagaEntry,
} from "./types";

export const PROTOTYPE_TODAY = "2026-12-30";

export interface PrototypeStore {
  familyName: string;
  currentViewerMembershipId: string;
  previewAsMembershipId: string | null;
  badgeShelfTargetMembershipId: string;
  activeCharacterId: string;
  rewindDate: string; // YYYY-MM-DD shared across Character sheet, Skill tree, Saga, Care log
  showProfileChangesInSaga: boolean;
  sagaDefaultViewByMember: Record<string, SagaDefaultView>;
  pregnancies: PregnancyProfile[];
  children: ChildProfile[];
  profileChanges: ProfileChangeRecord[];
  measurements: MeasurementRecord[];
  unlocks: MilestoneUnlockRecord[];
  catchUpDismissals: CatchUpDismissalRecord[];
  memories: MemoryRecord[];
  careActions: CaregiverActionRecord[];
  baseActionCounts: Record<
    string,
    {
      diaper: number;
      feed: number;
      bath: number;
      medicine: number;
      night_shift: number;
      active_days: number;
    }
  >;
  earnedBadges: EarnedBadgeRecord[];
  roles: FamilyRole[];
  circles: FamilyCircle[];
  members: FamilyMember[];
  invites: FamilyInvite[];
  notifications: NotificationItem[];
  notificationPrefs: NotificationPreferences;
}

const ALL_GRANTABLE_RIGHTS: GrantableRight[] = [
  "child.view",
  "profile.view",
  "pregnancy.view",
  "memory.view",
  "measurement.view",
  "unlock.view",
  "action.view",
  "badge.view",
  "history.view",
  "memory.add",
  "measurement.add",
  "unlock.add",
  "action.log",
  "entries.moderate",
  "members.invite",
];

export function daysBetween(startIsoDate: string, endIsoDate: string): number {
  const a = Date.parse(`${startIsoDate}T00:00:00Z`);
  const b = Date.parse(`${endIsoDate}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function addDays(baseIsoDate: string, deltaDays: number): string {
  const ms = Date.parse(`${baseIsoDate}T00:00:00Z`) + deltaDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

export function addMonthsApprox(baseIsoDate: string, months: number): string {
  return addDays(baseIsoDate, Math.round(months * 30.4375));
}

export function formatShortDate(isoDate: string, locale: Locale): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-CH" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function computeAgesAtDate(child: ChildProfile, asOfDate: string) {
  const rawDays = daysBetween(child.birthDate, asOfDate);
  const earlyWeeks = Math.max(0, 40 - child.gestationalWeeksAtBirth);
  const correctedDays = Math.max(0, rawDays - earlyWeeks * 7);
  const chronologicalMonths = Math.max(0, rawDays / 30.4375);
  const correctedMonths = Math.max(0, correctedDays / 30.4375);
  return {
    rawDays,
    earlyWeeks,
    chronologicalMonths,
    correctedMonths,
  };
}

export function formatAgeLabel(months: number, locale: Locale): string {
  const whole = Math.floor(months);
  if (whole < 1) {
    const weeks = Math.max(0, Math.round((months * 30.4375) / 7));
    return locale === "fr" ? `${weeks} sem.` : `${weeks} wks`;
  }
  if (whole < 24) {
    return locale === "fr" ? `${whole} mois` : `${whole} mo`;
  }
  const yrs = Math.floor(whole / 12);
  const rem = whole % 12;
  if (locale === "fr") {
    return rem > 0 ? `${yrs} a ${rem} m` : `${yrs} ans`;
  }
  return rem > 0 ? `${yrs}y ${rem}m` : `${yrs} yrs`;
}

export function formatMeasurementValue(
  m: MeasurementRecord,
  locale: Locale,
): string {
  switch (m.kind) {
    case "weight": {
      const val = m.numericValue;
      if (val === undefined || !Number.isFinite(val)) return "—";
      const kg = (val / 1000).toFixed(2);
      return locale === "fr" ? `${kg.replace(".", ",")} kg` : `${kg} kg`;
    }
    case "length_height": {
      const val = m.numericValue;
      if (val === undefined || !Number.isFinite(val)) return "—";
      const cm = (val / 10).toFixed(1);
      const posture =
        m.posture === "standing"
          ? locale === "fr"
            ? "debout"
            : "standing"
          : locale === "fr"
            ? "couché"
            : "lying";
      return locale === "fr"
        ? `${cm.replace(".", ",")} cm (${posture})`
        : `${cm} cm (${posture})`;
    }
    case "head_circumference": {
      const val = m.numericValue;
      if (val === undefined || !Number.isFinite(val)) return "—";
      const cm = (val / 10).toFixed(1);
      return locale === "fr" ? `${cm.replace(".", ",")} cm` : `${cm} cm`;
    }
    case "teeth_count": {
      const n = m.numericValue ?? 0;
      return locale === "fr"
        ? `${n} ${n <= 1 ? "dent" : "dents"}`
        : `${n} ${n === 1 ? "tooth" : "teeth"}`;
    }
    case "shoe_size":
      return `EU ${m.stepValue ?? "—"}`;
    case "clothing_size": {
      const step = CLOTHING_STEPS.find((s) => s.value === m.stepValue);
      return step ? t(step.label, locale) : `EU ${m.stepValue ?? "—"}`;
    }
    case "hair_length": {
      const step = HAIR_LENGTH_STEPS.find((s) => s.value === m.stepValue);
      return step ? t(step.label, locale) : (m.stepValue ?? "—");
    }
    case "hair_colour": {
      const choice = HAIR_COLOUR_CHOICES.find((c) => c.value === m.stepValue);
      return choice ? t(choice.label, locale) : (m.stepValue ?? "—");
    }
  }
}

export function formatMeasurementDelta(
  current: MeasurementRecord,
  previous: MeasurementRecord | undefined,
  locale: Locale,
): string | null {
  if (!previous) return null;
  if (current.kind === "weight") {
    const diffG = (current.numericValue ?? 0) - (previous.numericValue ?? 0);
    const sign = diffG >= 0 ? "+" : "";
    return locale === "fr"
      ? `${sign}${diffG} g depuis le ${formatShortDate(previous.date, locale)}`
      : `${sign}${diffG} g since ${formatShortDate(previous.date, locale)}`;
  }
  if (
    current.kind === "length_height" ||
    current.kind === "head_circumference"
  ) {
    const diffCm =
      ((current.numericValue ?? 0) - (previous.numericValue ?? 0)) / 10;
    const sign = diffCm >= 0 ? "+" : "";
    const formatted =
      locale === "fr"
        ? diffCm.toFixed(1).replace(".", ",")
        : diffCm.toFixed(1);
    return `${sign}${formatted} cm`;
  }
  if (current.kind === "teeth_count") {
    const diff = (current.numericValue ?? 0) - (previous.numericValue ?? 0);
    if (diff === 0) return null;
    const sign = diff > 0 ? "+" : "";
    return locale === "fr"
      ? `${sign}${diff} ${Math.abs(diff) === 1 ? "dent" : "dents"}`
      : `${sign}${diff} ${Math.abs(diff) === 1 ? "tooth" : "teeth"}`;
  }
  if (current.stepValue && previous.stepValue && current.stepValue !== previous.stepValue) {
    return `${formatMeasurementValue(previous, locale)} → ${formatMeasurementValue(current, locale)}`;
  }
  return null;
}

export interface EffectiveViewerContext {
  isPreviewing: boolean;
  effectiveMember: FamilyMember;
  role: FamilyRole | undefined;
  rights: Set<GrantableRight>;
  canWrite: boolean;
  can: (right: GrantableRight) => boolean;
  visibleCharacterIds: Set<string>;
  memberCircleIds: Set<string>;
}

export function getEffectiveViewerContext(
  store: PrototypeStore,
): EffectiveViewerContext {
  const isPreviewing =
    store.previewAsMembershipId !== null &&
    store.previewAsMembershipId !== store.currentViewerMembershipId;
  const effectiveId = isPreviewing
    ? store.previewAsMembershipId!
    : store.currentViewerMembershipId;
  const effectiveMember =
    store.members.find((m) => m.id === effectiveId) ?? store.members[0];
  const role = store.roles.find((r) => r.id === effectiveMember.roleId);
  const rights = new Set<GrantableRight>(
    effectiveMember.status !== "active"
      ? []
      : role?.isGuardian
        ? ALL_GRANTABLE_RIGHTS
        : (role?.rights ?? []),
  );

  const allCharIds = [
    ...store.children.map((c) => c.id),
    ...store.pregnancies.map((p) => p.id),
  ];
  const visibleCharacterIds = new Set<string>(
    role?.isGuardian || effectiveMember.scopeKind === "all"
      ? allCharIds
      : effectiveMember.scopedCharacterIds,
  );
  for (const ch of store.children) {
    if (visibleCharacterIds.has(ch.id) && ch.pregnancyId) {
      visibleCharacterIds.add(ch.pregnancyId);
    }
  }

  const memberCircleIds = new Set<string>(
    store.circles
      .filter((c) => c.memberIds.includes(effectiveMember.id))
      .map((c) => c.id),
  );

  return {
    isPreviewing,
    effectiveMember,
    role,
    rights,
    canWrite: !isPreviewing && effectiveMember.status === "active",
    can: (right) => rights.has(right),
    visibleCharacterIds,
    memberCircleIds,
  };
}

export function getDefaultSagaViewForMember(
  store: PrototypeStore,
  membershipId: string,
): SagaDefaultView {
  const custom = store.sagaDefaultViewByMember[membershipId];
  if (custom) return custom;
  const member = store.members.find((m) => m.id === membershipId);
  const role = member ? store.roles.find((r) => r.id === member.roleId) : undefined;
  if (role && !role.isGuardian) {
    return { filter: "memory", onlyPhotos: true, onlyVideos: true };
  }
  return { filter: "all", onlyPhotos: false, onlyVideos: false };
}

export function createInitialPrototypeStore(): PrototypeStore {
  return {
    familyName: "Famille Pasquier",
    currentViewerMembershipId: "mem-damien",
    previewAsMembershipId: null,
    badgeShelfTargetMembershipId: "mem-damien",
    activeCharacterId: "child-leo",
    rewindDate: PROTOTYPE_TODAY,
    showProfileChangesInSaga: false,
    sagaDefaultViewByMember: {},
    pregnancies: [
      {
        id: "preg-leo",
        kind: "pregnancy",
        conceptionStartDate: "2024-11-25",
        dueDate: "2025-09-01",
        expectedCount: 1,
        babies: [{ slotIndex: 0, nickname: "Crevette", sex: "male" }],
        sproutedIntoChildIds: ["child-leo"],
      },
    ],
    children: [
      {
        id: "child-leo",
        kind: "child",
        pregnancyId: "preg-leo",
        name: "Thierry Bernard",
        petName: "Crevette",
        sex: "male",
        birthDate: "2025-08-18",
        dueDate: "2025-09-01",
        gestationalWeeksAtBirth: 38,
      },
    ],
    profileChanges: [
      {
        id: "chg-1",
        characterId: "child-leo",
        field: "petName",
        fieldLabel: { fr: "Surnom", en: "Pet name" },
        oldValue: "P'tite Crevette",
        newValue: "Crevette",
        changedByMembershipId: "mem-claire",
        changedAt: "2026-08-18",
      },
      {
        id: "chg-2",
        characterId: "preg-noisette",
        field: "dueDate",
        fieldLabel: { fr: "Terme prévu", en: "Due date" },
        oldValue: "2027-02-28",
        newValue: "2027-02-24",
        changedByMembershipId: "mem-claire",
        changedAt: "2026-08-12",
      },
    ],
    measurements: [
      // Birth (Sprout)
      {
        id: "ms-w-0",
        childId: "child-leo",
        kind: "weight",
        date: "2025-08-18",
        numericValue: 3180,
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-l-0",
        childId: "child-leo",
        kind: "length_height",
        date: "2025-08-18",
        numericValue: 495,
        posture: "lying",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-h-0",
        childId: "child-leo",
        kind: "head_circumference",
        date: "2025-08-18",
        numericValue: 342,
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-c-0",
        childId: "child-leo",
        kind: "clothing_size",
        date: "2025-08-18",
        stepValue: "50",
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "ms-hl-0",
        childId: "child-leo",
        kind: "hair_length",
        date: "2025-08-18",
        stepValue: "fuzz",
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "ms-hc-0",
        childId: "child-leo",
        kind: "hair_colour",
        date: "2025-08-18",
        stepValue: "blond",
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      // 3 months
      {
        id: "ms-w-3",
        childId: "child-leo",
        kind: "weight",
        date: "2025-11-20",
        numericValue: 5840,
        authorMembershipId: "mem-claire",
        backfilled: true,
      },
      {
        id: "ms-l-3",
        childId: "child-leo",
        kind: "length_height",
        date: "2025-11-20",
        numericValue: 605,
        posture: "lying",
        authorMembershipId: "mem-claire",
        backfilled: true,
      },
      {
        id: "ms-h-3",
        childId: "child-leo",
        kind: "head_circumference",
        date: "2025-11-20",
        numericValue: 401,
        authorMembershipId: "mem-claire",
        backfilled: true,
      },
      {
        id: "ms-c-3",
        childId: "child-leo",
        kind: "clothing_size",
        date: "2025-11-20",
        stepValue: "62",
        authorMembershipId: "mem-claire",
        backfilled: true,
      },
      // 6 months
      {
        id: "ms-w-6",
        childId: "child-leo",
        kind: "weight",
        date: "2026-02-19",
        numericValue: 7620,
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-l-6",
        childId: "child-leo",
        kind: "length_height",
        date: "2026-02-19",
        numericValue: 670,
        posture: "lying",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-h-6",
        childId: "child-leo",
        kind: "head_circumference",
        date: "2026-02-19",
        numericValue: 432,
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-t-6",
        childId: "child-leo",
        kind: "teeth_count",
        date: "2026-03-04",
        numericValue: 1,
        note: "Incisive du bas !",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-c-6",
        childId: "child-leo",
        kind: "clothing_size",
        date: "2026-02-19",
        stepValue: "68",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      // 10 months
      {
        id: "ms-w-10",
        childId: "child-leo",
        kind: "weight",
        date: "2026-06-22",
        numericValue: 9150,
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "ms-l-10",
        childId: "child-leo",
        kind: "length_height",
        date: "2026-06-22",
        numericValue: 735,
        posture: "lying",
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "ms-h-10",
        childId: "child-leo",
        kind: "head_circumference",
        date: "2026-09-10",
        numericValue: 465,
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-s-10",
        childId: "child-leo",
        kind: "shoe_size",
        date: "2026-06-22",
        stepValue: "19",
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "ms-c-10",
        childId: "child-leo",
        kind: "clothing_size",
        date: "2026-06-22",
        stepValue: "74",
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "ms-t-11",
        childId: "child-leo",
        kind: "teeth_count",
        date: "2026-08-20",
        numericValue: 6,
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      // 13.5 months
      {
        id: "ms-w-13",
        childId: "child-leo",
        kind: "weight",
        date: "2026-10-14",
        numericValue: 10080,
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-l-13",
        childId: "child-leo",
        kind: "length_height",
        date: "2026-10-14",
        numericValue: 780,
        posture: "standing",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-s-13",
        childId: "child-leo",
        kind: "shoe_size",
        date: "2026-10-14",
        stepValue: "20",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      // Latest (Dec 2026 — leaving head_circumference slightly stale since Sep 10 so staleness badge shows!)
      {
        id: "ms-w-16",
        childId: "child-leo",
        kind: "weight",
        date: "2026-12-14",
        numericValue: 10420,
        note: "Pesée debout chez la pédiatre",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-l-16",
        childId: "child-leo",
        kind: "length_height",
        date: "2026-12-14",
        numericValue: 795,
        posture: "standing",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-t-16",
        childId: "child-leo",
        kind: "teeth_count",
        date: "2026-12-02",
        numericValue: 8,
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "ms-s-16",
        childId: "child-leo",
        kind: "shoe_size",
        date: "2026-12-14",
        stepValue: "21",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "ms-c-16",
        childId: "child-leo",
        kind: "clothing_size",
        date: "2026-11-15",
        stepValue: "80",
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "ms-hl-16",
        childId: "child-leo",
        kind: "hair_length",
        date: "2026-11-15",
        stepValue: "short",
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "ms-hc-16",
        childId: "child-leo",
        kind: "hair_colour",
        date: "2026-11-15",
        stepValue: "light_brown",
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
    ],
    unlocks: [
      // Movement Baby
      {
        id: "un-1",
        childId: "child-leo",
        milestoneKey: "movement.holds_head_up",
        date: "2025-10-02",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-2",
        childId: "child-leo",
        milestoneKey: "movement.pushes_up_on_tummy",
        date: "2025-11-08",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "un-3",
        childId: "child-leo",
        milestoneKey: "movement.grasps_toy",
        date: "2025-11-24",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-4",
        childId: "child-leo",
        milestoneKey: "movement.rolls_over",
        date: "2026-01-09",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
        note: "Sur le tapis du salon devant Mamie !",
      },
      {
        id: "un-5",
        childId: "child-leo",
        milestoneKey: "movement.sits_without_support",
        date: "2026-02-28",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-6",
        childId: "child-leo",
        milestoneKey: "movement.pincer_grasp",
        precision: "unknown", // Undated Catch-up Unlock! Sorts at typicalBy (12m)
        unlockedByMembershipId: "mem-claire",
        backfilled: true,
      },
      {
        id: "un-7",
        childId: "child-leo",
        milestoneKey: "movement.pulls_to_stand",
        date: "2026-05-19",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "un-8",
        childId: "child-leo",
        milestoneKey: "movement.cruises",
        date: "2026-06-28",
        precision: "month",
        unlockedByMembershipId: "mem-claire",
        backfilled: true,
      },
      // Notice: movement.crawls skipped on purpose (some babies skip crawling -> soft prerequisites!)
      {
        id: "un-9",
        childId: "child-leo",
        milestoneKey: "movement.first_steps",
        date: "2026-09-27",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
        note: "Quatre pas entre la table basse et Papa !",
      },
      {
        id: "un-10",
        childId: "child-leo",
        milestoneKey: "movement.walks_alone",
        date: "2026-11-08",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      // Mind
      {
        id: "un-11",
        childId: "child-leo",
        milestoneKey: "cognitive.tracks_with_eyes",
        date: "2025-09-12",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-12",
        childId: "child-leo",
        milestoneKey: "cognitive.studies_hands",
        date: "2025-10-28",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "un-13",
        childId: "child-leo",
        milestoneKey: "cognitive.reaches_for_toy",
        date: "2025-12-03",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-14",
        childId: "child-leo",
        milestoneKey: "cognitive.explores_with_mouth",
        date: "2025-12-12",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: true,
      },
      {
        id: "un-15",
        childId: "child-leo",
        milestoneKey: "cognitive.finds_hidden_toy",
        date: "2026-05-02",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "un-16",
        childId: "child-leo",
        milestoneKey: "cognitive.stacks_two_blocks",
        date: "2026-11-22",
        precision: "day",
        unlockedByMembershipId: "mem-helene",
        backfilled: false,
        note: "Tour de cubes en bois avec Mamie",
      },
      // Heart
      {
        id: "un-17",
        childId: "child-leo",
        milestoneKey: "social.calms_when_held",
        date: "2025-08-20",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "un-18",
        childId: "child-leo",
        milestoneKey: "social.first_social_smile",
        date: "2025-09-29",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-19",
        childId: "child-leo",
        milestoneKey: "social.first_laugh",
        date: "2025-12-14",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "un-20",
        childId: "child-leo",
        milestoneKey: "social.knows_familiar_people",
        date: "2026-01-18",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-21",
        childId: "child-leo",
        milestoneKey: "social.plays_peekaboo",
        date: "2026-04-11",
        precision: "day",
        unlockedByMembershipId: "mem-helene",
        backfilled: false,
      },
      {
        id: "un-22",
        childId: "child-leo",
        milestoneKey: "social.shows_you_things",
        date: "2026-12-09",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
        note: "Apporte chaque pomme de pin trouvée dehors",
      },
      // Voice
      {
        id: "un-23",
        childId: "child-leo",
        milestoneKey: "language.coos",
        date: "2025-09-25",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-24",
        childId: "child-leo",
        milestoneKey: "language.turns_to_voice",
        date: "2025-10-30",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "un-25",
        childId: "child-leo",
        milestoneKey: "language.babbles",
        date: "2026-02-05",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-26",
        childId: "child-leo",
        milestoneKey: "language.waves_bye",
        date: "2026-05-14",
        precision: "day",
        unlockedByMembershipId: "mem-sofia",
        backfilled: false,
      },
      {
        id: "un-27",
        childId: "child-leo",
        milestoneKey: "language.says_mama_dada",
        date: "2026-06-19",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-28",
        childId: "child-leo",
        milestoneKey: "language.first_word",
        date: "2026-09-05",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
        note: "« Chat ! » en pointant le matou du voisin",
      },
      // Craft
      {
        id: "un-29",
        childId: "child-leo",
        milestoneKey: "selfcare.longer_night_stretch",
        date: "2025-11-12",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "un-30",
        childId: "child-leo",
        milestoneKey: "selfcare.first_solids",
        date: "2026-01-17",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
        note: "Purée de courge musquée : grand succès",
      },
      {
        id: "un-31",
        childId: "child-leo",
        milestoneKey: "selfcare.first_tooth",
        date: "2026-03-04",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "un-32",
        childId: "child-leo",
        milestoneKey: "selfcare.finger_foods",
        date: "2026-04-20",
        precision: "day",
        unlockedByMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "un-33",
        childId: "child-leo",
        milestoneKey: "selfcare.drinks_from_open_cup",
        date: "2026-12-21",
        precision: "day",
        unlockedByMembershipId: "mem-damien",
        backfilled: false,
      },
    ],
    catchUpDismissals: [],
    memories: [
      // Léo's Prologue Memories (linked via preg-leo)
      {
        id: "mem-pro-1",
        characterId: "preg-leo",
        date: "2025-01-22",
        title: "Première échographie de datation",
        note: "Un minuscule battement régulier à l'écran, comme un tambourin lointain.",
        tags: ["échographie", "prologue"],
        attachments: [
          {
            id: "att-echo-pdf",
            kind: "pdf",
            label: {
              fr: "Compte-rendu échographie 12 SA.pdf",
              en: "12-week ultrasound report.pdf",
            },
            meta: "PDF · 420 Ko",
          },
        ],
        audience: "everyone",
        authorMembershipId: "mem-claire",
        isPrologue: true,
      },
      {
        id: "mem-pro-2",
        characterId: "preg-leo",
        date: "2025-04-14",
        title: "Premiers petits coups après le dîner",
        note: "Senti juste sous la paume de Damien pendant qu'on écoutait de la guitare.",
        tags: ["coups-de-pied", "soirée"],
        audience: ["cir-close"],
        authorMembershipId: "mem-damien",
        isPrologue: true,
      },
      {
        id: "mem-pro-3",
        characterId: "preg-leo",
        date: "2025-07-06",
        title: "La chambre vert sauge est prête",
        note: "Le mobile en feutrine est suspendu au-dessus du berceau en hêtre.",
        tags: ["chambre", "préparatifs"],
        photos: [
          {
            id: "ph-nursery-1",
            url: "/prototype-photos/nursery-mobile.jpg",
            alt: {
              fr: "Mobile en feutrine au-dessus du berceau en hêtre",
              en: "Wool felt mobile above beechwood crib",
            },
            caption: {
              fr: "Lumière du matin sur le berceau",
              en: "Morning light over the crib",
            },
          },
        ],
        audience: "everyone",
        authorMembershipId: "mem-claire",
        isPrologue: true,
      },
      // Léo's Childhood Memories
      {
        id: "mem-leo-1",
        characterId: "child-leo",
        date: "2025-12-25",
        title: "Premier Noël emmitouflé au coin du feu",
        note: "Beaucoup plus fasciné par le ruban kraft que par le hochet en bois.",
        tags: ["noël", "famille"],
        photos: [
          {
            id: "ph-xmas-1",
            url: "/prototype-photos/first-christmas.jpg",
            alt: {
              fr: "Hochet en bois et ruban rouge près du feu",
              en: "Wooden rattle and red ribbon by the fireplace",
            },
            caption: {
              fr: "Le papier kraft a remporté tous les suffrages",
              en: "The kraft ribbon won the morning",
            },
          },
          {
            id: "ph-xmas-2",
            url: "/prototype-photos/wood-blocks.jpg",
            alt: {
              fr: "Premiers cubes en bois naturel sur le tapis",
              en: "Natural beechwood blocks on the living room rug",
            },
            caption: {
              fr: "Cubes en bois offerts par Mamie",
              en: "Wooden blocks from Grandma",
            },
          },
        ],
        audience: "everyone",
        authorMembershipId: "mem-helene",
        isPrologue: false,
      },
      {
        id: "mem-leo-2",
        characterId: "child-leo",
        date: "2026-07-14",
        title: "Pieds nus dans l'herbe fraîche du Léman",
        note: "Il a soulevé ses deux pieds d'un coup en riant à chaque brin qui chatouille.",
        tags: ["lac", "été", "plein-air"],
        photos: [
          {
            id: "ph-leman-1",
            url: "/prototype-photos/leman-grass.jpg",
            alt: {
              fr: "Petits pieds nus dans l'herbe au bord du Léman",
              en: "Tiny bare feet in fresh grass by Lake Geneva",
            },
            caption: {
              fr: "Premiers pas pieds nus au bord de l'eau",
              en: "First barefoot steps by the lake",
            },
          },
          {
            id: "ph-leman-2",
            url: "/prototype-photos/apricot-announce.jpg",
            alt: {
              fr: "Abricots frais sur la terrasse au soleil",
              en: "Fresh apricots on the sunny terrace",
            },
            caption: {
              fr: "Goûter d'été en terrasse",
              en: "Summer terrace snack",
            },
          },
          {
            id: "ph-leman-3",
            url: "/prototype-photos/bouba-pain.jpg",
            alt: {
              fr: "Brioche tiède et petite tasse sur la table en chêne",
              en: "Warm brioche and toddler cup on oak table",
            },
            caption: {
              fr: "Pause brioche au retour de balade",
              en: "Brioche break back home",
            },
          },
        ],
        audience: "everyone",
        authorMembershipId: "mem-damien",
        isPrologue: false,
      },
      {
        id: "mem-leo-3",
        characterId: "child-leo",
        date: "2026-12-24",
        title: "Son mot inventé « bouba-pain »",
        note: "Désigne à la fois la brioche, les tartines et le boulanger du quartier.",
        tags: ["mots-d-enfant", "cuisine"],
        photos: [
          {
            id: "ph-bouba-1",
            url: "/prototype-photos/bouba-pain.jpg",
            alt: {
              fr: "Brioche fraîche et petite tasse sur la table du matin",
              en: "Fresh brioche and small ceramic cup on breakfast table",
            },
            caption: {
              fr: "Petit-déjeuner de Noël — « bouba-pain ! »",
              en: "Christmas Eve breakfast — 'bouba-pain!'",
            },
          },
          {
            id: "ph-bouba-2",
            url: "/prototype-photos/wood-blocks.jpg",
            alt: {
              fr: "Petites mains empilant des cubes en bois",
              en: "Little hands stacking wooden blocks",
            },
            caption: {
              fr: "Juste après le petit-déjeuner au salon",
              en: "Right after breakfast in the living room",
            },
          },
        ],
        audience: ["cir-close", "cir-grandparents"],
        attachments: [
          {
            id: "att-bouba-vid",
            kind: "video",
            label: {
              fr: "« Bouba-pain ! » au petit-déjeuner",
              en: "'Bouba-pain!' at breakfast",
            },
            meta: "0:08",
            duration: "0:08",
            posterUrl: "/prototype-photos/apricot-announce.jpg",
          },
        ],
        authorMembershipId: "mem-claire",
        isPrologue: false,
      },
      {
        id: "mem-leo-xmas-2026",
        characterId: "child-leo",
        date: "2026-12-26",
        title: "Vacances de Noël en famille",
        note: "Trois jours au chaud avec les grands-parents, les cubes en bois au pied du sapin, les brioches du matin et beaucoup de fous rires.",
        tags: ["noël", "famille", "vacances"],
        photos: [
          {
            id: "ph-x26-1",
            url: "/prototype-photos/first-christmas.jpg",
            alt: { fr: "Matin de Noël au coin du feu", en: "Christmas morning by the hearth" },
            caption: { fr: "Réveil tout doux au coin du feu", en: "Gentle morning by the fire" },
          },
          {
            id: "ph-x26-2",
            url: "/prototype-photos/wood-blocks.jpg",
            alt: { fr: "Grande tour de cubes en bois", en: "Tall wooden blocks tower" },
            caption: { fr: "Déballage des cubes en bois", en: "Unwrapping the wooden blocks" },
          },
          {
            id: "ph-x26-3",
            url: "/prototype-photos/bouba-pain.jpg",
            alt: { fr: "Brioche tiède du matin de Noël", en: "Warm Christmas morning brioche" },
            caption: { fr: "Le fameux « bouba-pain » du matin", en: "The famous morning brioche" },
          },
          {
            id: "ph-x26-4",
            url: "/prototype-photos/nursery-mobile.jpg",
            alt: { fr: "Sieste calme sous le mobile", en: "Quiet nap under the mobile" },
            caption: { fr: "Petite pause sieste après les cadeaux", en: "Post-presents quiet nap" },
          },
          {
            id: "ph-x26-5",
            url: "/prototype-photos/apricot-announce.jpg",
            alt: { fr: "Goûter fruité et café des grands", en: "Fruit snack and parents' coffee" },
            caption: { fr: "Goûter en famille l'après-midi", en: "Afternoon family snack" },
          },
          {
            id: "ph-x26-6",
            url: "/prototype-photos/leman-grass.jpg",
            alt: { fr: "Souvenir d'été feuilleté dans l'album", en: "Summer photo revisited together" },
            caption: { fr: "Balade au grand air entre deux averses", en: "Fresh air walk between clouds" },
          },
          {
            id: "ph-x26-7",
            url: "/prototype-photos/wood-blocks.jpg",
            alt: { fr: "Construction avec Papi", en: "Building blocks with Grandpa" },
            caption: { fr: "Record de hauteur avec Papi : 6 cubes !", en: "New tower record with Grandpa: 6 blocks!" },
          },
          {
            id: "ph-x26-8",
            url: "/prototype-photos/first-christmas.jpg",
            alt: { fr: "Rubans rouges et papier kraft", en: "Red ribbons and kraft wrapping" },
            caption: { fr: "Toujours fasciné par les rubans", en: "Still fascinated by the ribbons" },
          },
          {
            id: "ph-x26-9",
            url: "/prototype-photos/bouba-pain.jpg",
            alt: { fr: "Deuxième tartine beurrée", en: "Second buttered slice" },
            caption: { fr: "Deuxième tournée de tartines", en: "Second round of toast" },
          },
          {
            id: "ph-x26-10",
            url: "/prototype-photos/apricot-announce.jpg",
            alt: { fr: "Table du goûter au soleil d'hiver", en: "Winter sun snack table" },
            caption: { fr: "Lumière d'hiver sur la table du salon", en: "Winter light across the table" },
          },
          {
            id: "ph-x26-11",
            url: "/prototype-photos/nursery-mobile.jpg",
            alt: { fr: "Lumière douce dans la chambre", en: "Soft light in the nursery" },
            caption: { fr: "Histoire du soir avant le dodo", en: "Bedtime story time" },
          },
          {
            id: "ph-x26-12",
            url: "/prototype-photos/leman-grass.jpg",
            alt: { fr: "Petits pas enthousiastes dehors", en: "Eager little steps outside" },
            caption: { fr: "Exploration du jardin de Mamie", en: "Exploring Grandma's garden" },
          },
          {
            id: "ph-x26-13",
            url: "/prototype-photos/wood-blocks.jpg",
            alt: { fr: "Rangement des cubes dans le panier", en: "Putting blocks back in basket" },
            caption: { fr: "Atelier rangement (presque) réussi", en: "Tidy-up workshop (almost) complete" },
          },
          {
            id: "ph-x26-14",
            url: "/prototype-photos/first-christmas.jpg",
            alt: { fr: "Dernière soirée près de la cheminée", en: "Last evening by the fireplace" },
            caption: { fr: "Dernière soirée au coin du feu", en: "Last evening by the hearth" },
          },
          {
            id: "ph-x26-15",
            url: "/prototype-photos/bouba-pain.jpg",
            alt: { fr: "Petit-déjeuner avant le retour", en: "Breakfast before heading home" },
            caption: { fr: "Dernier petit-déjeuner avant le retour", en: "Last breakfast before heading home" },
          },
        ],
        attachments: [
          {
            id: "att-x26-vid",
            kind: "video",
            label: {
              fr: "Fous rires au pied du sapin",
              en: "Giggles by the Christmas tree",
            },
            meta: "0:22",
            duration: "0:22",
            posterUrl: "/prototype-photos/nursery-mobile.jpg",
          },
        ],
        audience: "everyone",
        authorMembershipId: "mem-damien",
        isPrologue: false,
      },
      // Crevette's Active Pregnancy Prologue Memories
      {
        id: "mem-noi-1",
        characterId: "preg-noisette",
        date: "2026-08-14",
        title: "L'annonce secrète autour des abricots",
        note: "Une petite carte glissée sous la tasse à café — Mamie a mis dix secondes à réaliser que Crevette arrivait.",
        tags: ["annonce", "prologue"],
        photos: [
          {
            id: "ph-noi-1",
            url: "/prototype-photos/apricot-announce.jpg",
            alt: {
              fr: "Abricots frais et carte pliée sous la soucoupe de café",
              en: "Fresh apricots and folded card tucked under coffee saucer",
            },
            caption: {
              fr: "Juste avant la surprise de Mamie",
              en: "Right before Grandma spotted the card",
            },
          },
          {
            id: "ph-noi-2",
            url: "/prototype-photos/nursery-mobile.jpg",
            alt: {
              fr: "Préparatifs de la chambre au calme",
              en: "Quiet nursery preparations",
            },
            caption: {
              fr: "Le berceau qui attend son prochain occupant",
              en: "The crib ready for its next chapter",
            },
          },
        ],
        audience: ["cir-close", "cir-grandparents"],
        authorMembershipId: "mem-claire",
        isPrologue: true,
      },
      {
        id: "mem-noi-2",
        characterId: "preg-noisette",
        date: "2026-10-19",
        title: "Échographie morphologique — tout va bien",
        note: "Crevette faisait des pirouettes pendant tout l'examen. Surnom adopté à l'unanimité !",
        tags: ["échographie", "crevette"],
        audience: ["cir-close"],
        authorMembershipId: "mem-damien",
        isPrologue: true,
      },
      {
        id: "mem-noi-3",
        characterId: "preg-noisette",
        date: "2026-12-27",
        title: "Le petit hoquet du soir",
        note: "Crevette a répondu à la musique par un hoquet rythmique pendant cinq bonnes minutes.",
        tags: ["hoquet", "soirée"],
        audience: ["cir-close", "cir-grandparents"],
        authorMembershipId: "mem-damien",
        isPrologue: true,
      },
    ],
    careActions: [
      {
        id: "act-1",
        childId: "child-leo",
        kind: "feed",
        occurredAtIso: "2026-12-30T19:15:00Z",
        localDate: "2026-12-30",
        localHour: 20,
        feedSubtype: "bottle",
        amountMl: 210,
        note: "Biberon du soir bu d'une traite",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "act-2",
        childId: "child-leo",
        kind: "bath",
        occurredAtIso: "2026-12-30T17:45:00Z",
        localDate: "2026-12-30",
        localHour: 18,
        note: "Bain tiède avec le bateau bleu",
        authorMembershipId: "mem-claire",
        backfilled: false,
      },
      {
        id: "act-3",
        childId: "child-leo",
        kind: "diaper",
        occurredAtIso: "2026-12-30T14:20:00Z",
        localDate: "2026-12-30",
        localHour: 15,
        diaperSubtype: "wet",
        authorMembershipId: "mem-sofia",
        backfilled: false,
      },
      {
        id: "act-4",
        childId: "child-leo",
        kind: "medicine",
        occurredAtIso: "2026-12-30T07:30:00Z",
        localDate: "2026-12-30",
        localHour: 8,
        medicineName: "Vitamine D3",
        dose: "4 gouttes",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
      {
        id: "act-5",
        childId: "child-leo",
        kind: "feed",
        occurredAtIso: "2026-12-29T02:14:00Z",
        localDate: "2026-12-29",
        localHour: 3,
        feedSubtype: "bottle",
        amountMl: 120,
        note: "Réveil calme à 3h14",
        authorMembershipId: "mem-damien",
        backfilled: false,
      },
    ],
    // Set Damien at 99 diapers & 24 baths (including live careActions above) so 1 tap unlocks Silver live!
    baseActionCounts: {
      "mem-damien": {
        diaper: 99,
        feed: 140,
        bath: 24,
        medicine: 11,
        night_shift: 23,
        active_days: 118,
      },
      "mem-claire": {
        diaper: 112,
        feed: 165,
        bath: 31,
        medicine: 14,
        night_shift: 27,
        active_days: 124,
      },
      "mem-helene": {
        diaper: 14,
        feed: 19,
        bath: 3,
        medicine: 0,
        night_shift: 0,
        active_days: 16,
      },
      "mem-sofia": {
        diaper: 42,
        feed: 38,
        bath: 0,
        medicine: 0,
        night_shift: 0,
        active_days: 35,
      },
    },
    earnedBadges: [
      // Damien
      {
        id: "eb-1",
        membershipId: "mem-damien",
        badgeKey: "welcome_saga",
        earnedAt: "2025-01-20",
        characterId: null,
      },
      {
        id: "eb-2",
        membershipId: "mem-damien",
        badgeKey: "sprout_day",
        earnedAt: "2025-08-18",
        characterId: "child-leo",
      },
      {
        id: "eb-3",
        membershipId: "mem-damien",
        badgeKey: "first_diaper",
        earnedAt: "2025-08-18",
        characterId: "child-leo",
      },
      {
        id: "eb-4",
        membershipId: "mem-damien",
        badgeKey: "first_feed",
        earnedAt: "2025-08-18",
        characterId: "child-leo",
      },
      {
        id: "eb-5",
        membershipId: "mem-damien",
        badgeKey: "first_bath",
        earnedAt: "2025-08-21",
        characterId: "child-leo",
      },
      {
        id: "eb-6",
        membershipId: "mem-damien",
        badgeKey: "first_measurement",
        earnedAt: "2025-08-18",
        characterId: "child-leo",
      },
      {
        id: "eb-7",
        membershipId: "mem-damien",
        badgeKey: "first_unlock",
        earnedAt: "2025-08-20",
        characterId: "child-leo",
      },
      {
        id: "eb-8",
        membershipId: "mem-damien",
        badgeKey: "witching_hour",
        earnedAt: "2025-08-24",
        characterId: "child-leo",
      },
      {
        id: "eb-9",
        membershipId: "mem-damien",
        badgeKey: "all_rounder",
        earnedAt: "2025-09-10",
        characterId: "child-leo",
      },
      {
        id: "eb-10",
        membershipId: "mem-damien",
        badgeKey: "team_effort",
        earnedAt: "2025-08-19",
        characterId: "child-leo",
      },
      {
        id: "eb-11",
        membershipId: "mem-damien",
        badgeKey: "diapers",
        tier: "bronze",
        earnedAt: "2025-08-22",
        characterId: "child-leo",
      },
      {
        id: "eb-12",
        membershipId: "mem-damien",
        badgeKey: "feeds",
        tier: "bronze",
        earnedAt: "2025-08-23",
        characterId: "child-leo",
      },
      {
        id: "eb-13",
        membershipId: "mem-damien",
        badgeKey: "feeds",
        tier: "silver",
        earnedAt: "2025-11-30",
        characterId: "child-leo",
      },
      {
        id: "eb-14",
        membershipId: "mem-damien",
        badgeKey: "baths",
        tier: "bronze",
        earnedAt: "2025-09-14",
        characterId: "child-leo",
      },
      {
        id: "eb-15",
        membershipId: "mem-damien",
        badgeKey: "medicine",
        tier: "bronze",
        earnedAt: "2025-10-01",
        characterId: "child-leo",
      },
      {
        id: "eb-16",
        membershipId: "mem-damien",
        badgeKey: "night_shift",
        tier: "bronze",
        earnedAt: "2025-08-28",
        characterId: "child-leo",
      },
      {
        id: "eb-17",
        membershipId: "mem-damien",
        badgeKey: "measurements",
        tier: "bronze",
        earnedAt: "2025-08-18",
        characterId: "child-leo",
      },
      {
        id: "eb-18",
        membershipId: "mem-damien",
        badgeKey: "measurements",
        tier: "silver",
        earnedAt: "2026-10-14",
        characterId: "child-leo",
      },
      {
        id: "eb-19",
        membershipId: "mem-damien",
        badgeKey: "unlocks",
        tier: "bronze",
        earnedAt: "2025-11-12",
        characterId: "child-leo",
      },
      {
        id: "eb-20",
        membershipId: "mem-damien",
        badgeKey: "unlocks",
        tier: "silver",
        earnedAt: "2026-12-09",
        characterId: "child-leo",
      },
      {
        id: "eb-21",
        membershipId: "mem-damien",
        badgeKey: "active_days",
        tier: "bronze",
        earnedAt: "2025-08-25",
        characterId: "child-leo",
      },
      {
        id: "eb-22",
        membershipId: "mem-damien",
        badgeKey: "active_days",
        tier: "silver",
        earnedAt: "2025-09-28",
        characterId: "child-leo",
      },
      {
        id: "eb-23",
        membershipId: "mem-damien",
        badgeKey: "active_days",
        tier: "gold",
        earnedAt: "2026-04-12",
        characterId: "child-leo",
      },
      // Mamie Hélène (for previewing another Caregiver's shelf under badge.view: earned only, zero counts!)
      {
        id: "eb-h-1",
        membershipId: "mem-helene",
        badgeKey: "welcome_saga",
        earnedAt: "2025-08-19",
        characterId: null,
      },
      {
        id: "eb-h-2",
        membershipId: "mem-helene",
        badgeKey: "first_diaper",
        earnedAt: "2025-08-20",
        characterId: "child-leo",
      },
      {
        id: "eb-h-3",
        membershipId: "mem-helene",
        badgeKey: "first_unlock",
        earnedAt: "2026-04-11",
        characterId: "child-leo",
      },
      {
        id: "eb-h-4",
        membershipId: "mem-helene",
        badgeKey: "diapers",
        tier: "bronze",
        earnedAt: "2026-05-10",
        characterId: "child-leo",
      },
      {
        id: "eb-h-5",
        membershipId: "mem-helene",
        badgeKey: "feeds",
        tier: "bronze",
        earnedAt: "2026-03-18",
        characterId: "child-leo",
      },
      {
        id: "eb-h-6",
        membershipId: "mem-helene",
        badgeKey: "active_days",
        tier: "bronze",
        earnedAt: "2026-01-04",
        characterId: "child-leo",
      },
    ],
    roles: [
      {
        id: "role-guardian",
        name: "Guardian",
        isGuardian: true,
        rights: ALL_GRANTABLE_RIGHTS,
      },
      {
        id: "role-caregiver",
        name: "Caregiver",
        isGuardian: false,
        rights: [
          "child.view",
          "profile.view",
          "pregnancy.view",
          "memory.view",
          "measurement.view",
          "unlock.view",
          "action.view",
          "badge.view",
          "memory.add",
          "measurement.add",
          "unlock.add",
          "action.log",
        ],
      },
      {
        id: "role-grandparent",
        name: "Grand-parent",
        isGuardian: false,
        rights: [
          "child.view",
          "profile.view",
          "pregnancy.view",
          "memory.view",
          "measurement.view",
          "unlock.view",
          "badge.view",
          "memory.add",
          "unlock.add",
          "action.log",
          "action.view",
        ],
      },
      {
        id: "role-nanny",
        name: "Nounou",
        isGuardian: false,
        rights: [
          "child.view",
          "profile.view",
          "action.view",
          "action.log",
          "memory.view",
          "memory.add",
        ],
      },
    ],
    circles: [
      {
        id: "cir-close",
        name: "Famille proche",
        memberIds: ["mem-damien", "mem-claire"],
      },
      {
        id: "cir-grandparents",
        name: "Grands-parents",
        memberIds: ["mem-damien", "mem-claire", "mem-helene"],
      },
    ],
    members: [
      {
        id: "mem-damien",
        displayName: "Damien",
        relationshipLabel: "Papa",
        roleId: "role-guardian",
        scopeKind: "all",
        scopedCharacterIds: [],
        status: "active",
      },
      {
        id: "mem-claire",
        displayName: "Claire",
        relationshipLabel: "Maman",
        roleId: "role-guardian",
        scopeKind: "all",
        scopedCharacterIds: [],
        status: "active",
      },
      {
        id: "mem-helene",
        displayName: "Hélène",
        relationshipLabel: "Mamie",
        roleId: "role-grandparent",
        scopeKind: "all",
        scopedCharacterIds: [],
        status: "active",
      },
      {
        id: "mem-sofia",
        displayName: "Sofia",
        relationshipLabel: "Nounou",
        roleId: "role-nanny",
        scopeKind: "selected",
        scopedCharacterIds: ["child-leo"], // Noisette Pregnancy stays private!
        status: "active",
      },
      {
        id: "mem-lucas",
        displayName: "Lucas",
        relationshipLabel: "Parrain",
        roleId: "role-caregiver",
        scopeKind: "selected",
        scopedCharacterIds: ["child-leo"],
        status: "former",
      },
    ],
    invites: [
      {
        id: "inv-1",
        code: "SPRT-7K2Q",
        relationshipLabel: "Papi",
        roleId: "role-grandparent",
        scopeKind: "all",
        scopedCharacterIds: [],
        circleIds: ["cir-grandparents"],
        expiresAt: "2027-01-06",
        createdByMembershipId: "mem-claire",
      },
    ],
    notifications: [
      {
        id: "notif-1",
        category: "family_moments",
        title: {
          fr: "3 moments récents pour Thierry Bernard",
          en: "3 recent moments for Thierry Bernard",
        },
        body: {
          fr: "Claire a noté le mot « bouba-pain » + 2 jalons (groupés sur 5 min).",
          en: "Claire added memory 'bouba-pain' + 2 Milestone Unlocks (~5m batch).",
        },
        createdAtLabel: { fr: "Ce soir · 22h18", en: "Tonight · 22:18" },
        date: "2026-12-30",
        unread: true,
        batchedCount: 3,
        heldByQuietHours: true,
        characterId: "child-leo",
      },
      {
        id: "notif-2",
        category: "family_moments",
        title: {
          fr: "Nouvelle pointure pour Thierry Bernard : EU 21 !",
          en: "Measurement level-up for Thierry Bernard: EU 21!",
        },
        body: {
          fr: "Passage de EU 20 à EU 21 enregistré lors du bilan du 14 déc.",
          en: "Stepped up from EU 20 to EU 21 during the 14 Dec check-up.",
        },
        createdAtLabel: { fr: "14 déc.", en: "14 Dec" },
        date: "2026-12-14",
        unread: true,
        characterId: "child-leo",
      },
      {
        id: "notif-3",
        category: "my_badges",
        title: {
          fr: "Badge débloqué : Chercheur de talents · Argent",
          en: "Badge unlocked: Skill Seeker · Silver",
        },
        body: {
          fr: "15 jalons débloqués en direct au sein de la Famille Pasquier.",
          en: "15 non-backfilled Milestone Unlocks recorded across the Family.",
        },
        createdAtLabel: { fr: "9 déc.", en: "9 Dec" },
        date: "2026-12-09",
        unread: false,
        characterId: "child-leo",
      },
      {
        id: "notif-4",
        category: "governance",
        title: {
          fr: "Invitation SPRT-7K2Q générée par Claire",
          en: "Invite SPRT-7K2Q created by Claire",
        },
        body: {
          fr: "Pré-remplie : Papi · Rôle Grand-parent · Cercle Grands-parents (expire dans 7 j).",
          en: "Pre-filled: Papi · Grand-parent Role · Grandparents Circle (7-day expiry).",
        },
        createdAtLabel: { fr: "Hier", en: "Yesterday" },
        date: "2026-12-29",
        unread: false,
      },
    ],
    notificationPrefs: {
      webPushThisDevice: true,
      quietHoursEnabled: true,
      quietHoursStart: "22:00",
      quietHoursEnd: "08:00",
      timezone: "Europe/Zurich",
      categories: {
        family_moments: true,
        my_badges: true,
        governance_push: true,
      },
    },
  };
}

export interface DerivedMeasurementItem {
  kind: MeasurementKind;
  latest?: MeasurementRecord;
  previous?: MeasurementRecord;
  history: MeasurementRecord[];
  deltaText: string | null;
  isStale: boolean;
}

export interface DerivedCharacterView {
  activeEntity: CharacterEntity;
  rewindMinDate: string;
  rewindMaxDate: string;
  isRewound: boolean;
  isPreSproutRewind: boolean; // True when viewing a Child rewound prior to birthDate!
  effectivePregnancy: PregnancyProfile | null;
  pregnancyWeek: number;
  ChildAsOfDate: {
    child: ChildProfile;
    effectiveName: string;
    effectivePetName?: string;
    chronologicalMonths: number;
    correctedMonths: number;
    earlyWeeks: number;
  } | null;
  measurementsByKind: DerivedMeasurementItem[];
  skillTreeNodes: MilestoneNodeView[];
  sagaEntries: SagaEntry[];
  catchUpMilestones: MilestoneNodeView[];
  careLogEntries: CaregiverActionRecord[];
}

export function getMemberDisplay(
  store: PrototypeStore,
  membershipId: string,
): string {
  const m = store.members.find((x) => x.id === membershipId);
  if (!m) return "Proche";
  return `${m.displayName} (${m.relationshipLabel})`;
}

export function deriveCharacterView(
  store: PrototypeStore,
  locale: Locale,
): DerivedCharacterView {
  const child =
    store.children.find((c) => c.id === store.activeCharacterId) ?? null;
  const directPregnancy =
    store.pregnancies.find((p) => p.id === store.activeCharacterId) ?? null;
  const linkedPregnancy = child?.pregnancyId
    ? (store.pregnancies.find((p) => p.id === child.pregnancyId) ?? null)
    : null;

  const activeEntity: CharacterEntity =
    child ?? directPregnancy ?? store.children[0];

  // Rewind bounds (ADR-0005): first Prologue entry (or birth) to TODAY
  let rewindMinDate = PROTOTYPE_TODAY;
  if (child) {
    const prologueMemories = linkedPregnancy
      ? store.memories.filter((m) => m.characterId === linkedPregnancy.id)
      : [];
    if (prologueMemories.length > 0) {
      const earliest = prologueMemories.reduce(
        (min, m) => (m.date < min ? m.date : min),
        prologueMemories[0].date,
      );
      rewindMinDate = earliest;
    } else {
      rewindMinDate = child.birthDate;
    }
  } else if (directPregnancy) {
    rewindMinDate = directPregnancy.conceptionStartDate;
  }

  const clampedRewind =
    store.rewindDate < rewindMinDate
      ? rewindMinDate
      : store.rewindDate > PROTOTYPE_TODAY
        ? PROTOTYPE_TODAY
        : store.rewindDate;

  const isRewound = clampedRewind < PROTOTYPE_TODAY;
  const isPreSproutRewind = Boolean(child && clampedRewind < child.birthDate);

  const effectivePregnancy = directPregnancy ?? linkedPregnancy;
  const pregnancyWeek = effectivePregnancy
    ? Math.max(
        1,
        Math.min(
          41,
          Math.floor(
            daysBetween(
              effectivePregnancy.conceptionStartDate,
              clampedRewind,
            ) / 7,
          ),
        ),
      )
    : 32;

  // Reconstruct Child profile fields from Change log as of clampedRewind (ADR-0005)
  let childContext: DerivedCharacterView["ChildAsOfDate"] = null;
  if (child && !isPreSproutRewind) {
    let effectiveName = child.name;
    let effectivePetName = child.petName;
    const futureChanges = store.profileChanges
      .filter((ch) => ch.characterId === child.id && ch.changedAt > clampedRewind)
      .sort((a, b) => (a.changedAt > b.changedAt ? 1 : -1));
    for (const ch of futureChanges) {
      if (ch.field === "petName") {
        effectivePetName = ch.oldValue;
      }
      if (ch.field === "name") {
        effectiveName = ch.oldValue;
      }
    }
    const ages = computeAgesAtDate(child, clampedRewind);
    childContext = {
      child,
      effectiveName,
      effectivePetName,
      chronologicalMonths: ages.chronologicalMonths,
      correctedMonths: ages.correctedMonths,
      earlyWeeks: ages.earlyWeeks,
    };
  }

  // Measurements as of clampedRewind
  const measurementsByKind: DerivedMeasurementItem[] = child && !isPreSproutRewind
    ? MEASUREMENT_SPECS.map((spec) => {
        const history = store.measurements
          .filter(
            (m) =>
              m.childId === child.id &&
              m.kind === spec.kind &&
              !m.softDeleted &&
              m.date <= clampedRewind,
          )
          .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
        const latest = history[history.length - 1];
        const previous = history.length >= 2 ? history[history.length - 2] : undefined;
        const deltaText = latest
          ? formatMeasurementDelta(latest, previous, locale)
          : null;
        const isStale = latest
          ? daysBetween(latest.date, clampedRewind) > spec.staleDaysAt16m
          : true;
        return {
          kind: spec.kind,
          latest,
          previous,
          history,
          deltaText,
          isStale,
        };
      })
    : [];

  // Skill tree nodes as of clampedRewind (ADR-0003 & ADR-0005)
  const skillTreeNodes: MilestoneNodeView[] =
    child && childContext
      ? milestones
          .filter((ms) => !ms.retired)
          .map((ms) => {
            const unlock = store.unlocks.find((u) => {
              if (u.childId !== child.id || u.milestoneKey !== ms.key) {
                return false;
              }
              if (u.precision === "unknown" || !u.date) {
                // ADR-0005: undated Unlocks count from their Milestone's typicalBy age
                return childContext.correctedMonths >= ms.typicalBy;
              }
              return u.date <= clampedRewind;
            });

            if (unlock) {
              return { milestone: ms, state: "unlocked", unlock };
            }
            if (childContext.correctedMonths >= ms.emergesAt) {
              return { milestone: ms, state: "next_up" };
            }
            return { milestone: ms, state: "upcoming" };
          })
      : [];

  // Catch-up quest gap (typicalBy <= correctedAgeMonths, not unlocked, not actively dismissed)
  const catchUpMilestones: MilestoneNodeView[] =
    child && childContext
      ? skillTreeNodes.filter((node) => {
          if (node.state === "unlocked") return false;
          if (node.milestone.typicalBy > childContext.correctedMonths) {
            return false;
          }
          const dismissed = store.catchUpDismissals.some(
            (d) =>
              d.childId === child.id &&
              d.milestoneKey === node.milestone.key &&
              childContext.correctedMonths < d.expiresAtAgeMonths,
          );
          return !dismissed;
        })
      : [];

  // Saga merged timeline (ADR-0002 & #18), filtered by effective viewer's Rights & Circles
  const viewer = getEffectiveViewerContext(store);
  const sagaEntries: SagaEntry[] = [];

  const pushMemoryToSaga = (mem: MemoryRecord) => {
    if (!viewer.can("memory.view")) return;
    if (mem.date > clampedRewind) return;
    if (mem.audience !== "everyone") {
      const allowed = mem.audience.some((cid) => viewer.memberCircleIds.has(cid));
      if (!allowed) return;
    }
    const audienceLabel =
      mem.audience === "everyone"
        ? locale === "fr"
          ? "Tout le monde"
          : "Everyone"
        : mem.audience
            .map(
              (cid) =>
                store.circles.find((c) => c.id === cid)?.name ?? cid,
            )
            .join(", ");
    sagaEntries.push({
      id: `saga-mem-${mem.id}`,
      sourceId: mem.id,
      date: mem.date,
      sortWeight: 50,
      kind: "memory",
      title: mem.title,
      detail: mem.note,
      tags: mem.tags,
      photos: mem.photos,
      attachments: mem.attachments,
      audienceLabel,
      authorLabel: getMemberDisplay(store, mem.authorMembershipId),
      authorMembershipId: mem.authorMembershipId,
      backfilled: mem.backfilled,
      isPrologue: mem.isPrologue,
    });
  };

  if (directPregnancy) {
    store.memories
      .filter((m) => m.characterId === directPregnancy.id)
      .forEach(pushMemoryToSaga);
  } else if (child) {
    // Include linked Pregnancy Prologue Memories + Child Memories
    store.memories
      .filter(
        (m) =>
          m.characterId === child.id ||
          (linkedPregnancy && m.characterId === linkedPregnancy.id),
      )
      .forEach(pushMemoryToSaga);

    // Sprout event
    if (child.birthDate <= clampedRewind) {
      const sproutSize = getPrologueSizeForWeek(child.gestationalWeeksAtBirth);
      sagaEntries.push({
        id: `saga-sprout-${child.id}`,
        date: child.birthDate,
        sortWeight: 90,
        kind: "sprout",
        title:
          locale === "fr"
            ? `Éclosion de ${child.name}`
            : `${child.name} sprouted!`,
        subtitle:
          locale === "fr"
            ? `${child.gestationalWeeksAtBirth} semaines de grossesse · Fin du Prologue (${t(sproutSize.name, locale)})`
            : `${child.gestationalWeeksAtBirth} wks gestation · Prologue complete (${t(sproutSize.name, locale)})`,
        detail:
          locale === "fr"
            ? `Le Prologue de « Crevette » rejoint désormais la Saga de ${child.name} comme histoire partagée.`
            : `Crevette's Pregnancy Prologue is now woven into ${child.name}'s Saga as shared history.`,
      });
    }

    // Milestone unlocks
    if (viewer.can("unlock.view")) {
      for (const u of store.unlocks) {
        if (u.childId !== child.id) continue;
        const ms = milestones.find((m) => m.key === u.milestoneKey);
        if (!ms) continue;
        const effectiveDate =
          u.precision === "unknown" || !u.date
            ? addMonthsApprox(child.birthDate, ms.typicalBy)
            : u.date;
        if (effectiveDate > clampedRewind) continue;

        const branchInfo = BRANCH_META.find((b) => b.key === ms.branch);
        sagaEntries.push({
          id: `saga-un-${u.id}`,
          date: effectiveDate,
          sortWeight: 60,
          kind: "unlock",
          branch: ms.branch,
          title: t(ms.title, locale),
          subtitle: branchInfo ? t(branchInfo.label, locale) : ms.branch,
          detail: u.note ? `${t(ms.flavor, locale)} — « ${u.note} »` : t(ms.flavor, locale),
          authorLabel: getMemberDisplay(store, u.unlockedByMembershipId),
          backfilled: u.backfilled,
          undatedLabel:
            u.precision === "unknown"
              ? locale === "fr"
                ? `Quelque part avant ${ms.typicalBy} mois`
                : `Sometime before ${ms.typicalBy} mo`
              : undefined,
        });
      }
    }

    // Daily-grouped Measurements + Level-up lines (#5)
    if (viewer.can("measurement.view")) {
      const childMs = store.measurements
        .filter(
          (m) =>
            m.childId === child.id && !m.softDeleted && m.date <= clampedRewind,
        )
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

      const prevStepByKind = new Map<MeasurementKind, string>();
      const groupedByDate = new Map<
        string,
        {
          items: MeasurementRecord[];
          levelUps: string[];
          allBackfilled: boolean;
        }
      >();

      for (const m of childMs) {
        let bucket = groupedByDate.get(m.date);
        if (!bucket) {
          bucket = { items: [], levelUps: [], allBackfilled: true };
          groupedByDate.set(m.date, bucket);
        }
        bucket.items.push(m);
        if (!m.backfilled) bucket.allBackfilled = false;

        if (m.stepValue) {
          const prev = prevStepByKind.get(m.kind);
          if (prev && prev !== m.stepValue) {
            const formatted = formatMeasurementValue(m, locale);
            if (m.kind === "shoe_size") {
              bucket.levelUps.push(
                locale === "fr"
                  ? `Nouvelle pointure : ${formatted} !`
                  : `New shoe size: ${formatted}!`,
              );
            } else if (m.kind === "clothing_size") {
              bucket.levelUps.push(
                locale === "fr"
                  ? `Équipement niveau supérieur : ${formatted} !`
                  : `Gear level-up: ${formatted}!`,
              );
            } else {
              bucket.levelUps.push(
                locale === "fr"
                  ? `Cheveux : ${formatted}`
                  : `Hair update: ${formatted}`,
              );
            }
          }
          prevStepByKind.set(m.kind, m.stepValue);
        }
      }

      for (const [date, group] of groupedByDate.entries()) {
        const summaryParts = group.items.map((item) =>
          formatMeasurementValue(item, locale),
        );
        sagaEntries.push({
          id: `saga-ms-${date}`,
          date,
          sortWeight: 40,
          kind: "measurement_day",
          title:
            date === child.birthDate
              ? locale === "fr"
                ? "Mesures de naissance"
                : "Birth stats"
              : locale === "fr"
                ? "Bilan de croissance"
                : "Growth check-up",
          detail: summaryParts.join(" · "),
          levelUpLines: group.levelUps,
          authorLabel: getMemberDisplay(
            store,
            group.items[0].authorMembershipId,
          ),
          backfilled: group.allBackfilled,
        });
      }
    }

    // Character-triggered Badges (#8)
    if (viewer.can("badge.view")) {
      for (const eb of store.earnedBadges) {
        if (eb.characterId !== child.id || eb.earnedAt > clampedRewind) continue;
        const track = BADGE_TRACKS.find((tr) => tr.key === eb.badgeKey);
        const standalone = STANDALONE_BADGES.find((st) => st.key === eb.badgeKey);
        const badgeTitle = track
          ? `${t(track.title, locale)} · ${eb.tier ? t(BADGE_TIER_LABELS[eb.tier], locale) : ""}`
          : standalone
            ? t(standalone.title, locale)
            : eb.badgeKey;
        const holder = getMemberDisplay(store, eb.membershipId);
        sagaEntries.push({
          id: `saga-badge-${eb.id}`,
          date: eb.earnedAt,
          sortWeight: 30,
          kind: "badge",
          title: badgeTitle,
          detail:
            locale === "fr"
              ? `Reconnaissance obtenue par ${holder}`
              : `Earned by ${holder}`,
          authorLabel: holder,
        });
      }
    }
  }

  // Profile changes (Change log — hidden by default in UI filter)
  const relevantCharIds = new Set<string>([activeEntity.id]);
  if (linkedPregnancy) relevantCharIds.add(linkedPregnancy.id);
  if (viewer.can("history.view")) {
    for (const ch of store.profileChanges) {
      if (!relevantCharIds.has(ch.characterId) || ch.changedAt > clampedRewind) {
        continue;
      }
      sagaEntries.push({
        id: `saga-chg-${ch.id}`,
        date: ch.changedAt,
        sortWeight: 10,
        kind: "profile_change",
        title:
          locale === "fr"
            ? `${t(ch.fieldLabel, locale)} modifié`
            : `${t(ch.fieldLabel, locale)} updated`,
        detail: `${ch.oldValue} → ${ch.newValue}`,
        authorLabel: getMemberDisplay(store, ch.changedByMembershipId),
      });
    }
  }

  sagaEntries.sort((a, b) => {
    if (a.date !== b.date) return a.date > b.date ? -1 : 1;
    return b.sortWeight - a.sortWeight;
  });

  // Caregiver quick-log feed (filtered by active Child & Rewind date; never in Saga!)
  const careLogEntries =
    child && viewer.can("action.view")
      ? store.careActions
          .filter(
            (act) =>
              act.childId === child.id &&
              !act.softDeleted &&
              act.localDate <= clampedRewind,
          )
          .sort((a, b) =>
            a.occurredAtIso > b.occurredAtIso ? -1 : 1,
          )
      : [];

  return {
    activeEntity,
    rewindMinDate,
    rewindMaxDate: PROTOTYPE_TODAY,
    isRewound,
    isPreSproutRewind,
    effectivePregnancy,
    pregnancyWeek,
    ChildAsOfDate: childContext,
    measurementsByKind,
    skillTreeNodes,
    sagaEntries,
    catchUpMilestones,
    careLogEntries,
  };
}

export interface TrackProgressView {
  key: string;
  title: string;
  triggerLabel: string;
  count: number;
  highestTier: BadgeTier | null;
  nextTier: BadgeTier | null;
  nextThreshold: number | null;
  progressPct: number;
  thresholds: readonly [number, number, number, number];
}

export function deriveBadgeShelfForMember(
  store: PrototypeStore,
  membershipId: string,
  locale: Locale,
) {
  const isOwnShelf =
    !store.previewAsMembershipId &&
    membershipId === store.currentViewerMembershipId;
  const base = store.baseActionCounts[membershipId] ?? {
    diaper: 0,
    feed: 0,
    bath: 0,
    medicine: 0,
    night_shift: 0,
    active_days: 1,
  };

  const measurementCount = store.measurements.filter(
    (m) =>
      m.authorMembershipId === membershipId &&
      !m.backfilled &&
      !m.softDeleted &&
      m.date <= store.rewindDate,
  ).length;

  const unlockCount = store.unlocks.filter(
    (u) =>
      u.unlockedByMembershipId === membershipId &&
      !u.backfilled &&
      (u.date ? u.date <= store.rewindDate : false),
  ).length;

  const countsByTrack: Record<string, number> = {
    diapers: base.diaper,
    feeds: base.feed,
    baths: base.bath,
    medicine: base.medicine,
    night_shift: base.night_shift,
    measurements: measurementCount,
    unlocks: unlockCount,
    active_days: base.active_days,
  };

  const earnedForMember = store.earnedBadges.filter(
    (eb) => eb.membershipId === membershipId && eb.earnedAt <= store.rewindDate,
  );

  const tracks: TrackProgressView[] = BADGE_TRACKS.map((tr) => {
    const count = countsByTrack[tr.key] ?? 0;
    let highestTier: BadgeTier | null = null;
    for (const tier of BADGE_TIERS) {
      const idx = BADGE_TIERS.indexOf(tier);
      const earned =
        earnedForMember.some(
          (eb) => eb.badgeKey === tr.key && eb.tier === tier,
        ) || count >= tr.thresholds[idx];
      if (earned) highestTier = tier;
    }
    const nextIdx = highestTier ? BADGE_TIERS.indexOf(highestTier) + 1 : 0;
    const nextTier = nextIdx < BADGE_TIERS.length ? BADGE_TIERS[nextIdx] : null;
    const nextThreshold =
      nextIdx < tr.thresholds.length ? tr.thresholds[nextIdx] : null;
    const prevThreshold =
      nextIdx > 0 ? tr.thresholds[nextIdx - 1] : 0;
    const progressPct = nextThreshold
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((count - prevThreshold) / (nextThreshold - prevThreshold)) * 100,
            ),
          ),
        )
      : 100;

    return {
      key: tr.key,
      title: t(tr.title, locale),
      triggerLabel: t(tr.triggerLabel, locale),
      count,
      highestTier,
      nextTier,
      nextThreshold,
      progressPct,
      thresholds: tr.thresholds,
    };
  });

  const standalones = STANDALONE_BADGES.map((st) => {
    const record = earnedForMember.find((eb) => eb.badgeKey === st.key);
    return {
      spec: st,
      earned: Boolean(record),
      earnedAt: record?.earnedAt,
    };
  });

  return {
    isOwnShelf,
    tracks,
    standalones,
    earnedForMember,
  };
}

export function formatActionSummary(
  act: CaregiverActionRecord,
  locale: Locale,
): string {
  const spec = ACTION_SPECS.find((s) => s.kind === act.kind);
  const base = spec ? t(spec.label, locale) : act.kind;
  const parts: string[] = [base];

  if (act.kind === "diaper" && act.diaperSubtype) {
    const map = {
      wet: { fr: "mouillée", en: "wet" },
      dirty: { fr: "selles", en: "dirty" },
      both: { fr: "mixte", en: "both" },
    } as const;
    parts.push(map[act.diaperSubtype][locale]);
  }
  if (act.kind === "feed") {
    if (act.feedSubtype) {
      const map = {
        breast: { fr: "allaitement", en: "breast" },
        bottle: { fr: "biberon", en: "bottle" },
        solids: { fr: "solides", en: "solids" },
      } as const;
      parts.push(map[act.feedSubtype][locale]);
    }
    if (act.amountMl) parts.push(`${act.amountMl} ml`);
  }
  if (act.kind === "medicine") {
    if (act.medicineName) parts.push(act.medicineName);
    if (act.dose) parts.push(act.dose);
  }
  return parts.join(" · ");
}
