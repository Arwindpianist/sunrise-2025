# Sunset brand polish checklist

Audit classification from the pre-implementation sweep. Guardrail: `node scripts/check-sunset-leaks.mjs`.

## Already clean on Sunset (verify only)
- Header, mobile menu (early-return Sunset menu), footer colours, GDPR banner, upgrade banner, dashboard shell and sidebar. Semantic tokens recolour via `packages/ui/src/themes/sunset.css`.
- Home, features, memorial, playground memorial demos, about page. Sunrise mentions there are intentional sister-brand or legal-entity lines.

## Sunset-rendered, fixed in this pass
- Chrome: footer contact email, layout Twitter creator, PWA manifest and service worker, floating SOS tokens, amber warning accents (SOS onboarding, PWA guide, notification permission, subscription status, playground SOS badge).
- Public: blog and case studies (no brand branching before), pricing trust badge and plan blurbs, FAQ answers, help body copy, resources catalogue, contact mailto subjects, pricing Sunrise glyph.
- Auth: Sunrise glyph on login, forgot and reset password; register consent copy and consent panel.
- Dashboard: route titles, dashboard home copy, create-flow residuals, contacts placeholders, referrals share text, dead `dark:` contrast (settings, emergency alerts, export contacts, events chips, SOS status, log badges), dead legacy create page, latent sunrise button variants.
- Transactional: password reset email, Zoho system emails, support replies, Discord and Slack fallback sends, channel test messages, Telegram bot help, dormant SOS templates, push fallback.

## Sunrise-only (intentionally unchanged)
- `home-redesign.tsx`, `features-redesign.tsx`, Sunrise template sets (birthday, wedding, and friends), Sunrise demos and sample preview HTML. The registry in `lib/template-registry.ts` fences these away from Sunset.

## Legal and factual exceptions
- "Sunrise Sunset Services" as the operating entity name in legal pages and footer.
- Sister-brand explanations on Sunset marketing pages (shared account, wallet, contacts).
