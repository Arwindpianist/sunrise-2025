# Fix and improvement brief: sunrise-2025.com and sunset-2025.com

You are working on the codebase behind two production sites that share one Next.js codebase deployed on Vercel, with a Neon Postgres database:

- **Sunrise** (https://sunrise-2025.com): event invitations and multi-channel messaging (email, Telegram, Slack, Discord).
- **Sunset** (https://sunset-2025.com): the memorial and remembrance companion. It shares accounts, the token wallet and the events list with Sunrise.

The two brands are selected by hostname or a brand config (`data-brand`). Both are run by Sunrise Sunset Services (Malaysia).

A QA pass on 10 December 2026 (desktop, mobile emulation at 390x844, email delivery through Zoho Mail, and a read-only technical audit) found the issues below. Fix them all, in priority order. Work from the code: find the real cause of each issue yourself rather than assuming one from this brief.

## Ground rules

- Keep both brands working. Most fixes apply to the shared code, so check each fix on both brands.
- Don't break the flows that already work: login, contacts, creating and sending events and notices, email delivery, daily check-in, referrals, the wallet, and PDPA data export.
- Don't change production data, don't run destructive migrations, and don't send real messages to anyone while testing.
- Use a branch and open a pull request. Don't push to the production branch.
- If something can't be fixed safely, or needs a product decision (for example pricing or "unlimited" token wording), leave it and list it under open questions.
- Run the existing lint, type-check, tests and build before you finish.

## P0: fix before investor review

1. **Sunset SEO points at Sunrise.** Every Sunset page sets `rel=canonical`, `og:url` and social images (`og:image`, `twitter:image`) to `https://sunrise-2025.com`. Sunset's `robots.txt` declares `Sitemap: https://sunrise-2025.com/sitemap.xml`, and its `sitemap.xml` lists only sunrise-2025.com URLs. Sunset's contact page has the meta description and title "Reach the Sunrise team…" and "Contact | Sunrise". Sunset's contact, privacy and terms pages show `admin@` and `support@sunrise-2025.com`. `/manifest.json` on Sunset says "Sunrise - Event Management", although pages link `/manifest-sunset.json`.
   **Done when:** every Sunset SEO field, robots and sitemap entry, and contact or legal email uses the Sunset domain and brand, and Sunrise is unchanged.

2. **Permanent "upgrading" messaging.** A sitewide banner says "We are currently upgrading Sunrise/Sunset. Some features may be limited…". The login form says "Platform upgrades are in progress", the homepage has a "Platform upgrade in progress" pill, and `/features` has a "Public experience redesign" section. Emergency SOS is listed in the sidebar but says "temporarily paused".
   **Done when:** the banners and upgrade copy are removed, or driven by a config flag that is off by default. Paused features are hidden from navigation or clearly labelled, without looking broken.

3. **Broken content pages.** Nine Sunrise URLs in the sitemap return HTTP 200 but render the 404 page:
   - `/blog/wedding-planning-tips`
   - `/blog/corporate-event-success`
   - `/blog/event-automation-tools`
   - `/blog/multi-channel-communication`
   - `/blog/seasonal-event-ideas`
   - `/case-studies/wedding-success-story`
   - `/case-studies/corporate-conference`
   - `/case-studies/birthday-celebration`
   - `/case-studies/charity-fundraiser`

   On Sunset, the blog and case-study detail pages render the blog or case-study index instead of the article.
   **Done when:** each listed URL either shows its real content or returns a real 404 or 301, and the sitemap lists only pages that exist.

4. **Sunset login gives no error on a wrong password.** After a wrong password, no error, toast or inline message appears, even after 10 seconds. The API returns 401 from `/api/auth/callback/credentials`. Sunrise shows "Invalid credentials".
   **Done when:** Sunset shows a clear "Invalid email or password" message, and the button returns to its normal state.

5. **Install-app banner covers the UI.** The fixed "Install Sunrise/Sunset app" card sits over the header, the page title and, on Sunset mobile, the sidebar toggle. It intercepts clicks (a click on "Create Event" failed until it was dismissed) and comes back on navigation.
   **Done when:** the prompt doesn't cover content or controls on desktop or mobile, can be dismissed, and stays dismissed.

6. **Admin area is slow and thin.** On Sunrise, `/dashboard/admin` stayed on "Loading admin dashboard..." for more than 20 seconds, and manage-users was also slow. `/dashboard/admin/manage-users` shows only an empty "Select a user..." dropdown, with no user list, search, or loading or empty state. Admin figures are confusing: "3 total contacts" appears under the "Events Created 0" card.
   **Done when:** the admin overview loads quickly or shows a skeleton with progress, Manage Users shows a searchable, paginated user list (actions can stay as they are), and card labels match their numbers.

## P1: fix next

7. **Form validation is toast-only.** On event and notice creation, submitting an incomplete form shows only a transient toast ("Missing details: Please provide event title and date"), with no inline field errors and no required markers. Hour and minute are disabled until a date is picked, with no explanation. On Sunset the toast says "event title and date" while the UI says "memorial notice". On Sunrise login, `notanemail` produced no feedback.
   **Done when:** required fields are marked, errors appear next to the field with `aria-invalid`, disabled time fields explain why, and wording matches each brand.

8. **Banners overlap errors.** On Sunrise login the cookie banner overlaps the "Invalid credentials" toast. On Sunset the cookie banner overlays content and reappears after login.
   **Done when:** toasts are always visible above banners, and a cookie choice persists across login.

9. **Invitation emails lack actions and branding.** The Sunrise invitation ("You're invited: …") has no RSVP or action link, no logo, and no unsubscribe link. The Sunset notice is plain, with no Sunset branding and no unsubscribe link. Delivery itself works: all test emails reached the inbox within about a minute.
   **Done when:** invitations carry the correct brand logo and colours, include an unsubscribe or opt-out link where appropriate for bulk messages, and include an RSVP or response link if the product supports responses. If RSVP isn't built, note it as a product decision instead of inventing it.

10. **Token and balance wording is inconsistent.** The wallet shows "100000" with no thousands separator, next to "Unlimited tokens available" and "RM0.14 per token" on the Enterprise plan, while the ledger still records a charge per email. On the Messages page, the totals show RM0.10 savings but the message row shows RM0.05.
    **Done when:** numbers are formatted, the unlimited and per-token wording agree with how tokens are actually charged, and savings figures match. If "unlimited" is intended, say so consistently and don't show a charge.

11. **Per-page SEO basics.**
    - Both sites reuse one title on almost every page (for example "Sunrise - Celebrate Life's Beautiful Moments").
    - Each page's canonical points to the homepage.
    - The first HTML response is an empty client-side shell with about 5 or 6 visible words.
    - There is no structured data.
    - Sitemap `lastmod` is the request time, and the sitemap lists 8 `/dashboard` URLs that redirect to login.
    - The 404 page is marked `robots: index, follow`.
    - `/favicon.ico` and `/apple-touch-icon.png` return 404.

    **Done when:** each public page has its own title, description and canonical; key content is server-rendered where practical; Organization and SoftwareApplication JSON-LD are added; the sitemap has real dates and no dashboard URLs; the 404 page is `noindex`; and favicon and Apple touch icons are served.

12. **Security headers.** Neither site sends `Content-Security-Policy` or `Referrer-Policy`. HSTS lacks `includeSubDomains`. `x-powered-by: Next.js` is exposed. `www.` serves a duplicate 200 instead of redirecting to the bare domain.
    **Done when:** a CSP that doesn't break the app, a Referrer-Policy, and `includeSubDomains` are set, `x-powered-by` is removed, and www redirects with a 301. Test the CSP carefully against login, payments and email links.

13. **Accessibility.**
    - Sunrise orange `#ff6900` on white is 2.88:1, and a button is 2.76:1.
    - Sunset muted text fails contrast on 60 homepage elements and 43 pricing elements.
    - Icon-only buttons, including comboboxes, have no accessible name.
    - The three pricing calculator inputs have no labels.
    - Heading order skips levels.
    - "Start" and "Learn more" links aren't descriptive.
    - Some tabs have `aria-controls` pointing to elements that don't exist.

    **Done when:** Lighthouse accessibility improves on home, login and pricing for both brands, and these specific items are fixed.

## P2: fix later

14. `/dashboard/events/new` calls `GET /api/events/new`, gets a 500 "Failed to load event", and silently redirects to `/dashboard/events`. It should 404 or redirect to `/dashboard/events/create`.
15. Homepage demo previews don't match the input. The Sunrise demo event "Dec 24, 2026 5:00 PM" previews as "Thursday, December 31st 2026, 5:00 AM", and the "Wedding Invitation" preview uses the subject "Summer Celebration". On Sunset mobile, picking 24 Dec 2026 2:00 PM previewed "Monday, December 28th 2026, 5:31 AM".
16. Sunset settings: the Full Name field is empty although the dashboard greets the user by name, and the check-in reminder toggle says "On" while showing "Status: Disabled".
17. The check-in 7-day streak shows duplicated values ("D2 +1 +1"). On mobile the streak row is clipped at the right with no scroll cue. On Sunset mobile the "Day 1 streak" badge is red on red.
18. Privacy says "Effective Date: July 19, 2025" but "Last Updated: January 2025". Sunset's terms are very short (about 1,280 characters) for a paid messaging product; flag this for legal review rather than writing new legal terms. `/signup` returns 404 and should redirect to `/register`.
19. Mobile layout: the admin tab strip labels run together, and the Manage Users tab bar clips "Test Notifi…" with no scroll cue. On event and notice creation, the date, hour and minute fields wrap awkwardly and placeholders are cut off. Sunset's public hamburger icon is dim on the dark background. Sunset contacts have a narrower side margin than other pages.
20. Trust signals: there is no contact form, phone number or business address, and no analytics or error monitoring was detected. Claims like "Join thousands" and anonymous testimonials aren't backed by evidence. Add a contact form and remove or qualify unsupported claims only if it fits the existing product; otherwise list them as recommendations.
21. Performance: mobile Lighthouse performance is 79 to 87 on home and pricing. Reduce unused JavaScript (about 44 KiB) and render-blocking resources to push mobile scores above 90.

## Verification

Before finishing, check and report:

- `npm run build` (or the repo's equivalent), lint and type-check pass.
- On both brands, logged out and logged in: home, pricing, login (correct and wrong password, invalid email), event or notice creation validation, dashboard, admin and manage-users, settings, check-in.
- Desktop and a 390x844 mobile viewport: the install banner and cookie banner don't cover content or toasts.
- View source or curl on both domains: canonical, og tags, titles, robots.txt and sitemap.xml use the correct domain, and the listed blog and case-study URLs behave correctly.
- Response headers include CSP and Referrer-Policy, omit `x-powered-by`, and www redirects.
- Lighthouse on home, login and pricing for both brands, mobile and desktop, compared with the baseline below.

Baseline Lighthouse scores (performance / accessibility / best practices / SEO):

| Page | Mobile | Desktop |
|---|---|---|
| Sunrise home | 79 / 86 / 100 / 92 | 93 / 86 / 100 / 92 |
| Sunrise login | 92 / 91 / 100 / 83 | 96 / 89 / 100 / 83 |
| Sunrise pricing | 87 / 87 / 100 / 83 | 95 / 87 / 100 / 83 |
| Sunset home | 84 / 86 / 100 / 92 | 95 / 86 / 100 / 92 |
| Sunset login | 93 / 91 / 100 / 92 | 96 / 89 / 100 / 92 |
| Sunset pricing | 85 / 87 / 100 / 92 | 94 / 87 / 100 / 92 |

## Not covered by testing

Payments and upgrades, registration, account deletion, Telegram, Slack and Discord sending, contact import, and real phones were not tested. Be careful around these areas, and don't change payment behaviour.

## Final report

In the pull request description, list each numbered item as fixed, partly fixed, or not fixed, with a short note. Include before and after screenshots for the visual fixes, the new Lighthouse scores, and any open questions or product decisions.
