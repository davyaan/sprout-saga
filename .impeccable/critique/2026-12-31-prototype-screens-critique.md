# minipo.ch Prototype (`#24`) — Stored Design Critique & Bold Exploration Ideas

> [!IMPORTANT]
> **Why the first three variants (`A`, `B`, `C`) felt too similar:** All three variants shared `ScreenViews.tsx` and `prototype.css` (100% of inner cards, typography, spacing, and dark-green SaaS surface tokens), varying only the outer navigation chrome (left rail vs. mobile container vs. split folio). The next exploration must diverge in **visual world, layout grammar, typography, and interaction mechanics** from the first viewport down to individual controls.

---

## 1. Non-Negotiable UX & Craft Guardrails to Carry into the Next UI

Distilled from the 31 findings of the dual-agent `/impeccable critique` (`19 / 40`):

### Zero Fourth-Wall Jargon & Pure Family Language
- **Never print internal spec citations** (`ADR-0002`, `ADR-0003`, `#3`, `#5`, `#8`, `#9`, *"Vue fusionnée en lecture"*) or raw dot-keys (`child.view`) in user-facing copy.
- **Localize every string cleanly** (including `GRANTABLE_RIGHT_GROUPS` in [rights.ts](file:///home/vp/code/sprout-saga/app/src/lib/rights.ts) and English remnants like `"Next up"`, `"Backfilled"`, `"12 Rights"`).
- **Keep character naming unambiguous:** **Thierry Bernard** as the sprouted Child (with **« Crevette »** as his Pregnancy nickname / kept pet name); if showcasing a second active sibling Pregnancy alongside him, give the sibling Pregnancy a distinct nickname so switchers never collide, and compute switcher age/week labels dynamically from `rewindDate`.
- **Explain domain concepts gently inline:** Add a one-line plain-language hint for *Âge corrigé* and list Circle members inside Audience selectors (`"Grands-parents (Claire, Damien, Mamie)"`).

### 3 AM Thumb Ergonomics & Mistake-Proof Actions
- **Enforce `≥ 44×44px` touch targets** across all mobile interactive controls (1-tap care triggers, `+ détails`, chips, steppers, checkboxes, tabs, and range sliders).
- **Always confirm 1-tap care logs with instant Undo:** Every `+ Couche` / `+ Repas` / `+ Bain` / `+ Soin` tap must trigger an immediate, non-blocking status toast (`"Repas enregistré · Annuler"`), unified across all surfaces (no conflicting hardcoded `03h`/`21h`/`22h` hours).
- **Never silently backdate live care when Rewound:** Rewind is a read/look-back lens. Either pause 1-tap care bars during Rewind or always stamp live care actions at `now`, and hide 1-tap care bars completely when rewound prior to Sprout (`isPreSproutRewind`).
- **Protect high-stakes & destructive actions:**
  - `"Clore la grossesse"` (pregnancy loss archive) requires a gentle two-step confirmation, removes the pregnancy from active countdown switchers, and replaces week/produce countdowns with a quiet memorial view.
  - Enforce **at least one active Guardian** at all times (`CONTEXT.md`).
  - Provide soft-delete + undo on Measurements, Care logs (decrementing non-backfilled badge counters), Unlocks, Catch-up answers, Memories (author edit/delete), and Invites.
  - Validate numeric inputs (`Number.isFinite` + `MEASUREMENT_SPECS` bounds + `min={birthDate}`) and required Sprout dates so `NaN` can never enter state or SVG curves.

### Viewport Economy, Focus & Accessibility
- **Cut primary navigation from 7 tabs to 4 core places:** `Prologue` is the pre-Sprout state of the Character Sheet & Saga (not a permanent dead tab for a toddler), and `Catch-up` is an optional quest launched from a calm callout when a gap exists—leaving **Fiche**, **Arbre**, **Saga**, and **Soins** (plus **Famille & Boîte** in header/profile).
- **Anchor disclosures where the user tapped:** Clicking a Milestone node at the bottom of a Skill Tree must open its unlock sheet *adjacent to that node or in a viewport-anchored sheet* and move focus into it—never `4,716px` off-screen at the top of the page.
- **Step through Catch-up & Measurements progressively:** Replace the 19-card × 4-control Catch-up wall and 10-field Measurement spreadsheet with one-card-at-a-time (or per-Branch) stacks and quick per-metric editors.
- **WCAG AA contrast in both Dark and Light themes:** Use `var(--p-accent-ink)` on unlocked branch checkmarks, never dim interactive cards with container `opacity` below `4.5:1`, keep input/pip/slider-track boundaries `≥ 3:1`, self-host fonts for offline PWA reliability, wire `aria-pressed` / `aria-expanded` / `role="status"` / `role="alert"` / `hidden="until-found"`, and never hijack global `ArrowLeft`/`ArrowRight` keys outside the prototype switcher pill.

---

## 2. Three Radically Bold Worlds to Explore Next (`/prototype/screens?variant=A|B|C`)

Instead of three nav shells around one card grid, each variant should own its own **visual grammar, layout topology, typography, and signature interaction**:

| Variant | World & Aesthetic Thesis | Structural & Interaction Departure |
|---|---|---|
| **A — Illustrated Adventure Grimoire / Constellation Map** | Tactile handheld RPG character folio & star-chart skill tree: warm parchment-ink / obsidian-lantern surfaces, expressive serif/sans or pixel-emblem headers, equipment slots (`Pointure EU 21`, `Armure Taille 80`, `8/20 perles`) styled as a true character inventory rather than KPI sparklines, and a spatial 2D/constellation 5-Branch Skill Tree with glowing soft-prerequisite paths. | Spatial pan/zoom or radial/lane constellation Skill Tree leads; Character Sheet reads like an adventure hero folio (*who Thierry Bernard is today*, equipped sizes, latest words & skills first, curves secondary); Catch-up plays as a single-card tarot/quest deck (`Fait` / `Pas encore` / `Je ne sais plus`). |
| **B — Swiss Editorial Family Chronicle / Keepsake Book** | Quiet, typographic Swiss print & baby-book monograph (`minipo.ch` heritage): generous editorial measure, hairline ledger dividers (zero nested SaaS cards!), dated margin notes, warm photographic/memory storytelling where prose and dates lead and RPG elements sit as delicate botanical stamps & margin medallions. | **Chronicle-first**: the Saga & Prologue book IS the home screen, with a tactile timeline ruler down the margin for Rewind; Character stats sit as a crisp typographic colophon/ledger strip, and Skill Tree Milestones read as an index of firsts rather than dashboard boxes. |
| **C — Nocturnal Nursery Instrument (3 AM One-Thumb Dial)** | Ultra-low-glare warm amber-on-charcoal night instrument (inspired by Teenage Engineering / Dieter Rams / Braun bedside hardware): high-contrast tactile 48px+ physical-feeling pill keys, zero visual clutter, oversized tabular numerals, and instant haptic-style visual confirmation + undo bar. | **Action & thumb-first**: bottom half of the viewport is dedicated to effortless one-handed logging, quick stat steppers, and a scrubbable rotary/tape Rewind wheel; zero duplicate top/bottom nav bars, modal-free bottom sheets anchored right under the thumb. |

---

## 3. Full Critique Reference Table (`F1`–`F31`)

See full archived finding table (`2 P0`, `13 P1`, `13 P2`, `3 P3`; Heuristic total `19 / 40`) in:
- Repo critique snapshot: [2026-12-31-prototype-screens-critique.md](file:///home/vp/code/sprout-saga/.impeccable/critique/2026-12-31-prototype-screens-critique.md)
- Session reference log: [critique-prototype-24-reference.md](file:///home/vp/.gemini/antigravity-cli/brain/433f366e-4c10-4257-961e-ddb3e8b8c923/scratch/critique-prototype-24-reference.md)
