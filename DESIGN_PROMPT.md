# Design prompt for Antigravity: full UI/UX, "Emerald & Copper" style

> **How to use:** put this file in `replica/` next to `ANTIGRAVITY.md`, put the
> reference picture at `replica/design-reference.webp`, attach the same picture
> in the Antigravity chat, then send:
>
> **"Read replica/DESIGN_PROMPT.md and replica/ANTIGRAVITY.md. Using the attached
> picture as the visual style reference, design and build the complete UI. Start
> with Step 1 and show me before moving on."**

---

## Role and goal

You are a senior product designer and front-end engineer. Design and build the
**complete UI/UX** of **Castwave** (placeholder name, from `src/config/brand.ts`), a
multistreaming SaaS: creators stream live or schedule pre-recorded videos to
YouTube, Facebook, Twitch and other platforms at the same time.

The screens and flows are already defined in `replica/recon.md` (S01–S35, F01–F12)
and `replica/ANTIGRAVITY.md` section 6. This prompt defines **how it looks and feels**.

## How to use the reference picture

The attached image shows two phones with a premium "luxury fintech" look.
**Take only the visual style from it**: colours, materials, shapes, spacing,
typography feel, icon style, depth. **Do not copy** its text (it is placeholder
gibberish), its "N" logo, its "Global Connect" name or its exact layouts. Make our
own logo: a simple monoline copper mark (for example a signal wave or a broadcast
icon made of one continuous line).

What the reference shows, and what to carry over:

1. **Deep emerald green** background, almost black-green at the edges, with a
   soft radial glow in the centre.
2. **Brushed copper / rose-gold metal cards**: warm gradient, fine horizontal
   brushed texture, soft highlight on the top edge, deep soft shadow below.
3. **One bright cream-white card** used as the focal point among the copper ones.
4. **Darker green tiles** (slightly lighter than the background) for secondary
   content, in a 2-column grid on mobile.
5. **Round copper icon buttons** and **pill-shaped buttons** (copper fill or dark
   green fill with copper text).
6. **Thin line icons** in copper, about 1.5 px stroke.
7. **Wide, thin, geometric uppercase headings** with generous letter-spacing;
   small uppercase section labels with a chevron (›) on the right.
8. Large corner radii, lots of breathing room, calm and premium, few colours.

## Design tokens (put them in `tailwind.config.ts` and as CSS variables)

```css
:root {
  /* emerald surfaces */
  --bg-deep:      #06251D;   /* page edges, footer */
  --bg:           #0A3328;   /* main background */
  --bg-glow:      #11493A;   /* centre radial glow */
  --surface:      #0E3F32;   /* tiles, sidebar */
  --surface-2:    #145243;   /* hover, inputs */
  --line:         rgba(222,170,128,.18);  /* copper hairlines */

  /* copper metal */
  --copper-100:   #F3D2B6;
  --copper-300:   #DDA77F;   /* text and icons on green */
  --copper-500:   #B97F58;   /* main copper */
  --copper-700:   #8A5A3B;
  --copper-grad:  linear-gradient(135deg,#8E5D3D 0%,#C48E66 30%,#E9C2A0 50%,#BE865E 70%,#8A5A3B 100%);

  /* cream card */
  --cream:        #F7F2EC;
  --ink:          #1B2A25;   /* text on copper and cream */
  --ink-muted:    #4A5A54;

  /* status */
  --live:   #E5484D;  --ok: #3DD68C;  --warn: #F5B54A;

  --radius-card: 28px;  --radius-tile: 22px;  --radius-pill: 999px;
  --shadow-card: 0 24px 48px -16px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.35);
}
```

Brushed metal: `background: var(--copper-grad)` plus an overlay of very fine
horizontal lines (`repeating-linear-gradient(0deg, rgba(255,255,255,.04) 0 1px, transparent 1px 3px)`)
and a faint noise PNG at 4% opacity. Make it a reusable `.metal` class.
Do not overuse it: **at most 2–3 copper cards per screen**; everything else is green.

Typography:
- Headings: **Josefin Sans** or **Montserrat**, weight 300–400, uppercase for the
  hero and section titles, letter-spacing 0.08–0.12em, copper-300.
- Body and UI: **Inter**, 400/500, cream at 85% opacity on green, ink on copper/cream.
- Numbers (stream keys, timers, stats): **JetBrains Mono** or tabular Inter.
- Scale: 12 / 14 / 16 / 20 / 24 / 32 / 48 / 64.

Icons: **lucide** at 1.5 px stroke, copper-300 on green, ink on copper.

Motion: 150–250 ms ease-out; cards lift 2 px with a stronger shadow on hover; a
slow sheen sweeps across a copper card on hover; the LIVE dot pulses. Respect
`prefers-reduced-motion`.

Accessibility (non-negotiable): body text at least 4.5:1 contrast. Check
copper-300 on `--bg` and ink on the copper gradient's lightest and darkest
stops; adjust shades if any fail. Visible focus ring (2 px cream + 2 px offset).
Everything works by keyboard. Do not rely on colour alone for status.

## Component library (build first, show on a `/design` page)

Buttons (copper pill, dark-green pill, ghost, danger, round icon button, sizes,
loading, disabled) · Copper metal card · Cream focal card · Green tile ·
Section header (uppercase label + ›) · Inputs, textarea, select, date/time,
timezone picker, toggle (copper knob), checkbox, radio, slider · Copy field with
masked secret and reveal · Destination row (platform icon, name, toggle, status) ·
Plan-limit counter ("3 of 5" with a thin copper bar) · Status badges (Scheduled,
Live with pulsing dot, Ended, Failed) · Stepper for the 4-step wizard · Tabs ·
Table / list rows · Modal and drawer · Toasts · Empty state (line illustration
in copper + one action) · Skeleton loaders (green shimmer) · Avatar and avatar
stack · Upload dropzone with progress · Video tile (speaking ring in copper,
muted, camera off) · Chat message with platform badge · Plan card (the
recommended plan is the copper metal card, others are green) · Sidebar and
top bar · Mobile bottom tab bar (like the reference's bottom row).

## Pages to design and build

### A. Marketing website (public)

1. **Home**: hero with thin wide uppercase headline ("STREAM EVERYWHERE AT ONCE"
   or better), short subline, copper "Start free" pill + ghost "See pricing";
   on the right a phone and laptop mock showing our app in this style (copper
   cards floating on emerald, like the reference composition). Then: logos row of
   supported platforms (monochrome copper), "How it works" in 3 copper-numbered
   steps (Choose source → Pick destinations → Go live or schedule), feature
   grid of green tiles (Studio, Encoder, Pre-recorded, Scheduling, Unified chat,
   Players, Team), one cream focal card for the key benefit, testimonials,
   FAQ accordion, final CTA band on a copper metal panel, footer on `--bg-deep`.
2. **Features** pages: Studio, Encoder, Pre-recorded, Multistreaming.
3. **Pricing**: monthly/yearly toggle, 5 plan cards (Standard = copper
   "Recommended"), full comparison table, add-ons, FAQ.
4. **Sign in / Sign up / Forgot password / Accept invite** (S01): centred cream
   card on emerald with the copper logo above it.
5. Legal pages (Terms, Privacy) in a simple readable layout.

### B. Logged-in app (all screens S02–S35)

Desktop: left sidebar on `--surface` with copper active state (copper bar on the
left + copper text), top bar with the copper **Create** pill.
Mobile: bottom tab bar (Home, Streams, Create (+, copper round), Content, More),
2-column tile grids like the reference.

- **Home S02**: greeting, Instant Studio as a copper metal card with Enter /
  Copy link; three source cards (Studio, Encoder, Pre-recorded) as green tiles;
  "Upcoming streams" list; usage meters (storage, bandwidth) as thin copper bars.
- **Streams S08 / S09**, **Pre-recorded wizard S10–S13**, **Encoder S14**
  (stream key in a copper card with mono digits, like the reference's card
  number), **Destinations S05–S07**, **My Content S26**, **Players S27–S28**,
  **Websites S29**, **Team S30**, **Profile S31**, **Billing S32**,
  **Upgrade modal S33**, **Notifications S34**, **Public player S35**.
- **Studio S15–S25**: darker canvas (`--bg-deep`) so video stands out; stage in
  the centre; copper only for primary actions (Go Live, Invite); right rail
  panels as green; LIVE state turns the Go Live pill into a red "End" pill.

Every screen: empty, loading, error, at-limit states; desktop 1440, tablet 768,
mobile 375; dark is the default theme. Add a **light theme** too: cream
background, white cards, copper accents, emerald as the text/primary colour.

## Steps (stop after each and show me screenshots)

1. Tokens, fonts, `.metal` texture, logo, and the `/design` component page.
2. Marketing home + pricing + auth pages.
3. App shell (sidebar, top bar, mobile tab bar) + Home S02 + Streams S08/S09.
4. Pre-recorded wizard, Encoder, Destinations, Content.
5. Studio screens.
6. Players, Websites, Team, Billing, Profile, Notifications, public player.
7. Polish pass: motion, all states, responsive, accessibility audit (contrast,
   focus, keyboard, screen-reader labels), light theme.

## Rules

- Style from the picture only; all text, logo and layouts are our own.
- Use the tokens; no new hard-coded colours.
- Real, sensible UI copy (no lorem ipsum, no gibberish like in the reference).
- Use the screens and data from `replica/recon.md`; when unsure what a screen
  needs, ask me instead of inventing features.
- Restraint: emerald is the canvas, copper is the jewellery. If a screen feels
  busy, remove copper, not green.
