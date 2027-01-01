import {
  milestones,
  type Branch,
  type Era,
  type Localized,
} from "@convex/milestones/catalog";
import type { GrantableRight } from "../lib/rights";
import type { ActionKind, BadgeTier, Locale, MeasurementKind } from "./types";

export { milestones };

export const MAX_EXPECTED_BABIES = 4;

export function t(loc: Localized, locale: Locale): string {
  return loc[locale];
}

export const LOCALIZED_RIGHT_GROUPS: ReadonlyArray<{
  label: Localized;
  rights: ReadonlyArray<{ key: GrantableRight; label: Localized }>;
}> = [
  {
    label: { fr: "Consultation", en: "View" },
    rights: [
      { key: "child.view", label: { fr: "Voir les enfants", en: "View Children" } },
      { key: "profile.view", label: { fr: "Voir la fiche personnage", en: "View Character sheet" } },
      { key: "pregnancy.view", label: { fr: "Voir la grossesse et le Prologue", en: "View Pregnancy & Prologue" } },
      { key: "memory.view", label: { fr: "Voir les souvenirs", en: "View Memories" } },
      { key: "measurement.view", label: { fr: "Voir les mesures", en: "View Measurements" } },
      { key: "unlock.view", label: { fr: "Voir l'arbre et les jalons", en: "View Skill tree & Unlocks" } },
      { key: "action.view", label: { fr: "Voir les soins des proches", en: "View others' care logs" } },
      { key: "badge.view", label: { fr: "Voir les badges des proches", en: "View others' Badges" } },
      { key: "history.view", label: { fr: "Voir l'historique du profil", en: "View profile history" } },
    ],
  },
  {
    label: { fr: "Contribution", en: "Add" },
    rights: [
      { key: "memory.add", label: { fr: "Ajouter des souvenirs", en: "Add Memories" } },
      { key: "measurement.add", label: { fr: "Noter des mesures", en: "Add Measurements" } },
      { key: "unlock.add", label: { fr: "Débloquer des jalons", en: "Unlock Milestones" } },
      { key: "action.log", label: { fr: "Enregistrer des soins", en: "Log care actions" } },
    ],
  },
  {
    label: { fr: "Délégation", en: "Delegated" },
    rights: [
      { key: "entries.moderate", label: { fr: "Modérer les entrées des proches", en: "Moderate others' entries" } },
      { key: "members.invite", label: { fr: "Inviter des proches (sous-ensemble)", en: "Invite members (subset only)" } },
    ],
  },
];

export function parseValidatedNumericMeasurement(
  kind: MeasurementKind,
  rawInput: string,
  locale: Locale,
): { ok: true; storedValue: number } | { ok: false; error: string } {
  const cleaned = rawInput.trim().replace(",", ".");
  if (!cleaned) {
    return {
      ok: false,
      error: locale === "fr" ? "Saisissez une valeur numérique." : "Enter a numeric value.",
    };
  }
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    return {
      ok: false,
      error:
        locale === "fr"
          ? "Utilisez uniquement des chiffres (ex. 10,4 ou 79,5)."
          : "Use numbers only (e.g. 10.4 or 79.5).",
    };
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      error: locale === "fr" ? "Valeur invalide." : "Invalid number.",
    };
  }
  const spec = MEASUREMENT_SPECS.find((s) => s.kind === kind);
  let stored = parsed;
  if (kind === "weight") stored = Math.round(parsed * 1000);
  else if (kind === "length_height" || kind === "head_circumference") stored = Math.round(parsed * 10);
  else if (kind === "teeth_count") stored = Math.round(parsed);

  if (spec?.minNumeric !== undefined && stored < spec.minNumeric) {
    const minDisp =
      kind === "weight"
        ? `${spec.minNumeric / 1000} kg`
        : kind === "length_height" || kind === "head_circumference"
          ? `${spec.minNumeric / 10} cm`
          : `${spec.minNumeric}`;
    return {
      ok: false,
      error:
        locale === "fr"
          ? `Valeur trop basse (minimum ${minDisp}).`
          : `Value too low (minimum ${minDisp}).`,
    };
  }
  if (spec?.maxNumeric !== undefined && stored > spec.maxNumeric) {
    const maxDisp =
      kind === "weight"
        ? `${spec.maxNumeric / 1000} kg`
        : kind === "length_height" || kind === "head_circumference"
          ? `${spec.maxNumeric / 10} cm`
          : `${spec.maxNumeric}`;
    return {
      ok: false,
      error:
        locale === "fr"
          ? `Valeur trop élevée (maximum ${maxDisp}).`
          : `Value too high (maximum ${maxDisp}).`,
    };
  }
  return { ok: true, storedValue: stored };
}

export const BRANCH_META: ReadonlyArray<{
  key: Branch;
  label: Localized;
  shortDesc: Localized;
  accentVar: string;
}> = [
  {
    key: "movement",
    label: { fr: "Mouvement", en: "Movement" },
    shortDesc: {
      fr: "Motricité globale & fine",
      en: "Gross & fine motor",
    },
    accentVar: "var(--p-branch-movement)",
  },
  {
    key: "cognitive",
    label: { fr: "Esprit", en: "Mind" },
    shortDesc: {
      fr: "Curiosité, logique & jeu",
      en: "Curiosity, problem-solving & play",
    },
    accentVar: "var(--p-branch-mind)",
  },
  {
    key: "social",
    label: { fr: "Cœur", en: "Heart" },
    shortDesc: {
      fr: "Liens, sourires & empathie",
      en: "Bonds, smiles & empathy",
    },
    accentVar: "var(--p-branch-heart)",
  },
  {
    key: "language",
    label: { fr: "Voix", en: "Voice" },
    shortDesc: {
      fr: "Sons, mots & récits",
      en: "Sounds, words & stories",
    },
    accentVar: "var(--p-branch-voice)",
  },
  {
    key: "selfcare",
    label: { fr: "Savoir-faire", en: "Craft" },
    shortDesc: {
      fr: "Sommeil, repas & autonomie",
      en: "Sleep, meals & autonomy",
    },
    accentVar: "var(--p-branch-craft)",
  },
];

export const ERA_META: ReadonlyArray<{
  key: Era;
  label: Localized;
  ageBand: Localized;
  minMonths: number;
  maxMonths: number;
}> = [
  {
    key: "baby",
    label: { fr: "Bébé", en: "Baby" },
    ageBand: { fr: "0–1 an", en: "0–1 yr" },
    minMonths: 0,
    maxMonths: 12,
  },
  {
    key: "toddler",
    label: { fr: "Bambin", en: "Toddler" },
    ageBand: { fr: "1–3 ans", en: "1–3 yrs" },
    minMonths: 12,
    maxMonths: 36,
  },
  {
    key: "little_one",
    label: { fr: "Petit aventurier", en: "Little one" },
    ageBand: { fr: "3–6 ans", en: "3–6 yrs" },
    minMonths: 36,
    maxMonths: 72,
  },
];

export interface MeasurementKindSpec {
  kind: MeasurementKind;
  label: Localized;
  shape: "number" | "count" | "step" | "choice";
  unit?: string;
  drawsCurve: boolean;
  staleDaysAt16m: number;
  minNumeric?: number;
  maxNumeric?: number;
  steps?: ReadonlyArray<{ value: string; label: Localized; swatch?: string }>;
}

export const CLOTHING_STEPS: ReadonlyArray<{ value: string; label: Localized }> = [
  { value: "50", label: { fr: "50 · Naissance", en: "50 · Newborn" } },
  { value: "56", label: { fr: "56 · 1 mois", en: "56 · 1 mo" } },
  { value: "62", label: { fr: "62 · 3 mois", en: "62 · 3 mo" } },
  { value: "68", label: { fr: "68 · 6 mois", en: "68 · 6 mo" } },
  { value: "74", label: { fr: "74 · 9 mois", en: "74 · 9 mo" } },
  { value: "80", label: { fr: "80 · 12 mois", en: "80 · 12 mo" } },
  { value: "86", label: { fr: "86 · 18 mois", en: "86 · 18 mo" } },
  { value: "92", label: { fr: "92 · 2 ans", en: "92 · 2 yrs" } },
  { value: "98", label: { fr: "98 · 3 ans", en: "98 · 3 yrs" } },
  { value: "104", label: { fr: "104 · 4 ans", en: "104 · 4 yrs" } },
];

export const SHOE_STEPS: ReadonlyArray<{ value: string; label: Localized }> =
  Array.from({ length: 14 }, (_, idx) => {
    const size = String(15 + idx);
    return {
      value: size,
      label: { fr: `EU ${size}`, en: `EU ${size}` },
    };
  });

export const HAIR_LENGTH_STEPS: ReadonlyArray<{
  value: string;
  label: Localized;
}> = [
  { value: "bald", label: { fr: "Chauve", en: "Bald" } },
  { value: "fuzz", label: { fr: "Duvet", en: "Fuzz" } },
  { value: "short", label: { fr: "Courts", en: "Short" } },
  { value: "ear", label: { fr: "Aux oreilles", en: "Ear-length" } },
  { value: "chin", label: { fr: "Au menton", en: "Chin-length" } },
  { value: "shoulder", label: { fr: "Aux épaules", en: "Shoulder-length" } },
  { value: "long", label: { fr: "Longs", en: "Long" } },
];

export const HAIR_COLOUR_CHOICES: ReadonlyArray<{
  value: string;
  label: Localized;
  swatch: string;
}> = [
  { value: "none", label: { fr: "Aucun pour l'instant", en: "None yet" }, swatch: "#9aa59e" },
  { value: "platinum", label: { fr: "Platine", en: "Platinum" }, swatch: "#efe6c8" },
  { value: "blond", label: { fr: "Blond", en: "Blond" }, swatch: "#dfb860" },
  { value: "light_brown", label: { fr: "Châtain clair", en: "Light brown" }, swatch: "#a57848" },
  { value: "brown", label: { fr: "Châtain", en: "Brown" }, swatch: "#734d2c" },
  { value: "dark_brown", label: { fr: "Brun foncé", en: "Dark brown" }, swatch: "#47301e" },
  { value: "black", label: { fr: "Noir", en: "Black" }, swatch: "#202022" },
  { value: "red", label: { fr: "Roux", en: "Red" }, swatch: "#b8552a" },
  { value: "auburn", label: { fr: "Auburn", en: "Auburn" }, swatch: "#7d3522" },
];

export const MEASUREMENT_SPECS: ReadonlyArray<MeasurementKindSpec> = [
  {
    kind: "weight",
    label: { fr: "Poids", en: "Weight" },
    shape: "number",
    unit: "kg",
    drawsCurve: true,
    staleDaysAt16m: 90,
    minNumeric: 300,
    maxNumeric: 40000,
  },
  {
    kind: "length_height",
    label: { fr: "Taille (couchée / debout)", en: "Length / height" },
    shape: "number",
    unit: "cm",
    drawsCurve: true,
    staleDaysAt16m: 90,
    minNumeric: 250,
    maxNumeric: 1400,
  },
  {
    kind: "head_circumference",
    label: { fr: "Périmètre crânien", en: "Head circumference" },
    shape: "number",
    unit: "cm",
    drawsCurve: true,
    staleDaysAt16m: 90,
    minNumeric: 200,
    maxNumeric: 620,
  },
  {
    kind: "teeth_count",
    label: { fr: "Dents", en: "Teeth count" },
    shape: "count",
    unit: "/ 20",
    drawsCurve: false,
    staleDaysAt16m: 90,
    minNumeric: 0,
    maxNumeric: 20,
  },
  {
    kind: "clothing_size",
    label: { fr: "Taille vêtements", en: "Clothing size" },
    shape: "step",
    drawsCurve: false,
    staleDaysAt16m: 90,
    steps: CLOTHING_STEPS,
  },
  {
    kind: "shoe_size",
    label: { fr: "Pointure", en: "Shoe size" },
    shape: "step",
    drawsCurve: false,
    staleDaysAt16m: 90,
    steps: SHOE_STEPS,
  },
  {
    kind: "hair_length",
    label: { fr: "Cheveux (longueur)", en: "Hair length" },
    shape: "step",
    drawsCurve: false,
    staleDaysAt16m: 180,
    steps: HAIR_LENGTH_STEPS,
  },
  {
    kind: "hair_colour",
    label: { fr: "Cheveux (couleur)", en: "Hair colour" },
    shape: "choice",
    drawsCurve: false,
    staleDaysAt16m: 180,
    steps: HAIR_COLOUR_CHOICES,
  },
];

export const ACTION_SPECS: ReadonlyArray<{
  kind: ActionKind;
  label: Localized;
  verb: Localized;
}> = [
  {
    kind: "diaper",
    label: { fr: "Couche", en: "Diaper" },
    verb: { fr: "+ Couche", en: "+ Diaper" },
  },
  {
    kind: "feed",
    label: { fr: "Repas", en: "Feed" },
    verb: { fr: "+ Repas", en: "+ Feed" },
  },
  {
    kind: "bath",
    label: { fr: "Bain", en: "Bath" },
    verb: { fr: "+ Bain", en: "+ Bath" },
  },
  {
    kind: "medicine",
    label: { fr: "Soin / dose", en: "Medicine" },
    verb: { fr: "+ Soin", en: "+ Medicine" },
  },
];

export interface BadgeTrackSpec {
  key: string;
  title: Localized;
  triggerLabel: Localized;
  thresholds: readonly [number, number, number, number]; // Bronze, Silver, Gold, Legend
}

export const BADGE_TIERS: readonly BadgeTier[] = [
  "bronze",
  "silver",
  "gold",
  "legend",
];

export const BADGE_TIER_LABELS: Record<BadgeTier, Localized> = {
  bronze: { fr: "Bronze", en: "Bronze" },
  silver: { fr: "Argent", en: "Silver" },
  gold: { fr: "Or", en: "Gold" },
  legend: { fr: "Légende", en: "Legend" },
};

export const BADGE_TRACKS: ReadonlyArray<BadgeTrackSpec> = [
  {
    key: "diapers",
    title: { fr: "Maître des couches", en: "Diaper Master" },
    triggerLabel: { fr: "Actions couche", en: "Diaper actions" },
    thresholds: [10, 100, 500, 1000],
  },
  {
    key: "feeds",
    title: { fr: "Gardien des repas", en: "Meal Keeper" },
    triggerLabel: { fr: "Actions repas", en: "Feed actions" },
    thresholds: [10, 100, 500, 1000],
  },
  {
    key: "baths",
    title: { fr: "Capitaine bain", en: "Splash Captain" },
    triggerLabel: { fr: "Actions bain", en: "Bath actions" },
    thresholds: [5, 25, 100, 250],
  },
  {
    key: "medicine",
    title: { fr: "Maître des potions", en: "Potion Master" },
    triggerLabel: { fr: "Soins & doses", en: "Medicine logs" },
    thresholds: [5, 25, 100, 250],
  },
  {
    key: "night_shift",
    title: { fr: "Oiseau de nuit", en: "Night Owl" },
    triggerLabel: { fr: "Soins entre 00h et 05h", en: "Care logs 00:00–05:00" },
    thresholds: [5, 25, 100, 250],
  },
  {
    key: "measurements",
    title: { fr: "Scribe royal", en: "Royal Scribe" },
    triggerLabel: { fr: "Mesures notées", en: "Measurements logged" },
    thresholds: [3, 10, 25, 50],
  },
  {
    key: "unlocks",
    title: { fr: "Chercheur de talents", en: "Skill Seeker" },
    triggerLabel: { fr: "Jalons débloqués", en: "Milestone Unlocks" },
    thresholds: [3, 15, 40, 80],
  },
  {
    key: "active_days",
    title: { fr: "Main sûre", en: "Steady Hand" },
    triggerLabel: {
      fr: "Jours actifs cumulés (sans pénalité d'interruption)",
      en: "Cumulative active days (no interruption penalty)",
    },
    thresholds: [7, 30, 100, 365],
  },
];

export interface StandaloneBadgeSpec {
  key: string;
  title: Localized;
  flavor: Localized;
  hiddenUntilEarned: boolean;
}

export const STANDALONE_BADGES: ReadonlyArray<StandaloneBadgeSpec> = [
  {
    key: "welcome_saga",
    title: { fr: "Bienvenue dans la Saga", en: "Welcome to the Saga" },
    flavor: { fr: "Rejoindre ou fonder une Famille.", en: "Create or join a Family." },
    hiddenUntilEarned: false,
  },
  {
    key: "sprout_day",
    title: { fr: "Jour d'Éclosion", en: "Sprout Day" },
    flavor: { fr: "Enregistrer l'éclosion (Sprout) d'une grossesse.", en: "Record a Pregnancy Sprout." },
    hiddenUntilEarned: true,
  },
  {
    key: "first_diaper",
    title: { fr: "Baptême du feu", en: "Baptism of Fire" },
    flavor: { fr: "Première couche enregistrée.", en: "First diaper action logged." },
    hiddenUntilEarned: true,
  },
  {
    key: "first_feed",
    title: { fr: "Premier festin", en: "First Feast" },
    flavor: { fr: "Premier repas enregistré.", en: "First feed action logged." },
    hiddenUntilEarned: true,
  },
  {
    key: "first_bath",
    title: { fr: "Débuts du canard", en: "Rubber Duck Debut" },
    flavor: { fr: "Premier bain enregistré.", en: "First bath action logged." },
    hiddenUntilEarned: true,
  },
  {
    key: "first_measurement",
    title: { fr: "Dans les annales", en: "On the Record" },
    flavor: { fr: "Première mesure notée.", en: "First Measurement recorded." },
    hiddenUntilEarned: true,
  },
  {
    key: "first_unlock",
    title: { fr: "Première étincelle", en: "First Spark" },
    flavor: { fr: "Premier jalon débloqué dans l'arbre.", en: "First Milestone Unlock." },
    hiddenUntilEarned: true,
  },
  {
    key: "witching_hour",
    title: { fr: "Club de 3h du mat'", en: "3 AM Club" },
    flavor: { fr: "Un soin noté entre 02h00 et 04h00.", en: "A care action between 02:00 and 04:00." },
    hiddenUntilEarned: true,
  },
  {
    key: "all_rounder",
    title: { fr: "Touche-à-tout", en: "Jack of All Trades" },
    flavor: { fr: "Avoir utilisé les 4 types d'actions de soin.", en: "Logged all 4 starter action kinds." },
    hiddenUntilEarned: true,
  },
  {
    key: "team_effort",
    title: { fr: "Compagnie", en: "Fellowship" },
    flavor: { fr: "Deux proches actifs pour le même enfant le même jour.", en: "Two Caregivers log for the same Child on one day." },
    hiddenUntilEarned: true,
  },
  {
    key: "double_duty",
    title: { fr: "Maison pleine", en: "Full House" },
    flavor: { fr: "Prendre soin de deux enfants le même jour.", en: "Log care actions for two Children on the same day." },
    hiddenUntilEarned: true,
  },
];

export interface PrologueSizeSpec {
  minWeek: number;
  maxWeek: number;
  spriteId:
    | "seed"
    | "raspberry"
    | "lime"
    | "avocado"
    | "banana"
    | "corn"
    | "eggplant"
    | "mango_squash"
    | "pumpkin";
  name: Localized;
  approxLength: Localized;
  caption: Localized;
}

export const PROLOGUE_SIZES: ReadonlyArray<PrologueSizeSpec> = [
  {
    minWeek: 1,
    maxWeek: 7,
    spriteId: "seed",
    name: { fr: "Graine de pavot", en: "Poppy seed" },
    approxLength: { fr: "~4 mm", en: "~4 mm" },
    caption: {
      fr: "Une minuscule graine au tout début du Prologue.",
      en: "A tiny seed at the very start of the Prologue.",
    },
  },
  {
    minWeek: 8,
    maxWeek: 10,
    spriteId: "raspberry",
    name: { fr: "Framboise des bois", en: "Wild raspberry" },
    approxLength: { fr: "~2,3 cm", en: "~2.3 cm" },
    caption: {
      fr: "Votre pousse a la taille d'une framboise.",
      en: "Your sprout is the size of a raspberry.",
    },
  },
  {
    minWeek: 11,
    maxWeek: 14,
    spriteId: "lime",
    name: { fr: "Citron vert", en: "Key lime" },
    approxLength: { fr: "~6 cm", en: "~6 cm" },
    caption: {
      fr: "Votre pousse a la taille d'un citron vert.",
      en: "Your sprout is the size of a lime.",
    },
  },
  {
    minWeek: 15,
    maxWeek: 18,
    spriteId: "avocado",
    name: { fr: "Avocat", en: "Avocado" },
    approxLength: { fr: "~12 cm", en: "~12 cm" },
    caption: {
      fr: "Votre pousse a la taille d'un avocat.",
      en: "Your sprout is the size of an avocado.",
    },
  },
  {
    minWeek: 19,
    maxWeek: 22,
    spriteId: "banana",
    name: { fr: "Banane", en: "Banana" },
    approxLength: { fr: "~25 cm", en: "~25 cm" },
    caption: {
      fr: "Votre pousse a la taille d'une banane.",
      en: "Your sprout is the size of a banana.",
    },
  },
  {
    minWeek: 23,
    maxWeek: 26,
    spriteId: "corn",
    name: { fr: "Mangue / Épi doré", en: "Mango / Ear of corn" },
    approxLength: { fr: "~30 cm", en: "~30 cm" },
    caption: {
      fr: "Votre pousse a la taille d'une belle mangue.",
      en: "Your sprout is the size of a mango.",
    },
  },
  {
    minWeek: 27,
    maxWeek: 30,
    spriteId: "eggplant",
    name: { fr: "Aubergine", en: "Eggplant" },
    approxLength: { fr: "~37 cm", en: "~37 cm" },
    caption: {
      fr: "Votre pousse a la taille d'une aubergine.",
      en: "Your sprout is the size of an eggplant.",
    },
  },
  {
    minWeek: 31,
    maxWeek: 35,
    spriteId: "mango_squash",
    name: { fr: "Courge butternut", en: "Butternut squash" },
    approxLength: { fr: "~43 cm", en: "~43 cm" },
    caption: {
      fr: "Votre pousse a la taille d'une courge butternut.",
      en: "Your sprout is the size of a butternut squash.",
    },
  },
  {
    minWeek: 36,
    maxWeek: 42,
    spriteId: "pumpkin",
    name: { fr: "Petite citrouille", en: "Small pumpkin" },
    approxLength: { fr: "~49 cm", en: "~49 cm" },
    caption: {
      fr: "Prêt·e à éclore d'un jour à l'autre !",
      en: "Ready to sprout any day now!",
    },
  },
];

export function getPrologueSizeForWeek(week: number): PrologueSizeSpec {
  const clamped = Math.max(1, Math.min(42, Math.round(week)));
  return (
    PROLOGUE_SIZES.find(
      (s) => clamped >= s.minWeek && clamped <= s.maxWeek,
    ) ?? PROLOGUE_SIZES[PROLOGUE_SIZES.length - 1]
  );
}

export const PROLOGUE_STARTER_PROMPTS: ReadonlyArray<Localized> = [
  { fr: "Première échographie", en: "First ultrasound" },
  { fr: "Premier coup de pied senti", en: "First kick felt" },
  { fr: "Chambre prête", en: "Nursery ready" },
  { fr: "Annonce aux grands-parents", en: "Telling the grandparents" },
];

export const CHILD_STARTER_PROMPTS: ReadonlyArray<Localized> = [
  { fr: "Premier fou rire à table", en: "First belly laugh at dinner" },
  { fr: "Première nuit complète", en: "First quiet night" },
  { fr: "Son mot inventé préféré", en: "Favourite invented word" },
  { fr: "Sortie au parc sous la pluie", en: "Rainy park expedition" },
];
