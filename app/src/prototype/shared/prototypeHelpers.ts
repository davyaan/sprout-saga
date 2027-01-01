import {
  CLOTHING_STEPS,
  HAIR_COLOUR_CHOICES,
  HAIR_LENGTH_STEPS,
  MEASUREMENT_SPECS,
  SHOE_STEPS,
  t,
} from "../catalogs";
import {
  computeAgesAtDate,
  daysBetween,
  formatAgeLabel,
  PROTOTYPE_TODAY,
  type PrototypeStore,
} from "../mockState";
import type {
  ActionKind,
  CharacterEntity,
  ChildProfile,
  Locale,
  MeasurementKind,
  PregnancyProfile,
} from "../types";

export const MAX_EXPECTED_BABIES = 4;

/** Parse user-typed French or English decimals safely (rejects units like "10kg" or NaN). */
export function parseStrictNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(",", ".");
  if (!trimmed) return null;
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  const val = Number(trimmed);
  return Number.isFinite(val) ? val : null;
}

export interface MeasurementValidationResult {
  ok: boolean;
  numericValue?: number;
  error?: string;
}

export function validateMeasurementInput(
  kind: MeasurementKind,
  raw: string,
  date: string,
  birthDate: string,
  locale: Locale,
): MeasurementValidationResult {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return {
      ok: false,
      error:
        locale === "fr"
          ? "Date requise (AAAA-MM-JJ)."
          : "Valid date required (YYYY-MM-DD).",
    };
  }
  if (date < birthDate) {
    return {
      ok: false,
      error:
        locale === "fr"
          ? `La date doit être au moins celle de la naissance (${birthDate}).`
          : `Date cannot be earlier than birth (${birthDate}).`,
    };
  }
  if (date > PROTOTYPE_TODAY) {
    return {
      ok: false,
      error:
        locale === "fr"
          ? "La date ne peut pas dépasser aujourd'hui."
          : "Date cannot be in the future.",
    };
  }

  const spec = MEASUREMENT_SPECS.find((s) => s.kind === kind);
  if (!spec) return { ok: false, error: "Invalid kind" };

  if (spec.shape === "step" || spec.shape === "choice") {
    return { ok: true };
  }

  const parsed = parseStrictNumber(raw);
  if (parsed === null) {
    return {
      ok: false,
      error:
        locale === "fr"
          ? "Saisissez uniquement un nombre (ex. 10,4)."
          : "Enter a number only (e.g. 10.4).",
    };
  }

  let storedValue = parsed;
  let minHuman = spec.minNumeric ?? 0;
  let maxHuman = spec.maxNumeric ?? 1000;
  let unit = spec.unit ?? "";

  if (kind === "weight") {
    storedValue = Math.round(parsed * 1000); // kg -> g
    minHuman = (spec.minNumeric ?? 300) / 1000;
    maxHuman = (spec.maxNumeric ?? 40000) / 1000;
    unit = "kg";
  } else if (kind === "length_height" || kind === "head_circumference") {
    storedValue = Math.round(parsed * 10); // cm -> mm
    minHuman = (spec.minNumeric ?? 200) / 10;
    maxHuman = (spec.maxNumeric ?? 1400) / 10;
    unit = "cm";
  } else if (kind === "teeth_count") {
    storedValue = Math.round(parsed);
    if (!Number.isInteger(parsed)) {
      return {
        ok: false,
        error:
          locale === "fr"
            ? "Nombre entier attendu (0 à 20)."
            : "Whole number required (0 to 20).",
      };
    }
    unit = locale === "fr" ? "dents" : "teeth";
  }

  if (
    !Number.isFinite(storedValue) ||
    (spec.minNumeric !== undefined && storedValue < spec.minNumeric) ||
    (spec.maxNumeric !== undefined && storedValue > spec.maxNumeric)
  ) {
    return {
      ok: false,
      error:
        locale === "fr"
          ? `Valeur attendue entre ${minHuman} et ${maxHuman} ${unit}.`
          : `Expected value between ${minHuman} and ${maxHuman} ${unit}.`,
    };
  }

  return { ok: true, numericValue: storedValue };
}

export function validateSproutBirthDate(
  birthDate: string,
  conceptionStartDate: string,
  locale: Locale,
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return locale === "fr"
      ? "Indiquez une date de naissance valide."
      : "Please enter a valid birth date.";
  }
  const minSafe = conceptionStartDate;
  if (birthDate < minSafe) {
    return locale === "fr"
      ? "La naissance ne peut pas précéder le début du Prologue."
      : "Birth date cannot precede the start of the Prologue.";
  }
  if (birthDate > PROTOTYPE_TODAY) {
    return locale === "fr"
      ? "La naissance ne peut pas être dans le futur."
      : "Birth date cannot be in the future.";
  }
  return null;
}

/** Dynamic subtitle for character switchers so age/week reflects Rewind date accurately (F18). */
export function getCharacterSwitcherLabel(
  entity: CharacterEntity,
  rewindDate: string,
  locale: Locale,
): { title: string; subtitle: string; badge?: string } {
  if (entity.kind === "child") {
    const child = entity as ChildProfile;
    if (rewindDate < child.birthDate) {
      return {
        title: child.name,
        subtitle: locale === "fr" ? "Avant l'éclosion" : "Pre-Sprout",
        badge: child.petName ? `« ${child.petName} »` : undefined,
      };
    }
    const ages = computeAgesAtDate(child, rewindDate);
    return {
      title: child.name,
      subtitle: formatAgeLabel(ages.chronologicalMonths, locale),
      badge: child.petName ? `« ${child.petName} »` : undefined,
    };
  }

  const preg = entity as PregnancyProfile;
  const nick = preg.babies[0]?.nickname || (locale === "fr" ? "Pousse" : "Sprout");
  if (preg.archivedAsMemorial) {
    return {
      title: nick,
      subtitle: locale === "fr" ? "Mémorial" : "Memorial",
    };
  }
  const rawWeeks = Math.floor(
    daysBetween(preg.conceptionStartDate, rewindDate) / 7,
  );
  const week = Math.max(1, Math.min(41, rawWeeks));
  return {
    title: locale === "fr" ? `${nick} · Grossesse` : `${nick} · Pregnancy`,
    subtitle: locale === "fr" ? `Semaine ${week} / 40` : `Week ${week} / 40`,
  };
}

/** Plain-language list of members in a Circle for Audience selectors (F31). */
export function formatCircleWithMembers(
  store: PrototypeStore,
  circleId: string,
): string {
  const circle = store.circles.find((c) => c.id === circleId);
  if (!circle) return circleId;
  const names = circle.memberIds
    .map((id) => store.members.find((m) => m.id === id)?.displayName)
    .filter(Boolean);
  if (names.length === 0) return circle.name;
  return `${circle.name} (${names.join(", ")})`;
}

/** Plain-language corrected age hint (F31). */
export function formatCorrectedAgeHint(
  earlyWeeks: number,
  correctedMonths: number,
  locale: Locale,
): string {
  const corr = formatAgeLabel(correctedMonths, locale);
  if (earlyWeeks <= 0) return "";
  return locale === "fr"
    ? `Âge corrigé : ${corr} — né ${earlyWeeks} sem. avant le terme, ajuste en douceur les jalons.`
    : `Corrected age: ${corr} — born ${earlyWeeks} wks early, gently paces milestones.`;
}

export function getQuickCareDefaults(kind: ActionKind): {
  localDate: string;
  localHour: number;
  diaperSubtype?: "wet" | "dirty" | "both";
  feedSubtype?: "breast" | "bottle" | "solids";
  amountMl?: number;
  medicineName?: string;
  dose?: string;
} {
  const nowHour = new Date().getHours();
  if (kind === "diaper") {
    return { localDate: PROTOTYPE_TODAY, localHour: nowHour, diaperSubtype: "wet" };
  }
  if (kind === "feed") {
    return { localDate: PROTOTYPE_TODAY, localHour: nowHour, feedSubtype: "bottle", amountMl: 180 };
  }
  if (kind === "medicine") {
    return { localDate: PROTOTYPE_TODAY, localHour: nowHour, medicineName: "Vitamine D3", dose: "4 gouttes" };
  }
  return { localDate: PROTOTYPE_TODAY, localHour: nowHour };
}

export function getStepOptionsForKind(kind: MeasurementKind, locale: Locale) {
  if (kind === "clothing_size") {
    return CLOTHING_STEPS.map((s) => ({ value: s.value, label: t(s.label, locale) }));
  }
  if (kind === "shoe_size") {
    return SHOE_STEPS.map((s) => ({ value: s.value, label: t(s.label, locale) }));
  }
  if (kind === "hair_length") {
    return HAIR_LENGTH_STEPS.map((s) => ({ value: s.value, label: t(s.label, locale) }));
  }
  if (kind === "hair_colour") {
    return HAIR_COLOUR_CHOICES.map((s) => ({
      value: s.value,
      label: t(s.label, locale),
      swatch: s.swatch,
    }));
  }
  return [];
}

/** Build safe SVG polyline points filtering out any non-finite coordinates (F1). */
export function buildCurveSvgPoints(
  points: ReadonlyArray<{ date: string; value: number }>,
  width: number,
  height: number,
  padX = 16,
  padY = 14,
): {
  coords: Array<{ x: number; y: number; date: string; value: number }>;
  polyline: string;
  areaPath: string;
} {
  const clean = points.filter((p) => Number.isFinite(p.value));
  if (clean.length === 0) {
    return { coords: [], polyline: "", areaPath: "" };
  }
  const vals = clean.map((p) => p.value);
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const spanVal = Math.max(1, maxVal - minVal);
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = clean.map((p, idx) => {
    const x =
      clean.length === 1
        ? width / 2
        : padX + (idx / (clean.length - 1)) * innerW;
    const normY = (p.value - minVal) / spanVal;
    const y = padY + (1 - normY) * innerH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), ...p };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const first = coords[0];
  const last = coords[coords.length - 1];
  const baseY = height - padY / 2;
  const areaPath =
    coords.length >= 2
      ? `M ${first.x} ${baseY} L ${coords.map((c) => `${c.x} ${c.y}`).join(" L ")} L ${last.x} ${baseY} Z`
      : "";

  return { coords, polyline, areaPath };
}
