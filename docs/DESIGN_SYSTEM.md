# IEEE-HKN Beta Epsilon — Design System, Brand Compliance & Accessibility Spec

- **Editable Figma Design File:** [IEEE-HKN Beta Epsilon — Website Design Concept](https://www.figma.com/design/Y2dfhxR99uO0SrDXtOxJoo)
- **Interactive Desktop/Mobile Prototype:** [`visual-mockup-v3.html`](./visual-mockup-v3.html)
- **Source Guidelines:** IEEE-Eta Kappa Nu Identity Guidelines (`20-EA-337`) + University of Michigan Brand & VSO Identity (`https://brand.umich.edu/design-resources/`)

---

## 1. Visual Direction: Architectural Editorial IEEE

To look authentically institutional and engineered—avoiding generic rounded-gray-card AI templates:
- **Sharp Geometry:** Crisp `0px–2px` corners across buttons, containers, inputs, and bars, accented purposefully with the **45° / 135° IEEE Master Brand Wedge**.
- **Open Canvas & Hairline Grids:** Pure Light (`#FFFFFF`) and Deep Navy (`#071629`) open canvases divided by `1px` structural hairline rules (`border-t` / `border-b` / `divide-y`), underline tabs, and unboxed tabular schedules/ledgers.
- **Confident Brand Contrast:** Full-bleed **IEEE-HKN Navy (`#002855`)** hero and footer bands paired with crisp **IEEE-HKN Gold (`#FFC72C`)**, **IEEE Blue (`#00629B`) / Process Cyan (`#44C8F5`)**, and tasteful **IEEE-HKN Scarlet (`#BA0C2F`)** accents.

---

## 2. Strict Legal & Brand Compliance

### University of Michigan VSO Policy (`brand.umich.edu`)
- **Permitted:** Michigan Blue & Maize color harmonies; plain-text descriptive references (*"Beta Epsilon Chapter at the University of Michigan"*).
- **Prohibited:** Block M, official U-M seal, standalone slab-serif letter "M", proprietary *Victors* font, or any lock-up implying official University sponsorship or endorsement.
- **Required Footer Attribution:** Clearly state *"Voluntary Student Organization at the University of Michigan"*.

### IEEE-Eta Kappa Nu Identity Guidelines (`20-EA-337`)
- **Text Usage (p. 13):** Always hyphenate **`IEEE-Eta Kappa Nu`** on first reference and **`IEEE-HKN`** on subsequent references and headlines. Always include `IEEE-`.
- **Logo & Chapter Lock-Up (p. 5–7, 9–12):**
  - Use **Option 6 Chapter Lock-Up**: official horizontal IEEE-HKN logo separated by a vertical rule (`|`) from `Beta Epsilon Chapter / Ann Arbor, MI`.
  - Switch logo colors strictly by background contrast: Navy/Black logo on Light backgrounds; White logo on Dark backgrounds.
  - Digital minimum width: `100px` for Primary Logo (`>= ½x` clear space on all sides); `50px` for Wheatstone (`>= ½x` clear space) and full-color Crest (`>= ¼x` clear space).
  - Never distort, rotate, outline, add drop shadows, add containment boxes, or alter Crest colors/cropping.
- **Official Motifs (p. 16–17):**
  - **IEEE-HKN Triple Diamond:** Unrotated, `25%–50%` opacity watermark. On Light backgrounds: Gold + Scarlet + Navy. On Dark Navy backgrounds: reverse ONLY the navy diamond to **White**. Never render all-white or below `25%` opacity.
  - **IEEE Master Brand Wedge:** `45°` or `135°` angle only, used sparingly on footer/hero dividers.
- **Photography (p. 18):** Use copyright-owned original chapter photos (Scholarship, Character, Attitude themes). Never pull uncredited images from Google search.

---

## 3. Color Tokens (Light & Dark Mode)

Keep UI colors grounded in official IEEE-HKN + UMich specifications (minimizing generic off-brand emerald green; subtle UMich Taubman Teal `#00B2A9` may be used sparingly if ever needed).

| Semantic Role | CSS Token | Light Mode | Dark Mode | WCAG AA+ Contrast & Notes |
|---|---|---|---|---|
| Canvas Background | `--bg-canvas` | `#FFFFFF` | `#071629` | Open primary page surface |
| Secondary Surface | `--bg-surface` | `#F5F7FA` | `#0D223D` | Corporate band, drawers, alternating strips |
| Hairline Divider | `--border-rule` | `#CBD5E1` | `#1E3554` | `1px` structural grid & table rules |
| Primary Text | `--text-primary` | `#0B1220` | `#F8FAFC` | `> 16:1` contrast |
| Secondary Text | `--text-secondary` | `#334155` | `#CBD5E1` | `> 10:1` contrast |
| Muted Metadata | `--text-muted` | `#475569` | `#94A3B8` | `>= 6.8:1` contrast |
| Brand Navy | `--brand-navy` | `#002855` | `#002855` | PMS 295 / Michigan Blue harmony |
| Brand Navy Deep | `--brand-navy-deep` | `#001B3A` | `#030C1A` | Footer/photo inset contrast |
| Brand Gold | `--brand-gold` | `#FFC72C` | `#FFC72C` | PMS 123 C / Maize harmony (buttons on Navy, projected bars) |
| Accessible Gold Text | `--brand-gold-ink` | `#8A5D00` | `#FFC72C` | `5.5:1` on White / `12.1:1` on Dark — never put raw `#FFC72C` text on white |
| Approved / Interactive | `--brand-ieee-blue` | `#00629B` | `#44C8F5` | PMS 3015 (`6.4:1` Light) / Process Cyan 60% (`9.6:1` Dark) |
| Alert / Waitlist / Accent | `--brand-scarlet` | `#BA0C2F` | `#F06A78` | PMS 200 C (`6.4:1` Light / `6.3:1` Dark) |

---

## 4. Typography Stack (`next/font/google`)

- **Display Headings (sparingly, per IEEE p. 15):** `Source Serif 4` (or `Merriweather`)
- **UI & Navigation:** `IBM Plex Sans` (`Medium`, `SemiBold`, `Bold`)
- **Body Copy:** `Open Sans` (`Regular`, `SemiBold`, `Bold`, official IEEE web font)
- **Technical Data / Dates / Credits:** `IBM Plex Mono` (`font-variant-numeric: tabular-nums`)
- **Minimum Sizes:** `14px–16px` body text (`1.5–1.6` line-height); `12px` floor for mono labels and badges.

---

## 5. Responsive (Desktop & Mobile) & WCAG 2.1 AA+ Checklist

- **Breakpoints:** Verified on Mobile (`390px`), Tablet (`768px`), and Desktop (`1440px`, `max-w-6xl` full-width container).
- **Navigation:** Full horizontal underline navbar on desktop (`>= md`); compact lock-up + `>= 44×44px` menu button opening an accessible **Mobile Navigation Drawer** (`aria-expanded`, `Escape` to close, focus management) on mobile.
- **Zero Horizontal Overflow on Mobile:** All multi-column schedules, shift lists, creator attendance override tables, activity ledgers, and progress tables stack cleanly into vertical rows/cards below `md`.
- **Touch Targets:** Minimum `44×44px` (`min-h-[44px]`) on all interactive controls, inputs, tabs, checkboxes, and buttons.
- **Non-Color Status Signaling:** Always pair color with explicit icons and labels (`✓ APPROVED`, `◷ SIGNED UP`, `! PENDING / FULL`) and use diagonal hatched stripes for projected segments in `DualProgressBar`.
- **Keyboard & Screen Readers:** `3px` high-contrast `:focus-visible` outlines (`#00629B` Light / `#FFC72C` Dark), skip-to-content link, semantic `<header>/<nav>/<main>/<footer>`, `role="dialog" aria-modal="true"` on drawers, `role="progressbar"` with `aria-valuenow`/`aria-label`, and `prefers-reduced-motion` support.
