import { useState } from "react";
import {
  GRANTABLE_RIGHT_GROUPS,
  toggleRightWithDependencies,
  type GrantableRight,
} from "../../lib/rights";
import { t } from "../catalogs";
import { formatShortDate } from "../mockState";
import { getDefaultSagaViewForMember } from "../mockState";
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
    desc: { fr: "Doux la nuit, élégant sur blanc", en: "Soft at night, crisp on white" },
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
  return (
    <div className="v2-two-col">
      <section className="v2-surface">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 14,
          }}
        >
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
          <button
            type="button"
            className="v2-btn-secondary"
            onClick={actions.markAllNotificationsRead}
          >
            {fr ? "Tout marquer lu" : "Mark all read"}
          </button>
        </div>

        {store.notifications.map((n) => (
          <div
            key={n.id}
            className="v2-row-sep"
            style={{ alignItems: "flex-start" }}
          >
            <div>
              <strong>
                {n.unread ? "• " : ""}
                {t(n.title, locale)}
              </strong>
              <p
                style={{
                  margin: "4px 0 0",
                  fontSize: "0.88rem",
                  color: "var(--v2-muted)",
                }}
              >
                {t(n.body, locale)}
              </p>
            </div>
            <span
              className="v2-mono"
              style={{
                fontSize: "0.76rem",
                color: "var(--v2-faint)",
                whiteSpace: "nowrap",
              }}
            >
              {t(n.createdAtLabel, locale)}
            </span>
          </div>
        ))}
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

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button
            type="button"
            aria-pressed={store.notificationPrefs.quietHoursEnabled}
            className={`v2-chip ${store.notificationPrefs.quietHoursEnabled ? "is-active" : ""}`}
            style={{ justifyContent: "flex-start" }}
            onClick={() => actions.toggleNotificationPref("quietHoursEnabled")}
          >
            <UiIcon name="moon" size={16} />
            <span>
              {fr
                ? `Heures calmes (${store.notificationPrefs.quietHoursStart} – ${store.notificationPrefs.quietHoursEnd})`
                : `Quiet hours (${store.notificationPrefs.quietHoursStart} – ${store.notificationPrefs.quietHoursEnd})`}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={store.notificationPrefs.webPushThisDevice}
            className={`v2-chip ${store.notificationPrefs.webPushThisDevice ? "is-active" : ""}`}
            style={{ justifyContent: "flex-start" }}
            onClick={() => actions.toggleNotificationPref("webPushThisDevice")}
          >
            <UiIcon name="bell" size={16} />
            <span>
              {fr
                ? "Notifications Web Push sur cet appareil"
                : "Web Push on this device"}
            </span>
          </button>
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
    <div className="v2-main-narrow" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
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
        <div className="v2-palette-grid" style={{ marginTop: 14 }}>
          {PALETTE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              aria-pressed={palette === opt.key}
              className={`v2-palette-card ${palette === opt.key ? "is-active" : ""}`}
              onClick={() => onPaletteChange(opt.key)}
            >
              <span
                className="v2-palette-dot"
                style={{
                  background:
                    resolvedTheme === "dark" ? opt.darkSwatch : opt.lightSwatch,
                }}
              />
              <div>
                <strong style={{ display: "block" }}>{opt.label[locale]}</strong>
                <span style={{ fontSize: "0.78rem", color: "var(--v2-muted)" }}>
                  {opt.desc[locale]}
                </span>
              </div>
            </button>
          ))}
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
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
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
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          {(
            [
              { key: "auto", icon: "auto", fr: "Automatique (22h–08h)", en: "Auto (22:00–08:00)" },
              { key: "dark", icon: "moon", fr: "Nuit sombre", en: "Dark" },
              { key: "light", icon: "sun", fr: "Jour blanc", en: "Crisp white" },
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
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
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
   PAGE 3 — INVITATIONS
   ========================================================================== */
export function InvitesPage({
  store,
  locale,
  actions,
}: Pick<WorldProps, "store" | "locale" | "actions">) {
  const fr = locale === "fr";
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
            return (
              <div key={inv.id} className="v2-row-sep">
                <div>
                  <strong className="v2-mono">{inv.code}</strong> ·{" "}
                  {inv.relationshipLabel}
                  <div style={{ fontSize: "0.8rem", color: "var(--v2-muted)" }}>
                    {role?.name ?? ""} · {fr ? "Expire le" : "Expires"}{" "}
                    {formatShortDate(inv.expiresAt, locale)}
                  </div>
                </div>
                <button
                  type="button"
                  className="v2-btn-danger"
                  onClick={() => actions.revokeInvite(inv.id)}
                >
                  {fr ? "Révoquer" : "Revoke"}
                </button>
              </div>
            );
          })
        )}
      </section>

      <form
        className="v2-surface"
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
        <h2 className="v2-h2">
          {fr ? "Inviter un proche" : "Invite a family member"}
        </h2>
        <div className="v2-form-grid">
          <label className="v2-field">
            <span>{fr ? "Lien affiché" : "Relationship label"}</span>
            <input
              type="text"
              className="v2-input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={fr ? "Ex. Papi, Tata Léa" : "e.g. Grandpa, Aunt Lea"}
            />
          </label>
          <label className="v2-field">
            <span>{fr ? "Rôle" : "Role"}</span>
            <select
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
          </label>
          <label className="v2-field">
            <span>{fr ? "Cercle" : "Circle"}</span>
            <select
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
          </label>
        </div>

        <div style={{ marginTop: 14 }}>
          <span
            style={{
              display: "block",
              fontSize: "0.84rem",
              fontWeight: 600,
              color: "var(--v2-muted)",
              marginBottom: 6,
            }}
          >
            {fr ? "Périmètre d'accès" : "Access scope"}
          </span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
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
                    setScopeKind("selected");
                    setScopedIds((prev) =>
                      prev.includes(ent.id)
                        ? prev.filter((x) => x !== ent.id)
                        : [...prev, ent.id],
                    );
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
          <span>{fr ? "Générer le lien d'invitation" : "Generate invite link"}</span>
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
  const [roleName, setRoleName] = useState("");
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
          {fr ? `Administration · ${store.familyName}` : `Administration · ${store.familyName}`}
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
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div>
                      <strong>
                        {m.displayName} ({m.relationshipLabel})
                      </strong>
                      {m.status === "former" && (
                        <span style={{ fontSize: "0.8rem", color: "var(--v2-muted)" }}>
                          {" "}
                          · {fr ? "Ancien membre" : "Former member"}
                        </span>
                      )}
                    </div>
                    {m.status === "active" && (
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        {m.id !== store.currentViewerMembershipId && (
                          <button
                            type="button"
                            className="v2-btn-secondary"
                            onClick={() => actions.startPreviewAs(m.id)}
                            title={
                              fr
                                ? `Aperçu lecture seule en tant que ${m.displayName}`
                                : `Read-only preview as ${m.displayName}`
                            }
                          >
                            <span>{fr ? "Voir comme" : "View as"}</span>
                          </button>
                        )}
                        <select
                          className="v2-select"
                          style={{ width: "auto" }}
                          aria-label={`${m.displayName} role`}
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
                                ? m.scopedCharacterIds.filter((x) => x !== ent.id)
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
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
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
          <section className="v2-surface">
            <h2 className="v2-h2" style={{ marginBottom: 10 }}>
              {fr ? "Rôles sur mesure" : "Custom roles"}
            </h2>
            <input
              type="text"
              className="v2-input"
              aria-label={fr ? "Nom du rôle" : "Role name"}
              placeholder={fr ? "Ex. Baby-sitter du vendredi" : "e.g. Friday sitter"}
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
              {GRANTABLE_RIGHT_GROUPS.flatMap((g) => g.rights).map((rt) => {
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
            <button
              type="button"
              className="v2-btn-primary"
              style={{ marginTop: 12 }}
              disabled={!roleName.trim()}
              onClick={() => {
                actions.createCustomRole(roleName.trim(), roleRights);
                setRoleName("");
              }}
            >
              {fr ? "Enregistrer le rôle" : "Save role"}
            </button>
          </section>

          {/* Children & Optional Pregnancy */}
          <section className="v2-surface">
            <h2 className="v2-h2" style={{ marginBottom: 10 }}>
              {fr ? "Enfants & Grossesses" : "Children & Pregnancies"}
            </h2>
            {allEntities.map((ent) => (
              <div key={ent.id} className="v2-row-sep">
                <strong>
                  {ent.kind === "child"
                    ? `${ent.name}${ent.petName ? ` (« ${ent.petName} »)` : ""}`
                    : `${ent.babies[0]?.nickname ?? "Grossesse"} (${fr ? "Grossesse en cours" : "Active pregnancy"})`}
                </strong>
                <button
                  type="button"
                  className="v2-btn-secondary"
                  onClick={() => {
                    actions.setActiveCharacter(ent.id);
                    actions.navigateScreen("saga");
                  }}
                >
                  {fr ? "Ouvrir" : "Open"}
                </button>
              </div>
            ))}

            <form
              style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--v2-border)" }}
              onSubmit={(e) => {
                e.preventDefault();
                actions.addNewPregnancy(newPregNick, newPregDue);
              }}
            >
              <strong style={{ display: "block", marginBottom: 8 }}>
                {fr ? "Ajouter une nouvelle grossesse" : "Add a new Pregnancy"}
              </strong>
              <div className="v2-form-grid">
                <label className="v2-field">
                  <span>{fr ? "Surnom" : "Nickname"}</span>
                  <input
                    type="text"
                    className="v2-input"
                    value={newPregNick}
                    onChange={(e) => setNewPregNick(e.target.value)}
                  />
                </label>
                <label className="v2-field">
                  <span>{fr ? "Terme prévu" : "Due date"}</span>
                  <input
                    type="date"
                    className="v2-input v2-mono"
                    value={newPregDue}
                    onChange={(e) => setNewPregDue(e.target.value)}
                  />
                </label>
              </div>
              <button
                type="submit"
                className="v2-btn-secondary"
                style={{ marginTop: 10 }}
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
