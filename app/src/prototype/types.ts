import type { Branch, Era, Localized, Milestone } from "@convex/milestones/catalog";
import type { GrantableRight } from "../lib/rights";

export type Locale = "fr" | "en";
export type ThemePreference = "auto" | "dark" | "light";
export type ResolvedTheme = "dark" | "light";
export type VariantKey = "A" | "B" | "C";
export type AccentPalette = "emerald" | "celestial" | "lavender" | "monochrome";

export type SagaFilterKind =
  | "all"
  | "memory"
  | "unlock"
  | "measurement_day"
  | "badge"
  | "profile_change";

export interface SagaDefaultView {
  filter: SagaFilterKind;
  onlyPhotos: boolean;
  onlyVideos?: boolean;
}

export interface MemoryPhoto {
  id: string;
  url: string;
  alt: Localized;
  caption?: Localized;
}

export interface MemoryAttachment {
  id: string;
  kind: "video" | "pdf";
  label: Localized;
  meta?: string;
  posterUrl?: string;
  duration?: string;
}

export interface GalleryMediaItem {
  id: string;
  kind: "photo" | "video";
  url: string;
  alt: Localized;
  caption?: Localized;
  duration?: string;
}

export type ScreenKey =
  | "saga"
  | "tree"
  | "sheet"
  | "care"
  | "catchup"
  | "prologue"
  | "inbox"
  | "settings"
  | "invites"
  | "admin"
  | "family";

export type MeasurementKind =
  | "weight"
  | "length_height"
  | "head_circumference"
  | "teeth_count"
  | "shoe_size"
  | "clothing_size"
  | "hair_length"
  | "hair_colour";

export type ActionKind = "diaper" | "feed" | "bath" | "medicine";

export type BadgeTier = "bronze" | "silver" | "gold" | "legend";

export type UnlockPrecision = "day" | "month" | "year" | "unknown";

export type MilestoneDisplayState = "unlocked" | "next_up" | "upcoming";

export interface ExpectedBabySlot {
  slotIndex: number;
  nickname: string;
  sex?: "female" | "male" | "unrevealed";
}

export interface PregnancyProfile {
  id: string;
  kind: "pregnancy";
  conceptionStartDate: string; // YYYY-MM-DD (LMP / week 0 anchor)
  dueDate: string; // YYYY-MM-DD
  expectedCount: number;
  babies: ExpectedBabySlot[];
  sproutedIntoChildIds: string[];
  archivedAsMemorial?: boolean;
}

export interface ChildProfile {
  id: string;
  kind: "child";
  pregnancyId?: string;
  name: string;
  petName?: string;
  sex?: "female" | "male";
  birthDate: string; // YYYY-MM-DD (Sprout date)
  dueDate?: string; // YYYY-MM-DD (from Pregnancy)
  gestationalWeeksAtBirth: number; // e.g. 38 -> 2 weeks early -> drives corrected age
}

export type CharacterEntity = PregnancyProfile | ChildProfile;

export interface ProfileChangeRecord {
  id: string;
  characterId: string;
  field: "name" | "petName" | "dueDate" | "expectedCount";
  fieldLabel: Localized;
  oldValue: string;
  newValue: string;
  changedByMembershipId: string;
  changedAt: string; // YYYY-MM-DD
}

export interface MeasurementRecord {
  id: string;
  childId: string;
  kind: MeasurementKind;
  date: string; // YYYY-MM-DD
  numericValue?: number; // g for weight, mm for length/head, count for teeth
  stepValue?: string; // EU shoe/clothing step, hair length step, hair colour key
  posture?: "lying" | "standing";
  note?: string;
  authorMembershipId: string;
  backfilled: boolean;
  softDeleted?: boolean;
}

export interface MilestoneUnlockRecord {
  id: string;
  childId: string;
  milestoneKey: string;
  date?: string; // YYYY-MM-DD when precision !== 'unknown'
  precision: UnlockPrecision;
  unlockedByMembershipId: string;
  backfilled: boolean;
  note?: string;
}

export interface CatchUpDismissalRecord {
  childId: string;
  milestoneKey: string;
  dismissedAtAgeMonths: number;
  expiresAtAgeMonths: number; // +3 months of corrected age
}

export interface MemoryRecord {
  id: string;
  characterId: string; // Pregnancy id (Prologue) or Child id
  sharedChildIds?: string[];
  date: string; // YYYY-MM-DD
  title: string;
  note: string;
  tags: string[];
  photos?: MemoryPhoto[];
  attachments?: MemoryAttachment[];
  audience: "everyone" | string[]; // 'everyone' or list of Circle IDs
  authorMembershipId: string;
  isPrologue: boolean;
  backfilled?: boolean;
}

export interface CaregiverActionRecord {
  id: string;
  childId: string;
  kind: ActionKind;
  occurredAtIso: string; // ISO string
  localDate: string; // YYYY-MM-DD
  localHour: number; // 0..23
  diaperSubtype?: "wet" | "dirty" | "both";
  feedSubtype?: "breast" | "bottle" | "solids";
  amountMl?: number;
  medicineName?: string;
  dose?: string;
  note?: string;
  authorMembershipId: string;
  backfilled: boolean;
  softDeleted?: boolean;
}

export interface EarnedBadgeRecord {
  id: string;
  membershipId: string;
  badgeKey: string;
  tier?: BadgeTier;
  earnedAt: string; // YYYY-MM-DD
  characterId: string | null; // null for Family-only like welcome_saga
}

export interface FamilyRole {
  id: string;
  name: string;
  isGuardian: boolean;
  rights: GrantableRight[];
}

export interface FamilyCircle {
  id: string;
  name: string;
  memberIds: string[];
}

export interface FamilyMember {
  id: string;
  displayName: string;
  relationshipLabel: string;
  roleId: string;
  scopeKind: "all" | "selected";
  scopedCharacterIds: string[];
  status: "active" | "former";
}

export interface FamilyInvite {
  id: string;
  code: string;
  relationshipLabel: string;
  roleId: string;
  scopeKind: "all" | "selected";
  scopedCharacterIds: string[];
  circleIds: string[];
  expiresAt: string;
  createdByMembershipId: string;
}

export interface NotificationItem {
  id: string;
  category: "family_moments" | "my_badges" | "governance";
  title: Localized;
  body: Localized;
  createdAtLabel: Localized;
  date: string;
  unread: boolean;
  batchedCount?: number;
  heldByQuietHours?: boolean;
  characterId?: string;
}

export interface NotificationPreferences {
  webPushThisDevice: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // "22:00"
  quietHoursEnd: string; // "08:00"
  timezone: string;
  categories: {
    family_moments: boolean;
    my_badges: boolean;
    governance_push: boolean; // inbox always on
  };
}

export interface SagaEntry {
  id: string;
  sourceId?: string;
  date: string; // YYYY-MM-DD
  sortWeight: number;
  kind:
    | "memory"
    | "unlock"
    | "measurement_day"
    | "badge"
    | "profile_change"
    | "sprout";
  title: string;
  subtitle?: string;
  detail?: string;
  levelUpLines?: string[];
  tags?: string[];
  photos?: MemoryPhoto[];
  attachments?: MemoryAttachment[];
  audienceLabel?: string;
  authorLabel?: string;
  authorMembershipId?: string;
  backfilled?: boolean;
  isPrologue?: boolean;
  undatedLabel?: string;
  branch?: Branch;
}

export interface ToastNotice {
  id: string;
  message: string;
  tone?: "info" | "success" | "warn";
  undoLabel?: string;
  onUndo?: () => void;
}

export interface MilestoneNodeView {
  milestone: Milestone;
  state: MilestoneDisplayState;
  unlock?: MilestoneUnlockRecord;
}

export type { Branch, Era, Localized, Milestone };
