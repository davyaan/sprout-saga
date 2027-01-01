import type { GrantableRight } from "../../lib/rights";
import type { DerivedCharacterView, PrototypeStore } from "../mockState";
import type {
  AccentPalette,
  ActionKind,
  Locale,
  MeasurementKind,
  MemoryAttachment,
  MemoryPhoto,
  ResolvedTheme,
  SagaDefaultView,
  ScreenKey,
  ThemePreference,
  ToastNotice,
  UnlockPrecision,
} from "../types";

export interface PrototypeActions {
  setActiveCharacter: (id: string) => void;
  setRewindDate: (isoDate: string) => void;
  navigateScreen: (screen: ScreenKey) => void;

  /** Unified 1-tap quick care logger (always stamps today's date, triggers instant Undo toast). Returns created action id. */
  logQuickCare: (kind: ActionKind) => string;

  /** Detailed care logger (for optional details sheet). Returns created action id. */
  logCareAction: (input: {
    kind: ActionKind;
    localDate: string;
    localHour: number;
    diaperSubtype?: "wet" | "dirty" | "both";
    feedSubtype?: "breast" | "bottle" | "solids";
    amountMl?: number;
    medicineName?: string;
    dose?: string;
    note?: string;
  }) => string;
  updateCareAction: (
    id: string,
    patch: {
      kind?: ActionKind;
      localDate?: string;
      localHour?: number;
      diaperSubtype?: "wet" | "dirty" | "both";
      feedSubtype?: "breast" | "bottle" | "solids";
      amountMl?: number;
      medicineName?: string;
      dose?: string;
      note?: string;
    },
  ) => void;
  softDeleteCareAction: (id: string) => void;

  unlockMilestone: (input: {
    milestoneKey: string;
    date?: string;
    precision: UnlockPrecision;
    note?: string;
    fromCatchUp?: boolean;
  }) => void;
  removeMilestoneUnlock: (milestoneKey: string) => void;
  dismissCatchUpMilestone: (milestoneKey: string) => void;
  undoCatchUpDismissal: (milestoneKey: string) => void;

  addMeasurementBatch: (
    entries: Array<{
      kind: MeasurementKind;
      date: string;
      numericValue?: number;
      stepValue?: string;
      posture?: "lying" | "standing";
      note?: string;
      fromCatchUp?: boolean;
    }>,
  ) => void;
  softDeleteMeasurement: (measurementId: string) => void;

  addMemory: (input: {
    characterId: string;
    date: string;
    title: string;
    note: string;
    tags: string[];
    photos?: MemoryPhoto[];
    attachments?: MemoryAttachment[];
    audience: "everyone" | string[];
    isPrologue: boolean;
    backfilled?: boolean;
  }) => void;
  updateMemory: (
    memoryId: string,
    patch: { title: string; note: string; date: string; audience: "everyone" | string[] },
  ) => void;
  deleteMemory: (memoryId: string) => void;

  updatePregnancyExpectedCount: (pregnancyId: string, count: number) => void;
  updatePregnancyBabyNickname: (
    pregnancyId: string,
    slotIndex: number,
    nickname: string,
  ) => void;
  simulateSprout: (
    pregnancyId: string,
    sproutedCount: number,
    birthDate: string,
  ) => void;
  archivePregnancyMemorial: (pregnancyId: string) => void;
  addNewPregnancy: (nickname: string, dueDate: string) => void;

  toggleShowProfileChanges: () => void;
  setSagaDefaultView: (view: SagaDefaultView) => void;
  startPreviewAs: (membershipId: string) => void;
  stopPreviewAs: () => void;
  setBadgeShelfTarget: (membershipId: string) => void;
  markAllNotificationsRead: () => void;
  toggleNotificationPref: (
    field:
      | "webPushThisDevice"
      | "quietHoursEnabled"
      | "family_moments"
      | "my_badges"
      | "governance_push",
  ) => void;
  updateQuietHoursWindow: (start: string, end: string) => void;

  assignMemberRole: (membershipId: string, roleId: string) => { ok: boolean; error?: string };
  setMemberScope: (
    membershipId: string,
    scopeKind: "all" | "selected",
    scopedCharacterIds: string[],
  ) => void;
  createCustomRole: (name: string, rights: GrantableRight[]) => void;
  toggleCircleMember: (circleId: string, membershipId: string) => void;
  createInvite: (input: {
    relationshipLabel: string;
    roleId: string;
    scopeKind: "all" | "selected";
    scopedCharacterIds: string[];
    circleIds: string[];
  }) => void;
  revokeInvite: (inviteId: string) => void;
}

export interface WorldProps {
  store: PrototypeStore;
  derived: DerivedCharacterView;
  screen: ScreenKey;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  themePref: ThemePreference;
  resolvedTheme: ResolvedTheme;
  onThemePrefChange: (pref: ThemePreference) => void;
  palette: AccentPalette;
  onPaletteChange: (palette: AccentPalette) => void;
  actions: PrototypeActions;
  toast: ToastNotice | null;
  onDismissToast: () => void;
}
