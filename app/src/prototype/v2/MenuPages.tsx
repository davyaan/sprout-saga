import { useEffect, useId, useRef, useState } from "react";
import {
  GRANTABLE_RIGHT_GROUPS,
  toggleRightWithDependencies,
  type GrantableRight,
} from "../../lib/rights";
import { t } from "../catalogs";
import { formatShortDate, getDefaultSagaViewForMember } from "../mockState";
import { UiIcon } from "../PrototypeArt";
import { SAGA_DEFAULT_PRESETS } from "./SagaFilterPrototypes";
import type { WorldProps } from "../shared/protoActions";
import type { AccentPalette, ThemePreference } from "../types";

export const PALETTE_OPTIONS: ReadonlyArray<{
  key: AccentPalette;
  label: { fr: string; en: string };
  desc: { fr: string; en: string };
  darkSwatch: string;
  lightSwatch: string;
}> = [
  {
    key: "lavender",
    label: { fr: "Lavande", en: "Lavender" },
    desc: {
      fr: "Doux la nuit, élégant sur blanc",
      en: "Soft at night, crisp on white",
    },
    darkSwatch: "#b79eff",
    lightSwatch: "#6240c8",
  },
  {
    key: "emerald",
    label: { fr: "Émeraude", en: "Emerald" },
    desc: { fr: "Fraîcheur végétale minipo.ch", en: "Signature sprout green" },
    darkSwatch: "#4dd496",
    lightSwatch: "#14784b",
  },
  {
    key: "celestial",
    label: { fr: "Céleste", en: "Celestial" },
    desc: { fr: "Bleu glacier sobre", en: "Clean glacier blue" },
    darkSwatch: "#68b5ff",
    lightSwatch: "#1d5fd6",
  },
  {
    key: "monochrome",
    label: { fr: "Ardoise", en: "Slate" },
    desc: { fr: "Minimaliste, priorité aux photos", en: "Minimalist, photo-first" },
    darkSwatch: "#e2e8f0",
    lightSwatch: "#1e293b",
  },
];

/* ==========================================================================
   PAGE 1 — BOÎTE DE RÉCEPTION (Notifications + Heures calmes)
   ========================================================================== */
export function InboxPage({
  store,
  locale,
  actions,
}: Pick<WorldProps, "store" | "locale" | "actions">) {
  const fr = locale === "fr";
  const quietId = useId();
  const pushId = useId();
  const unreadCount = store.notifications.filter((n) => n.unread).length;

  return (
    <div className="v2-two-col">
      <section className="v2-surface">
        <div className="v2-section-head">
          <div>
            <h1 className="v2-h1" style={{ fontSize: "1.65rem" }}>
              {fr ? "Boîte de réception" : "Inbox"}
            </h1>
            <p className="v2-sub">
              {fr
                ? "Moments partagés par vos proches et badges débloqués."
                : "Shared family moments and earned badges."}
            </p>
          </div>
          {unreadCount > 0 ? (
            <button
              type="button"
              className="v2-btn-secondary"
              onClick={actions.markAllNotificationsRead}
            >
              <UiIcon name="check" size={15} />
              <span>{fr ? "Tout marquer lu" : "Mark all read"}</span>
            </button>
          ) : (
            <span className="v2-inbox-all-read" role="status">
              <UiIcon name="check" size={14} />
              <span>{fr ? "Tout est lu" : "All caught up"}</span>
            </span>
          )}
        </div>

        <ul className="v2-notif-list">
          {store.notifications.map((n) => (
            <li
              key={n.id}
              className={`v2-row-sep v2-notif-row ${n.unread ? "is-unread" : "is-read"}`}
            >
              <div className="v2-notif-body">
                <div className="v2-notif-title-line">
                  {n.unread && (
                    <>
                      <span className="v2-notif-dot" aria-hidden="true" />
                      <span className="v2-sr-only">
                        {fr ? "Non lu : " : "Unread: "}
                      </span>
                    </>
                  )}
                  <strong>{t(n.title, locale)}</strong>
                </div>
                <p className="v2-notif-desc">{t(n.body, locale)}</p>
              </div>
              <span className="v2-mono v2-notif-time">
                {t(n.createdAtLabel, locale)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="v2-surface">
        <h2 className="v2-h2">
          {fr ? "Heures calmes & Notifications" : "Quiet hours & Push"}
        </h2>
        <p className="v2-sub" style={{ marginBottom: 14 }}>
          {fr
            ? "Aucun rappel automatique ni relance. Pendant les heures calmes, les notifications attendent tranquillement le matin."
            : "Zero nag reminders. During quiet hours, alerts rest silently until morning."}
        </p>

        <div className="v2-switch-list">
          <label className="v2-switch-row" htmlFor={quietId}>
            <span className="v2-switch-meta">
              <span className="v2-switch-icon" aria-hidden="true">
                <UiIcon name="moon" size={17} />
              </span>
              <span>
                <strong className="v2-switch-title">
                  {fr ? "Heures calmes" : "Quiet hours"}
                </strong>
                <span className="v2-switch-desc v2-mono">
                  {store.notificationPrefs.quietHoursStart} –{" "}
                  {store.notificationPrefs.quietHoursEnd}
                </span>
              </span>
            </span>
            <input
              id={quietId}
              type="checkbox"
              role="switch"
              {...({ switch: "" } as Record<string, string>)}
              className="v2-switch"
              checked={store.notificationPrefs.quietHoursEnabled}
              onChange={() =>
                actions.toggleNotificationPref("quietHoursEnabled")
              }
            />
          </label>

          <label className="v2-switch-row" htmlFor={pushId}>
            <span className="v2-switch-meta">
              <span className="v2-switch-icon" aria-hidden="true">
                <UiIcon name="bell" size={17} />
              </span>
              <span>
                <strong className="v2-switch-title">
                  {fr ? "Notifications sur cet appareil" : "Push on this device"}
                </strong>
                <span className="v2-switch-desc">
                  {fr
                    ? "Souvenirs partagés et badges obtenus"
                    : "Shared moments and earned badges"}
                </span>
              </span>
            </span>
            <input
              id={pushId}
              type="checkbox"
              role="switch"
              {...({ switch: "" } as Record<string, string>)}
              className="v2-switch"
              checked={store.notificationPrefs.webPushThisDevice}
              onChange={() =>
                actions.toggleNotificationPref("webPushThisDevice")
              }
            />
          </label>
        </div>
      </section>
    </div>
  );
}

/* ==========================================================================
   PAGE 2 — PARAMÈTRES (Palette personnelle par utilisateur, Thème, Langue)
   ========================================================================== */
export function SettingsPage({
  store,
  locale,
  onLocaleChange,
  themePref,
  resolvedTheme,
  onThemePrefChange,
  palette,
  onPaletteChange,
  actions,
}: Pick<
  WorldProps,
  | "store"
  | "locale"
  | "onLocaleChange"
  | "themePref"
  | "resolvedTheme"
  | "onThemePrefChange"
  | "palette"
  | "onPaletteChange"
  | "actions"
>) {
  const fr = locale === "fr";
  const me = store.members.find((m) => m.id === store.currentViewerMembershipId);
  const currentDefaultView = getDefaultSagaViewForMember(
    store,
    store.currentViewerMembershipId,
  );

  return (
    <div
      className="v2-main-narrow"
      style={{ display: "flex", flexDirection: "column", gap: 18 }}
    >
      <div>
        <h1 className="v2-h1">{fr ? "Paramètres" : "Settings"}</h1>
        <p className="v2-sub">
          {fr
            ? `Préférences personnelles de ${me?.displayName ?? "votre compte"} — propres à votre appareil, sans affecter les autres proches.`
            : `Personal preferences for ${me?.displayName ?? "your account"} — private to your account.`}
        </p>
      </div>

      {/* Personal Accent Palette */}
      <section className="v2-surface">
        <h2 className="v2-h2">
          {fr ? "Palette de couleur personnelle" : "Personal accent palette"}
        </h2>
        <p className="v2-sub">
          {fr
            ? "Chaque membre de la famille peut choisir la teinte qui lui correspond le mieux."
            : "Each family member can pick their own accent color."}
        </p>
        <div
          className="v2-palette-grid"
          role="group"
          aria-label={
            fr ? "Palette de couleur personnelle" : "Personal accent palette"
          }
        >
          {PALETTE_OPTIONS.map((opt) => {
            const active = palette === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                className={`v2-palette-card ${active ? "is-active" : ""}`}
                onClick={() => onPaletteChange(opt.key)}
              >
                <span
                  className="v2-palette-dot"
                  aria-hidden="true"
                  style={{
                    background:
                      resolvedTheme === "dark"
                        ? opt.darkSwatch
                        : opt.lightSwatch,
                  }}
                />
                <span className="v2-palette-copy">
                  <strong style={{ display: "block" }}>
                    {opt.label[locale]}
                  </strong>
                  <span
                    style={{ fontSize: "0.8rem", color: "var(--v2-muted)" }}
                  >
                    {opt.desc[locale]}
                  </span>
                </span>
                <span
                  className={`v2-palette-check ${active ? "is-visible" : ""}`}
                  aria-hidden="true"
                >
                  <UiIcon name="check" size={14} />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Default Saga View */}
      <section className="v2-surface">
        <h2 className="v2-h2">
          {fr ? "Vue par défaut de la Saga" : "Default Saga view"}
        </h2>
        <p className="v2-sub">
          {fr
            ? "Choisissez ce qui s'affiche en premier à l'ouverture de la Saga. Par défaut, les proches invités (grands-parents, nounou) arrivent sur les souvenirs avec photos."
            : "Choose what opens first in the Saga. By default, invited relatives (grandparents, nanny) land on photo memories."}
        </p>
        <div
          style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}
          role="group"
          aria-label={
            fr ? "Vue par défaut de la Saga" : "Default Saga view"
          }
        >
          {SAGA_DEFAULT_PRESETS.map((preset) => {
            const active =
              currentDefaultView.filter === preset.view.filter &&
              currentDefaultView.onlyPhotos === preset.view.onlyPhotos &&
              Boolean(currentDefaultView.onlyVideos) ===
                Boolean(preset.view.onlyVideos);
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                className={`v2-chip ${active ? "is-active" : ""}`}
                onClick={() => actions.setSagaDefaultView(preset.view)}
              >
                {preset.view.onlyPhotos && <UiIcon name="image" size={14} />}
                {preset.view.onlyVideos && <UiIcon name="video" size={14} />}
                <span>{preset.label[locale]}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Theme */}
      <section className="v2-surface">
        <h2 className="v2-h2">{fr ? "Thème nuit / jour" : "Theme"}</h2>
        <p className="v2-sub">
          {fr
            ? "Le mode Automatique bascule en nuit faible éblouissement entre 22h et 08h."
            : "Auto switches to low-glare dark mode between 22:00 and 08:00."}
        </p>
        <div
          style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}
          role="group"
          aria-label={fr ? "Thème nuit ou jour" : "Theme mode"}
        >
          {(
            [
              {
                key: "auto",
                icon: "auto",
                fr: "Automatique (22h–08h)",
                en: "Auto (22:00–08:00)",
              },
              { key: "dark", icon: "moon", fr: "Nuit sombre", en: "Dark" },
              {
                key: "light",
                icon: "sun",
                fr: "Jour blanc",
                en: "Crisp white",
              },
            ] as ReadonlyArray<{
              key: ThemePreference;
              icon: "auto" | "moon" | "sun";
              fr: string;
              en: string;
            }>
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              aria-pressed={themePref === opt.key}
              className={`v2-chip ${themePref === opt.key ? "is-active" : ""}`}
              onClick={() => onThemePrefChange(opt.key)}
            >
              <UiIcon name={opt.icon} size={16} />
              <span>{fr ? opt.fr : opt.en}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Language */}
      <section className="v2-surface">
        <h2 className="v2-h2">{fr ? "Langue de l'application" : "Language"}</h2>
        <div
          style={{ display: "flex", gap: 8, marginTop: 12 }}
          role="group"
          aria-label={fr ? "Langue de l'application" : "Application language"}
        >
          <button
            type="button"
            aria-pressed={locale === "fr"}
            className={`v2-chip ${locale === "fr" ? "is-active" : ""}`}
            onClick={() => onLocaleChange("fr")}
          >
            Français
          </button>
          <button
            type="button"
            aria-pressed={locale === "en"}
            className={`v2-chip ${locale === "en" ? "is-active" : ""}`}
            onClick={() => onLocaleChange("en")}
          >
            English
          </button>
        </div>
      </section>
    </div>
  );
}

/* ==========================================================================
   COPY BUTTON HELPER (Invoker Command + Async Clipboard + legacy fallback)
   ========================================================================== */
function legacyCopyText(text: string): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement("textarea"), {
    value: text,
  });
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

let lastCopyAnnouncement = "";

function InviteCopyButton({
  targetId,
  copyText,
  ariaLabel,
  locale,
}: {
  targetId: string;
  copyText: string;
  ariaLabel: string;
  locale: "fr" | "en";
}) {
  const fr = locale === "fr";
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const [announcement, setAnnouncement] = useState("");
  const timerRef = useRef<number | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(copyText);
        ok = true;
      } else {
        ok = legacyCopyText(copyText);
      }
    } catch {
      ok = legacyCopyText(copyText);
    }

    let msg = ok ? (fr ? "Copié" : "Copied") : fr ? "Échec" : "Copy failed";
    if (msg === lastCopyAnnouncement) msg += "\u00A0";
    lastCopyAnnouncement = msg;

    setState(ok ? "copied" : "failed");
    setAnnouncement("");
    requestAnimationFrame(() => setAnnouncement(msg));

    timerRef.current = window.setTimeout(() => {
      setState("idle");
      setAnnouncement("");
    }, 2000);
  }

  return (
    <span className="v2-copy-wrap">
      <button
        ref={btnRef}
        type="button"
        className={`v2-btn-secondary v2-copy-btn ${state === "copied" ? "is-copied" : ""}`}
        aria-label={ariaLabel}
        data-copied={state === "copied" ? "" : undefined}
        data-failed={state === "failed" ? "" : undefined}
        {...({ command: "--copy", commandfor: targetId } as Record<
          string,
          string
        >)}
        onClick={handleCopy}
      >
        <UiIcon name={state === "copied" ? "check" : "copy"} size={15} />
        <span>
          {state === "copied"
            ? fr
              ? "Copié"
              : "Copied"
            : state === "failed"
              ? fr
                ? "Échec"
                : "Failed"
              : fr
                ? "Copier"
                : "Copy"}
        </span>
      </button>
      <span className="v2-sr-only" role="status">
        {announcement}
      </span>
    </span>
  );
}

/* ==========================================================================
   PAGE 3 — INVITATIONS
   ========================================================================== */
export function InvitesPage({
  store,
  locale,
  actions,
}: Pick<WorldProps, "store" | "locale" | "actions">) {
  const fr = locale === "fr";
  const formHeadingId = useId();
  const labelId = useId();
  const roleIdField = useId();
  const circleIdField = useId();

  const [label, setLabel] = useState("");
  const [roleId, setRoleId] = useState("role-grandparent");
  const [circleId, setCircleId] = useState("cir-grandparents");
  const [scopeKind, setScopeKind] = useState<"all" | "selected">("all");
  const [scopedIds, setScopedIds] = useState<string[]>([store.children[0].id]);

  const activePregnancies = store.pregnancies.filter(
    (p) => p.sproutedIntoChildIds.length === 0 && !p.archivedAsMemorial,
  );
  const allEntities = [...store.children, ...activePregnancies];

  return (
    <div className="v2-two-col">
      <section className="v2-surface">
        <h1 className="v2-h1" style={{ fontSize: "1.65rem" }}>
          {fr ? "Invitations actives" : "Active invites"}
        </h1>
        <p className="v2-sub" style={{ marginBottom: 14 }}>
          {fr
            ? "Liens à usage unique valables 7 jours, révocables à tout moment."
            : "Single-use 7-day invite links, revocable anytime."}
        </p>

        {store.invites.length === 0 ? (
          <p className="v2-sub">
            {fr ? "Aucune invitation en attente." : "No pending invites."}
          </p>
        ) : (
          store.invites.map((inv) => {
            const role = store.roles.find((r) => r.id === inv.roleId);
            const codeElId = `invite-code-${inv.id}`;
            const shareUrl = `https://minipo.ch/join/${inv.code}`;
            return (
              <div key={inv.id} className="v2-row-sep v2-invite-row">
                <div className="v2-invite-info">
                  <div>
                    <strong id={codeElId} className="v2-mono">
                      {inv.code}
                    </strong>{" "}
                    · {inv.relationshipLabel}
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "var(--v2-muted)" }}>
                    {role?.name ?? ""} · {fr ? "Expire le" : "Expires"}{" "}
                    {formatShortDate(inv.expiresAt, locale)}
                  </div>
                </div>
                <div className="v2-invite-actions">
                  <InviteCopyButton
                    targetId={codeElId}
                    copyText={shareUrl}
                    ariaLabel={
                      fr
                        ? `Copier le lien d'invitation pour ${inv.relationshipLabel} (${inv.code})`
                        : `Copy invite link for ${inv.relationshipLabel} (${inv.code})`
                    }
                    locale={locale}
                  />
                  <button
                    type="button"
                    className="v2-btn-danger"
                    aria-label={
                      fr
                        ? `Révoquer l'invitation pour ${inv.relationshipLabel} (${inv.code})`
                        : `Revoke invite for ${inv.relationshipLabel} (${inv.code})`
                    }
                    onClick={() => actions.revokeInvite(inv.id)}
                  >
                    {fr ? "Révoquer" : "Revoke"}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      <form
        className="v2-surface"
        aria-labelledby={formHeadingId}
        onSubmit={(e) => {
          e.preventDefault();
          actions.createInvite({
            relationshipLabel: label.trim() || (fr ? "Proche" : "Relative"),
            roleId,
            scopeKind,
            scopedCharacterIds: scopedIds,
            circleIds: [circleId],
          });
          setLabel("");
        }}
      >
        <h2 id={formHeadingId} className="v2-h2">
          {fr ? "Inviter un proche" : "Invite a family member"}
        </h2>
        <div className="v2-form-grid">
          <div className="v2-field">
            <label htmlFor={labelId}>
              {fr ? "Lien affiché" : "Relationship label"}
            </label>
            <input
              id={labelId}
              name="relationshipLabel"
              type="text"
              className="v2-input"
              enterKeyHint="next"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={fr ? "Ex. Papi, Tata Léa" : "e.g. Grandpa, Aunt Lea"}
            />
          </div>
          <div className="v2-field">
            <label htmlFor={roleIdField}>{fr ? "Rôle" : "Role"}</label>
            <select
              id={roleIdField}
              name="roleId"
              className="v2-select"
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
            >
              {store.roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div className="v2-field">
            <label htmlFor={circleIdField}>{fr ? "Cercle" : "Circle"}</label>
            <select
              id={circleIdField}
              name="circleId"
              className="v2-select"
              value={circleId}
              onChange={(e) => setCircleId(e.target.value)}
            >
              {store.circles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <span className="v2-field-label-inline">
            {fr ? "Périmètre d'accès" : "Access scope"}
          </span>
          <div
            style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
            role="group"
            aria-label={fr ? "Périmètre d'accès" : "Access scope"}
          >
            <button
              type="button"
              aria-pressed={scopeKind === "all"}
              className={`v2-chip ${scopeKind === "all" ? "is-active" : ""}`}
              onClick={() => setScopeKind("all")}
            >
              {fr ? "Tous les enfants" : "All characters"}
            </button>
            {allEntities.map((ent) => {
              const title =
                ent.kind === "child"
                  ? ent.name
                  : ent.babies[0]?.nickname ?? "Grossesse";
              const sel =
                scopeKind === "selected" && scopedIds.includes(ent.id);
              return (
                <button
                  key={ent.id}
                  type="button"
                  aria-pressed={sel}
                  className={`v2-chip ${sel ? "is-active" : ""}`}
                  onClick={() => {
                    const next = sel
                      ? scopedIds.filter((x) => x !== ent.id)
                      : [...scopedIds, ent.id];
                    if (next.length === 0) {
                      setScopeKind("all");
                      setScopedIds([ent.id]);
                    } else {
                      setScopeKind("selected");
                      setScopedIds(next);
                    }
                  }}
                >
                  {title}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          className="v2-btn-primary"
          style={{ marginTop: 16 }}
        >
          <UiIcon name="plus" size={16} />
          <span>
            {fr ? "Générer le lien d'invitation" : "Generate invite link"}
          </span>
        </button>
      </form>
    </div>
  );
}

/* ==========================================================================
   PAGE 4 — ADMINISTRATION (Membres, Rôles, Cercles & Enfants/Grossesses)
   ========================================================================== */
export function AdminPage({
  store,
  locale,
  actions,
}: Pick<WorldProps, "store" | "locale" | "actions">) {
  const fr = locale === "fr";
  const roleFormHeadingId = useId();
  const roleNameId = useId();
  const roleErrorId = useId();
  const pregFormHeadingId = useId();
  const pregNickId = useId();
  const pregDueId = useId();

  const roleInputRef = useRef<HTMLInputElement | null>(null);
  const [roleName, setRoleName] = useState("");
  const [roleError, setRoleError] = useState("");
  const [roleRights, setRoleRights] = useState<GrantableRight[]>([
    "child.view",
    "memory.view",
  ]);
  const [newPregNick, setNewPregNick] = useState("Noisette");
  const [newPregDue, setNewPregDue] = useState("2027-02-24");

  const activePregnancies = store.pregnancies.filter(
    (p) => p.sproutedIntoChildIds.length === 0 && !p.archivedAsMemorial,
  );
  const allEntities = [...store.children, ...activePregnancies];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h1 className="v2-h1">
          {fr
            ? `Administration · ${store.familyName}`
            : `Administration · ${store.familyName}`}
        </h1>
        <p className="v2-sub">
          {fr
            ? "Gestion des membres, rôles sur mesure, cercles de lecture et enfants de la famille."
            : "Manage family members, custom roles, reading circles, and children."}
        </p>
      </div>

      <div className="v2-two-col">
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Members */}
          <section className="v2-surface">
            <h2 className="v2-h2" style={{ marginBottom: 10 }}>
              {fr ? "Membres & Périmètres" : "Members & Scope"}
            </h2>
            {store.members.map((m) => {
              const role = store.roles.find((r) => r.id === m.roleId);
              return (
                <div
                  key={m.id}
                  className="v2-row-sep"
                  style={{ flexDirection: "column", alignItems: "stretch" }}
                >
                  <div className="v2-admin-member-head">
                    <div className="v2-admin-member-name">
                      <strong>
                        {m.displayName} ({m.relationshipLabel})
                      </strong>
                      {m.status === "former" && (
                        <span
                          style={{
                            fontSize: "0.8rem",
                            color: "var(--v2-muted)",
                          }}
                        >
                          {" "}
                          · {fr ? "Ancien membre" : "Former member"}
                        </span>
                      )}
                    </div>
                    {m.status === "active" && (
                      <div className="v2-admin-member-controls">
                        <select
                          className="v2-select v2-admin-role-select"
                          aria-label={
                            fr
                              ? `Rôle de ${m.displayName}`
                              : `Role for ${m.displayName}`
                          }
                          value={m.roleId}
                          onChange={(e) =>
                            actions.assignMemberRole(m.id, e.target.value)
                          }
                        >
                          {store.roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                        {m.id !== store.currentViewerMembershipId && (
                          <button
                            type="button"
                            className="v2-btn-secondary"
                            onClick={() => actions.startPreviewAs(m.id)}
                            aria-label={
                              fr
                                ? `Aperçu lecture seule en tant que ${m.displayName}`
                                : `Read-only preview as ${m.displayName}`
                            }
                          >
                            <span>{fr ? "Voir comme" : "View as"}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {m.status === "active" && !role?.isGuardian && (
                    <div
                      style={{
                        display: "flex",
                        gap: 6,
                        flexWrap: "wrap",
                        marginTop: 8,
                      }}
                      role="group"
                      aria-label={
                        fr
                          ? `Périmètre de ${m.displayName}`
                          : `Scope for ${m.displayName}`
                      }
                    >
                      <button
                        type="button"
                        aria-pressed={m.scopeKind === "all"}
                        className={`v2-chip ${m.scopeKind === "all" ? "is-active" : ""}`}
                        onClick={() => actions.setMemberScope(m.id, "all", [])}
                      >
                        {fr ? "Tous" : "All"}
                      </button>
                      {allEntities.map((ent) => {
                        const title =
                          ent.kind === "child"
                            ? ent.name
                            : ent.babies[0]?.nickname ?? "Grossesse";
                        const checked =
                          m.scopeKind === "selected" &&
                          m.scopedCharacterIds.includes(ent.id);
                        return (
                          <button
                            key={ent.id}
                            type="button"
                            aria-pressed={checked}
                            className={`v2-chip ${checked ? "is-active" : ""}`}
                            onClick={() => {
                              const next = checked
                                ? m.scopedCharacterIds.filter(
                                    (x) => x !== ent.id,
                                  )
                                : [...m.scopedCharacterIds, ent.id];
                              actions.setMemberScope(
                                m.id,
                                next.length ? "selected" : "all",
                                next,
                              );
                            }}
                          >
                            {title}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {/* Circles */}
          <section className="v2-surface">
            <h2 className="v2-h2" style={{ marginBottom: 10 }}>
              {fr ? "Cercles de partage" : "Circles"}
            </h2>
            {store.circles.map((c) => (
              <div
                key={c.id}
                className="v2-row-sep"
                style={{ flexDirection: "column", alignItems: "stretch" }}
              >
                <strong>{c.name}</strong>
                <div
                  style={{
                    display: "flex",
                    gap: 6,
                    flexWrap: "wrap",
                    marginTop: 6,
                  }}
                  role="group"
                  aria-label={
                    fr ? `Membres du cercle ${c.name}` : `Members of ${c.name}`
                  }
                >
                  {store.members
                    .filter((m) => m.status === "active")
                    .map((m) => {
                      const inside = c.memberIds.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={inside}
                          className={`v2-chip ${inside ? "is-active" : ""}`}
                          onClick={() => actions.toggleCircleMember(c.id, m.id)}
                        >
                          {m.displayName}
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
          </section>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Custom Roles */}
          <form
            className="v2-surface"
            aria-labelledby={roleFormHeadingId}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = roleName.trim();
              if (!trimmed) {
                setRoleError(
                  fr
                    ? "Indiquez un nom pour ce rôle (ex. Baby-sitter)."
                    : "Enter a name for this role (e.g. Friday sitter).",
                );
                roleInputRef.current?.focus();
                return;
              }
              actions.createCustomRole(trimmed, roleRights);
              setRoleName("");
              setRoleError("");
            }}
          >
            <h2
              id={roleFormHeadingId}
              className="v2-h2"
              style={{ marginBottom: 10 }}
            >
              {fr ? "Rôles sur mesure" : "Custom roles"}
            </h2>
            <div className="v2-field">
              <label htmlFor={roleNameId}>
                {fr ? "Nom du rôle" : "Role name"}
              </label>
              <input
                ref={roleInputRef}
                id={roleNameId}
                name="roleName"
                type="text"
                required
                className="v2-input"
                aria-invalid={roleError ? "true" : undefined}
                aria-describedby={roleError ? roleErrorId : undefined}
                placeholder={
                  fr ? "Ex. Baby-sitter du vendredi" : "e.g. Friday sitter"
                }
                value={roleName}
                onChange={(e) => {
                  setRoleName(e.target.value);
                  if (roleError) setRoleError("");
                }}
              />
              {roleError && (
                <span id={roleErrorId} className="v2-field-error" role="alert">
                  {roleError}
                </span>
              )}
            </div>

            <div className="v2-right-groups">
              {GRANTABLE_RIGHT_GROUPS.map((group) => (
                <fieldset key={group.label} className="v2-right-group">
                  <legend className="v2-right-group-legend">
                    {fr ? group.labelFr : group.label}
                  </legend>
                  <div className="v2-right-group-chips">
                    {group.rights.map((rt) => {
                      const has = roleRights.includes(rt.key);
                      return (
                        <button
                          key={rt.key}
                          type="button"
                          aria-pressed={has}
                          className={`v2-chip ${has ? "is-active" : ""}`}
                          onClick={() =>
                            setRoleRights((curr) =>
                              toggleRightWithDependencies(curr, rt.key, !has),
                            )
                          }
                        >
                          {fr ? rt.labelFr : rt.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>

            <button
              type="submit"
              className="v2-btn-primary"
              style={{ marginTop: 14 }}
            >
              <UiIcon name="check" size={16} />
              <span>{fr ? "Enregistrer le rôle" : "Save role"}</span>
            </button>
          </form>

          {/* Children & Optional Pregnancy */}
          <section className="v2-surface">
            <h2 className="v2-h2" style={{ marginBottom: 10 }}>
              {fr ? "Enfants & Grossesses" : "Children & Pregnancies"}
            </h2>
            {allEntities.map((ent) => {
              const title =
                ent.kind === "child"
                  ? `${ent.name}${ent.petName ? ` (« ${ent.petName} »)` : ""}`
                  : `${ent.babies[0]?.nickname ?? "Grossesse"} (${fr ? "Grossesse en cours" : "Active pregnancy"})`;
              return (
                <div key={ent.id} className="v2-row-sep">
                  <strong>{title}</strong>
                  <button
                    type="button"
                    className="v2-btn-secondary"
                    aria-label={
                      fr ? `Ouvrir ${title}` : `Open ${title}`
                    }
                    onClick={() => {
                      actions.setActiveCharacter(ent.id);
                      actions.navigateScreen("saga");
                    }}
                  >
                    {fr ? "Ouvrir" : "Open"}
                  </button>
                </div>
              );
            })}

            <form
              aria-labelledby={pregFormHeadingId}
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTop: "1px solid var(--v2-border)",
              }}
              onSubmit={(e) => {
                e.preventDefault();
                actions.addNewPregnancy(newPregNick.trim() || "Noisette", newPregDue);
              }}
            >
              <h3
                id={pregFormHeadingId}
                style={{
                  margin: "0 0 10px",
                  fontSize: "0.94rem",
                  fontWeight: 700,
                }}
              >
                {fr ? "Ajouter une nouvelle grossesse" : "Add a new Pregnancy"}
              </h3>
              <div className="v2-form-grid">
                <div className="v2-field">
                  <label htmlFor={pregNickId}>
                    {fr ? "Surnom" : "Nickname"}
                  </label>
                  <input
                    id={pregNickId}
                    name="nickname"
                    type="text"
                    required
                    className="v2-input"
                    value={newPregNick}
                    onChange={(e) => setNewPregNick(e.target.value)}
                  />
                </div>
                <div className="v2-field">
                  <label htmlFor={pregDueId}>
                    {fr ? "Terme prévu" : "Due date"}
                  </label>
                  <input
                    id={pregDueId}
                    name="dueDate"
                    type="date"
                    required
                    className="v2-input v2-mono"
                    value={newPregDue}
                    onChange={(e) => setNewPregDue(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="v2-btn-secondary"
                style={{ marginTop: 12 }}
              >
                <UiIcon name="plus" size={16} />
                <span>{fr ? "Créer la grossesse" : "Create pregnancy"}</span>
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
