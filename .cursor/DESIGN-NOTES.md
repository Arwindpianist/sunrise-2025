# Sunrise / Sunset App Redesign Notes (Demo-Video Aesthetic)

Derived directly from the demo-video HTML/CSS mockups (`/workspace/sunrise-video/v4/mock/tour.css`, `/workspace/sunrise-video/v2/mock/mock.css`) and rendered v4 frames (`/workspace/sunrise-video/v4/frames/`), compared against the current codebase (`packages/ui/src/themes/tokens.css`, `packages/ui/src/themes/sunset.css`, `apps/sunrise-web/app/globals.css`).

**Core visual principle:** Calm, uncluttered, warm mobile-first utility. High-contrast ink on clean surfaces, hairline warm borders instead of heavy shadows or glossy glass gradients, generous touch targets (44–48px), scannable key-value cards, and crisp brand accents without visual noise.

---

## 1. Design System Tokens

### Brand Palettes (add / align in `apps/sunrise-web/app/globals.css` & `packages/ui/src/themes/sunset.css`)

| Role | Token | Sunrise (Light) | Sunset (Dark) |
|---|---|---|---|
| Page background | `--color-background` | `#ffffff` | `#1b1829` |
| Card surface | `--color-card` | `#ffffff` | `#252138` |
| Input / code field | `--color-field` *(new)* | `#ffffff` | `#211d32` |
| Primary ink | `--color-foreground` | `#1c1917` (warm stone-900) | `#f5f2fc` |
| Muted ink | `--color-muted-foreground` | `#6b6660` | `#bcb4ce` |
| Hairline border | `--color-border` | `#e7e5e4` (stone-200) | `#3c3553` |
| Brand primary | `--color-primary` | `#c2410c` | `#b48cf2` |
| Primary foreground | `--color-primary-foreground` | `#ffffff` | `#1b1829` |
| Soft tint (active tile, pill, tab track) | `--color-brand-soft` *(new)* | `#fff7ed` | `#302849` |
| Soft tint 2 (placeholder chip, progress track, focus ring) | `--color-brand-soft-strong` *(new)* | `#ffedd5` | `#3b3058` |
| Destructive ink | `--color-destructive` | `#b91c1c` | `#fca5a5` |
| Card shadow | `--shadow-card` *(new)* | `0 1px 2px rgba(0,0,0,0.05)` | `none` |

### Status, Calendar Clash & Pill Tokens (already partly in `globals.css` & `sunset.css` — keep aligned)

| Role | Sunrise | Sunset |
|---|---|---|
| Busy clash dot | `#d97706` (amber) | `#d9b779` *(confirm ≥3:1 on `#252138`)* |
| Event / Wedding clash dot | `#dc6b5d` (coral red) | `#d98c98` |
| Free / Suggested dot & badge | `#10b981` / `#047857` | `#6ee7b7` / `#8fc7a9` |
| Suggested card bg / border | `#f0fdf4` / `#a7f3d0` | `#1d3b36` / `#3f6255` |
| Clash warning border | `#fed7aa` | `#6b5a48` |
| Pill — Busy | bg `#fef3c7`, text `#92400e` | bg `#43382a`, text `#ecd2a4` |
| Pill — Wedding / Event | bg `#fce7f3`, text `#9d174d` | bg `#45303f`, text `#eec0d8` |
| Pill — Travel | bg `#e0f2fe`, text `#075985` | bg `#283a4a`, text `#b4d6ee` |

### Typography
- **UI Sans:** `Inter, "Inter Fallback", sans-serif`
- **Invitation Display Serif:** `Georgia, "Lora", serif` (`30px / 1.15`) inside template preview cards.
- **Scale (mobile-first):**
  - Page `h1`: `25–26px`, `font-weight: 700`, `line-height: 1.15`, `letter-spacing: -0.03em`
  - Subtitle (`.sub`): `14px`, `line-height: 1.4`, `color: var(--color-muted-foreground)`, `margin-top: 5px`
  - Card `h2`: `16px`, `font-weight: 650`, `letter-spacing: -0.01em`
  - Section `h3` / label: `13–14px`, `font-weight: 600`
  - Body / KV row: `13.5–14px`, `line-height: 1.4`
  - Micro / Eyebrow: `11px`, `font-weight: 700`, `letter-spacing: 0.14em`, `uppercase`, brand primary colour
  - KPI stat numeral: `27px`, `font-weight: 750`, `letter-spacing: -0.03em`, `font-variant-numeric: tabular-nums`

### Spacing, Radii & Core Primitives
- **Page gutter (mobile):** `padding: 20px 16px`, vertical stack gap `12px`.
- **Cards:** `border: 1px solid var(--color-border)`, `border-radius: 12px`, `padding: 14px–16px`, `box-shadow: var(--shadow-card)`, internal gap `10px`. Drop heavy translucent blurs and decorative rainbow gradients (e.g. in `mobile-menu.tsx`).
- **Buttons:** Primary CTA `height: 44px–48px`, `border-radius: 8px`, `font-size: 14–15px`, `font-weight: 650`, full-width on mobile. Secondary: `bg-card border border-border`. Small: `height: 34px`, `font-size: 12.5px`.
- **Inputs:** `min-height: 42px`, `border-radius: 8px`, `padding: 10px 12px`, `bg-field`, focus ring `border-color: var(--color-primary); box-shadow: 0 0 0 2px var(--color-brand-soft-strong)`.
- **Segmented Step Indicator:** 4 equal horizontal bars (`height: 5px`, `gap: 5px`, `border-radius: 99px`), completed/active in `var(--color-primary)`, upcoming in `var(--color-border)`.
- **Segmented Tabs (e.g. Email | WhatsApp | SMS, Sign up | Log in):** Track `bg-brand-soft p-1 rounded-[10px]`; active tab `bg-card text-primary rounded-[7px] shadow-xs font-semibold`.
- **Channel Tiles (3×2 grid on mobile, `gap: 8px`):** `border-radius: 10px`, `padding: 12px 4px`, centered 18–20px icon + `13px` semibold label, small `16px` top-right corner check badge when selected, selected surface `bg-brand-soft border-primary`.
- **Key-Value Summary Card:** Stacked `.kv` rows (`flex justify-between gap-2.5 text-[13.5px]`, muted label left, semibold value right, `1px` divider where needed).
- **Mobile Top Header:** `height: 56px`, `border-b border-border`, left sidebar/menu trigger + current section title in muted `14px`, right brand wordmark (`Sunrise` / `Sunset`) in `var(--color-primary)` `font-weight: 750`.
- **Empty States & Toasts:** Centered soft icon box (`38×38px`, `rounded-[10px]`, `bg-brand-soft text-primary`), 1-line title, 1-line muted helper, 1 primary CTA. Toasts: dark inverted pill (`bg-foreground text-background rounded-[10px] px-4 py-3 shadow-lg`).
- **Motion:** Subtle active press (`active:scale-[0.98] transition-transform duration-150`), `180–250ms cubic-bezier(0.32, 0.72, 0, 1)` on tab/step switches, respect `prefers-reduced-motion`.

---

## 2. Current App vs. Mockups — Key Gaps

1. **Surface & contrast warmth:** Current Sunrise uses neutral oklch grays and heavy orange-tinted card borders (`border-orange-200`, `bg-emerald-50/70`, `bg-blue-50/70`) mixed together. The mockups stick strictly to warm stone neutrals (`#1c1917 / #6b6660 / #e7e5e4`) + single primary accent (`#c2410c`) + semantic status tints only when conveying state.
2. **Mobile chrome & clutter:** `mobile-menu.tsx` has 6 overlapping decorative gradient/shimmer divs; public pages have a massive 3-button cookie banner that hides the hero CTA. Mockups use a single crisp 56px top bar and clean cards.
3. **Dense forms vs. guided cards:** Several dashboard pages (`contacts`, `balance`, `settings`) stack wide desktop-style cards and banners. Mockups group fields into tight 14px-padded cards with clear `kv` summaries and a single bottom full-width CTA.

---

## 3. Page-by-Page Redesign Notes (Mobile-First, Both Brands)

### 1. Dashboard Home (`apps/sunrise-web/app/dashboard/page.tsx`)
- Replace heavy promo/status banners with a **2×2 KPI stat grid** (`stat` `27px` tabular numerals: Events, Contacts, Messages Sent, Token Balance) in compact `12px`-radius cards.
- Add a full-width primary CTA card/button right under KPIs (**"New event"** / **"New memorial notice"**).
- Recent events list: clean `.list` / `.item` rows with hairline dividers, status `tag` pills (`good` green for Sent, `soft` for Scheduled, `gray` for Draft), and chevron.
- Compact check-in status into a single inline row card instead of a tall alert box.

### 2. Create Event Flow (`apps/sunrise-web/components/events/create/*`)
- **Shell (`redesigned-create-event-page.tsx`):** Add the 4-bar horizontal step progress indicator right under the `h1` + subtitle (`Step X of 4`). Keep a single sticky/bottom full-width 48px primary CTA (`Continue with Sat 20 Mar`, `Preview 6 channels`, `Review & send`).
- **Step 1–2 Date & Clash Picker (`date-clash-picker.tsx`):** Match the mockup's clean 7-column calendar card (`day` 33px cells, crisp amber/red dots, solid green `#047857`/`#6ee7b7` pill for suggested free date), followed immediately by either the clash summary card (avatar initials + guest name + Busy/Wedding/Travel pill + green "Suggested free date" card) or the clean green-checkmark **"No clashes on Sat 20 Mar — All 48 guests look free"** card, plus a compact `.kv` summary card (Event / Time / Location).
- **Step 3 Channels & Templates (`email-template-step.tsx`, `message-preview-section.tsx`, `sms-preview.tsx`, `channel-icons.ts`):**
  - Use the **3×2 channel tile grid** with custom Slack SVG mark and top-right check badges; ensure zero label truncation at 360px.
  - Use the **segmented tab bar** (`Email | WhatsApp | SMS`) above the preview card.
  - In SMS preview, show the character bar (`121 / 160 characters` + `1 SMS` green pill + `8px` rounded progress bar) and a `.kv` footer (`Recipients: 48`, `Personalisation: Each recipient's first name`).
  - Highlight merge placeholders (`{{first_name}}`, `{{event_date}}`) using the `.ph` inline chip (`bg-brand-soft-strong text-primary rounded px-1 font-semibold`).
- **Step 4 Review (`review-step.tsx`):** Single `.kv` summary card + itemized channel token cost card (reading from `lib/channel-rates.ts`) + clear wallet balance before/after row.

### 3. Templates (within Create Event & `lib/template-registry.ts`)
- Display template thumbnails using the mockup's `.invite` card style: `bg-brand-soft rounded-[10px] p-5 text-center` with uppercase eyebrow + `Georgia/Lora` serif title + subtle divider, selected state with `1px` primary border ring.

### 4. Contacts (`apps/sunrise-web/app/dashboard/contacts/page.tsx`)
- Compact search bar + horizontal scrollable category filter chips (`.chip` / `.chip.on`) at top.
- Contact rows: `36px` circular initials avatar (`.av`), bold name + muted email/phone on left, channel-reachability tags + 3-dot menu on right, separated by hairline borders.
- Put "Share contact link" and "Import CSV/vCard" behind clean secondary action buttons / bottom sheet rather than permanent tall banners above the list.

### 5. Insights / Statistics (`apps/sunrise-web/app/dashboard/statistics/page.tsx`)
- Segmented range selector (`7d | 30d | 90d`) using the `.tabs` primitive.
- 3-up KPI summary cards (Tokens Burned, Messages Sent, Events), followed by a clean vertical bar chart (`.chart` rounded top bars in `var(--color-primary)`) and a compact per-channel breakdown card instead of a wide horizontal-scrolling table on 360–390px screens.

### 6. Billing & Plan (`apps/sunrise-web/app/dashboard/balance/page.tsx`, `app/dashboard/plan/page.tsx`)
- Top wallet card: large `27px` token balance numeral + subtle `8px` usage bar + current tier badge.
- Token top-up packs in a clean **2-column mobile grid** (`grid2`) with clear RM price and per-token value, single primary CTA to checkout.
- Plan comparison: remove all "Coming Soon" sections; show included monthly tokens and flat channel rates from `lib/channel-rates.ts` in a clean `.kv` list.

### 7. Settings (`apps/sunrise-web/app/dashboard/settings/page.tsx`)
- Match the Sunset Profile mockup frame:
  - Card 1 (**Profile**): `36px` initials avatar + name/email header, stacked `Full name` & `Email` inputs (`42px` height), full-width primary `Save profile` button (shows checkmark `Profile saved` state).
  - Card 2 (**Privacy & security**): hairline-divided rows with native-style `40×23px` toggle switch for Marketing emails, compact `Export` secondary button for Personal data, and subtle `Delete` danger button for Delete account.

### 8. Landing Page & Pricing (`components/public/home-page-client.tsx`, `SunsetMarketingHome.tsx`, `pricing-redesign.tsx`)
- Replace the heavy multi-gradient `mobile-menu.tsx` drawer with a clean solid `bg-card` slide-over using the exact same `56px` header + bordered nav items.
- Compact the mobile Cookie Consent banner so it never blocks the hero CTA.
- In the homepage interactive demo (`sunrise-flow-demo.tsx`), frame it in the same clean `12px`-radius card with the 4-bar step indicator and working local sample clash/channel data (zero 401 errors).
- On `/pricing`, remove colorful mismatched info boxes (`bg-blue-50`, `bg-emerald-50`) in favour of unified `bg-card border-border` + `bg-brand-soft` cards reading live rates from `lib/channel-rates.ts`.
