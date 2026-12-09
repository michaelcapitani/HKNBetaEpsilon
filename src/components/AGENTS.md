# UI, Brand & Accessibility Rules (`src/components/`)

Apply these rules whenever creating or editing React components, layouts, or styles for the IEEE-HKN Beta Epsilon website. Full spec: `docs/DESIGN_SYSTEM.md`.

## Visual Direction (Architectural Editorial IEEE)
- Use sharp `0px–2px` corners, open Light (`#FFFFFF`) and Dark Navy (`#071629`) canvases separated by `1px` hairline rules, underline tabs, unboxed tabular ledgers/schedules, and full-bleed IEEE-HKN Navy (`#002855`) hero/footer bands.
- **Avoid generic AI-template styling:** Do NOT wrap every section in rounded gray `rounded-xl bg-gray-50` cards.
- Stay grounded in the official IEEE-HKN + UMich palette: Navy `#002855`, Gold `#FFC72C` (accessible text `#8A5D00`), IEEE Blue `#00629B`, Process Cyan `#44C8F5`, Scarlet `#BA0C2F` / `#F06A78`. Minimize off-brand emerald green.

## Brand Compliance (`20-EA-337` + UMich VSO)
- Use the **Option 6 Chapter Lock-Up** (IEEE-HKN horizontal logo + vertical rule `|` + `Beta Epsilon Chapter`), switching to the white logo on dark backgrounds (`>= 100px` wide, `>= ½x` clear space).
- Never distort, rotate, recolor, crop, or add drop shadows to the Wheatstone, primary logo, or full-color Crest (`>= 50px`, `>= ¼x` clear space).
- Use the **IEEE-HKN Triple Diamond** unrotated at `25%–50%` opacity; on dark navy backgrounds reverse ONLY the navy diamond to white.
- Never use the UMich Block M, official U-M seal, or *Victors* font.

## Responsive & WCAG 2.1 AA+ Requirements
- Support full-width desktop (`1280px–1440px+`) and zero-overflow mobile (`390px`), replacing wide tables with stacked rows below `md`.
- Enforce `>= 44×44px` touch targets for buttons, nav links, and the mobile navigation drawer.
- Maintain `>= 4.5:1` text contrast in both Light and Dark modes, visible `3px` `:focus-visible` rings, semantic landmarks, proper ARIA roles (`role="dialog"`, `role="progressbar"`), `prefers-reduced-motion` support, and explicit icon + text labels (never color alone).
- Never return fake placeholder data (e.g., dummy sponsor cards) when the database returns an empty list; render an honest empty state instead.
