# SEO Metadata and Indexing Implementation Plan

## Summary

Audit Travelplanio's current SEO, metadata, social sharing, structured data, landing copy, indexing strategy, and public route setup, then implement a conservative MVP SEO baseline. The first version should concentrate search value on the English landing page, keep authenticated and private routes out of search, use accurate product claims only, and avoid making public itinerary/share pages indexable until there is a deliberate public content strategy.

## 1. Current Findings

- Root metadata in `app/layout.tsx` defines `metadataBase`, `applicationName`, `creator`, and favicon links, but does not define default title, title template, description, Open Graph, Twitter/X metadata, or default robots behavior.
- `metadataBase` uses `NEXT_PUBLIC_APP_URL` with a localhost fallback. This is convenient locally, but production canonicals and social URLs will be wrong if the production environment variable is missing.
- Landing metadata in `app/page.tsx` includes title, description, canonical `/`, and partial Open Graph metadata. It does not include `og:url`, `og:image`, Twitter/X cards, or route-level robots.
- Landing title and description currently come from `lib/i18n/dictionaries.ts`: `Travelplanio | AI itinerary planner for focused trips` and a solid but slightly low-volume description. They are aligned with the product, but should target "AI travel itinerary planner" more directly.
- `/demo/rome` has title, description, and canonical metadata in `app/demo/rome/page.tsx`, but no Open Graph, Twitter/X metadata, image, or explicit index/noindex decision.
- `/new`, `/login`, `/signup`, `/app`, `/app/new`, `/app/settings`, `/app/itineraries/[id]`, and `/itineraries/[id]` do not define explicit page metadata or robots directives.
- Public shared itinerary pages at `/itineraries/[id]` are currently discoverable if linked because `robots.txt` does not disallow them and the route has no `noindex` metadata.
- Authenticated owner/collaborator itinerary pages at `/app/itineraries/[id]` are disallowed by `robots.txt` through `/app/`, but should still use route-level `noindex, nofollow` as a defense-in-depth signal and to avoid private metadata.
- `app/robots.ts` allows `/` and disallows `/api/` and `/app/`. It does not disallow auth routes, `/new`, or public shared itinerary routes.
- `app/sitemap.ts` includes only `/`, which is safe but misses `/demo/rome` if the demo is intended to be indexable.
- No JSON-LD structured data exists. There is no `WebSite`, `WebApplication`, `Organization`, `FAQPage`, or `BreadcrumbList` markup.
- No default 1200x630 Open Graph image exists in `public/`; current assets are favicon, fallback travel SVG, and demo Rome WebP photos.
- Landing page has one clear H1: `Plan your perfect trip with AI precision`. This is strong and matches the suggested direction.
- Landing copy explains the product in the first viewport with AI, structured day plans, meals, routes, editing, and sharing. The copy can be sharpened around "AI travel itinerary planner", "editable itinerary", and "map-based routes".
- Landing feature copy includes claims that are not fully matched to MVP behavior, such as export/offline maps, tourists missing hidden gems, and AI calculating optimal timing. These should be softened or aligned with current capabilities.
- Landing currently includes unsupported social proof: `+50k`, `4.9/5 from 2,000+ reviews`, `Join 50,000+ travelers`, and review/rating language in unused dictionary copy. These should be removed unless real evidence exists.
- Pricing copy is visible and matches the planned Free/Trip Pass/Pro model, but schema markup should avoid prices/offers until billing and checkout are real.
- Important landing content is present as normal JSX text. Several sections are client components for interactivity, but the text should still be server-rendered by Next.js; verify this in page source after implementation.
- Fonts use `next/font/google`, which is good for performance.
- Image handling is mixed: itinerary and trip images use `next/image`, but landing avatars use remote `<img>` elements with implied real-traveler alt text. Public demo/activity images often use empty alt text where descriptive alt could help.

## 2. SEO Risks

- Missing route-level `noindex` on `/login`, `/signup`, `/new`, `/app/*`, and `/itineraries/[id]` can let thin, private, or share-link pages appear in search if crawlers discover them.
- Public share pages can expose trip titles/destinations in snippets if indexed before the product has a public discovery policy.
- Missing default `og:image` and Twitter card metadata will produce weak or inconsistent link previews.
- Production deployments can emit localhost canonical URLs if `NEXT_PUBLIC_APP_URL` is not configured.
- Unsupported review, rating, and user-count claims create trust and compliance risk and should not be marked up or displayed without proof.
- No JSON-LD means the landing page misses basic structured context for the product, but adding inaccurate schema would be worse than adding none.
- Current sitemap is safe but too sparse if `/demo/rome` becomes the public example page for SEO.
- Several landing claims imply features not currently supported in MVP, especially export/offline behavior and broad preference personalization.

## 3. Recommended Indexing Strategy

- Index `/` as the primary SEO page for MVP.
- Index `/demo/rome` only if it remains polished, public, stable, and has a clear CTA back to `/new`. It is a good example route because it shows the actual itinerary workspace with real demo data and images.
- Do not index `/new` for MVP. It is a conversion form with thin standalone content and should receive traffic from the landing page.
- Do not index `/login` or `/signup`.
- Do not index `/app`, `/app/new`, `/app/settings`, `/app/itineraries/[id]`, or any future authenticated dashboard/profile/settings routes.
- Do not index `/itineraries/[id]` public share pages for MVP. Treat them as owner-controlled read-only share links, not public discovery content.
- Keep `/api/*` out of crawler paths via `robots.txt`. Route handlers do not need page metadata.
- If public itinerary SEO is added later, only index explicitly public, polished, non-private trips with clean canonical URLs, safe titles/descriptions, strong moderation/privacy rules, and a sitemap strategy.

## 4. Recommended Metadata Strategy

- Add root default metadata in `app/layout.tsx`:
  - `title.default`: `Travelplanio | AI Trip Planner for Editable Itineraries`
  - `title.template`: `%s | Travelplanio`
  - default description: `Generate editable, map-based travel itineraries with AI. Plan days, activities, walking routes, and trip details in minutes with Travelplanio.`
  - default `openGraph` with site name, locale, type, URL, title, description, and image.
  - default `twitter` with `card: "summary_large_image"`, title, description, and image.
  - complete icons once PNG/apple assets exist.
- Keep landing metadata explicit in `app/page.tsx` so the primary SEO page can have the best title/description and canonical.
- Use route metadata on private/auth/thin pages with clear browser titles but `robots: { index: false, follow: false }`.
- Avoid generating private trip metadata for `/app/itineraries/[id]`; use a generic title such as `Trip Workspace`.
- For `/itineraries/[id]`, use a generic noindex metadata baseline for MVP. If dynamic metadata is still desired, only use trip title/destination after verifying `is_public`, and keep `robots.noindex`.
- Use canonical URLs consistently:
  - `/` canonical `/`
  - `/demo/rome` canonical `/demo/rome`
  - `/new`, `/login`, `/signup` canonical to themselves if retained as pages, but noindex
  - `/itineraries/[id]` canonical to itself only if public; noindex for MVP
- Ensure `NEXT_PUBLIC_APP_URL` is required or validated for production so `metadataBase`, robots sitemap URL, and sitemap URLs are never localhost in production.

## 5. Recommended Landing Copy Changes

- SEO title: `Travelplanio | AI Trip Planner for Editable Itineraries`
- Alternative title: `AI Travel Itinerary Planner | Travelplanio`
- Meta description: `Generate editable, map-based travel itineraries with AI. Plan days, activities, walking routes, and trip details in minutes with Travelplanio.`
- H1: Keep `Plan your perfect trip with AI precision`, or consider `Plan your trip with an AI travel itinerary planner` if stronger exact-match search alignment is desired.
- Hero subheading: `Create structured day plans with activities, meals, walking times, and map-based routes you can edit before sharing.`
- Primary CTA: `Start planning free`
- Secondary CTA: `View example trip`
- Features heading: `AI itinerary planning with editable days and mapped routes`
- Features subheading: `Generate a route-ready trip, adjust the stops, and keep the itinerary, places, photos, and map together.`
- Pricing heading: `Simple pricing for AI trip planning`
- Pricing subheading: `Start free, unlock one trip, or plan more with Pro when premium billing is available.`
- Demo CTA: `Explore the Rome example itinerary`
- Final CTA: `Create your first AI itinerary`
- Remove or replace unsupported social proof:
  - Remove `+50k`
  - Remove `4.9/5 from 2,000+ reviews`
  - Remove `Join 50,000+ travelers`
  - Do not display testimonials unless they are real and approved
- Align feature cards to actual MVP behavior:
  - `AI-Generated Itineraries`: mention one destination, dates, day-by-day structure.
  - `Structured Day Plans`: mention morning activities, lunch, afternoon activities, dinner.
  - `Map-Based Routes`: mention numbered stops, map context, walking/transfer estimates when available.
  - `Editable Trips`: mention title/day/activity edits and reorder where implemented.
  - `Real Places and Photos`: mention Google Places-backed stops/photos when available.
  - `Share or Collaborate`: mention read-only public sharing and private editor collaborators.
- Avoid unsupported words like "perfect", "optimal", "hidden gems", "export for offline use", or "local favorites tourists miss" unless the feature and evidence exist.

### Search Intent and Keyword Targets

- Primary targets:
  - AI travel planner
  - AI itinerary planner
  - AI trip planner
  - travel itinerary planner
  - trip itinerary generator
- Secondary targets:
  - generate travel itinerary
  - AI vacation planner
  - editable travel itinerary
  - map-based trip planner
  - day-by-day itinerary planner
  - AI route planner for trips
  - collaborative trip planner
  - travel planning app
- Copy guidance: use these terms naturally in title, meta description, H1/subheading, first feature section, and FAQ. Do not repeat the same phrase unnaturally.

### FAQ Recommendation

- Add a small landing FAQ section in Phase 2 if approved. It would help long-tail search and answer conversion objections.
- Recommended visible FAQ topics:
  - What is Travelplanio?
  - How does the AI trip planner work?
  - Can I edit the itinerary after it is generated?
  - Can I collaborate with others?
  - Does Travelplanio use real places on the map?
  - Is there a free plan?
  - What is a Trip Pass?
- Add `FAQPage` JSON-LD only after the FAQ is visible on the page and the answers match product behavior.

## 6. Recommended Structured Data

- Add landing-only JSON-LD for:
  - `WebSite`: name, URL, description, publisher.
  - `WebApplication` or `SoftwareApplication`: name, URL, application category, operating system `Web`, description. Do not add reviews, ratings, or user counts.
  - `Organization`: name, URL, logo if a suitable absolute logo/icon is available.
- Add `FAQPage` only if the FAQ section is added and visible.
- Add `BreadcrumbList` only on routes that visibly show breadcrumbs. It is not necessary for the current landing page.
- Do not add `AggregateRating`, `Review`, fake awards, or fake user counts.
- Pricing offers can be marked up only because current Free, Trip Pass, and Pro pricing is real and visible on the landing page.

## 7. Recommended OG/Social Sharing Setup

- Create a default static Open Graph image at 1200x630, likely `public/og/travelplanio-og.png`.
- The default OG image should show the Travelplanio brand, AI itinerary planner positioning, and a map-based itinerary visual. It should not include fake ratings, fake review counts, or unsupported claims.
- Landing metadata should include:
  - `og:title`: `Travelplanio | AI Trip Planner for Editable Itineraries`
  - `og:description`: same or slightly shorter than meta description
  - `og:image`: `/og/travelplanio-og.png`
  - `og:url`: `/`
  - `og:type`: `website`
  - `twitter:card`: `summary_large_image`
  - `twitter:title`: landing title
  - `twitter:description`: landing description
  - `twitter:image`: default OG image
- For `/demo/rome`, add either the default OG image or a separate static 1200x630 image such as `public/og/rome-demo-og.png`.
- For public share pages, use the default OG image while they are noindex, or omit share-specific OG metadata to avoid exposing trip content unexpectedly.
- Dynamic OG images are not necessary for MVP. Revisit in Phase 3 if public itinerary discovery becomes a real feature.
- If dynamic public itinerary OG images are added later, require safe fallbacks for missing trip photos and never use private trip photos or metadata.

## 8. Recommended Sitemap and Robots Setup

- `app/sitemap.ts` should include only public, indexable pages:
  - `/`
  - `/demo/rome` if approved as indexable
- Exclude:
  - `/new`
  - `/login`
  - `/signup`
  - `/app`
  - `/app/*`
- `/itineraries/[id]` for MVP
  - `/api/*`
  - any checkout success/cancel pages if added later
- Use reasonable sitemap fields:
  - `/`: `changeFrequency: "weekly"`, `priority: 1`
  - `/demo/rome`: `changeFrequency: "monthly"`, `priority: 0.6`
- `app/robots.ts` should continue disallowing `/api/` and `/app/`.
- Do not block `/new` or `/itineraries/` in `robots.txt`; keep them excluded from the sitemap and rely on route-level `noindex,nofollow` so crawlers can see the directive if those URLs are discovered.
- Keep canonical behavior aligned with `metadataBase` and sitemap URLs.

## 9. Recommended Route-by-Route Metadata Table

| Route | Should index? | Title | Description | Canonical | OG image | Robots directive | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | Yes | `Travelplanio | AI Trip Planner for Editable Itineraries` | `Generate editable, map-based travel itineraries with AI. Plan days, activities, walking routes, and trip details in minutes with Travelplanio.` | `/` | `/og/travelplanio-og.png` | `index, follow` | Main SEO page. Add WebSite/WebApplication/Organization JSON-LD. |
| `/new` | No for MVP | `Create an AI Itinerary` | `Choose a destination and dates to start a Travelplanio itinerary.` | `/new` | default OG optional | `noindex, nofollow` | Thin conversion form; keep linked from landing but out of sitemap. |
| `/demo/rome` | Yes if polished | `Example Rome Itinerary` | `Explore a sample AI-generated Rome itinerary with day plans, real places, photos, walking times, and a map-based route.` | `/demo/rome` | default or `/og/rome-demo-og.png` | `index, follow` if approved | Good public example. CTA should point back to `/new`. |
| `/login` | No | `Sign In` | `Sign in to your Travelplanio account.` | `/login` | none/default | `noindex, nofollow` | Auth route; no search value. |
| `/signup` | No | `Create Account` | `Create a Travelplanio account to save and edit AI-generated itineraries.` | `/signup` | none/default | `noindex, nofollow` | Auth route; no search value. |
| `/app` | No | `Dashboard` | `Your saved Travelplanio itineraries.` | none or `/app` | none | `noindex, nofollow` | Authenticated private dashboard. Do not expose private content in metadata. |
| `/app/new` | No | `New Itinerary` | `Create a new Travelplanio itinerary.` | none or `/app/new` | none | `noindex, nofollow` | Authenticated creation route. |
| `/app/settings` | No | `Account Settings` | `Manage your Travelplanio profile.` | none or `/app/settings` | none | `noindex, nofollow` | Private account route. |
| `/app/itineraries/[id]` | No | `Trip Workspace` | `Edit your Travelplanio itinerary.` | none | none | `noindex, nofollow` | Private owner/collaborator workspace. Do not use trip title/photos in metadata. |
| `/itineraries/[id]` | No for MVP | `Shared Itinerary` | `View a shared Travelplanio itinerary.` | none or self only when compatibility route renders | default OG | `noindex, nofollow` | Compatibility route only. Do not include in sitemap or block in robots; rely on route-level noindex. |
| `/api/*` | No | n/a | n/a | n/a | n/a | blocked by robots/no HTML | Keep disallowed in `robots.txt`; no sitemap entries. |
| future checkout success/cancel | No | `Checkout Status` | generic status copy | self | none | `noindex, nofollow` | Add if Stripe pages are introduced. |

## 10. Implementation Sequence

## Phase 1: MVP SEO Safety Baseline

- [ ] Add or validate production-safe `metadataBase` using `NEXT_PUBLIC_APP_URL`, with a deployment checklist item that prevents localhost canonicals in production.
- [ ] Add root default metadata in `app/layout.tsx`: default title, title template, default description, icons, Open Graph, Twitter/X card, and default image.
- [ ] Update landing metadata in `app/page.tsx` with the recommended SEO title, description, canonical, `og:url`, `og:image`, and Twitter/X fields.
- [ ] Add route-level `robots: { index: false, follow: false }` metadata to `/new`, `/login`, `/signup`, `/app` layout or individual app routes, `/app/itineraries/[id]`, and `/itineraries/[id]`.
- [ ] Update `app/robots.ts` to disallow `/api/` and `/app/` while allowing `/new` and `/itineraries/` to be crawled if discovered so route-level noindex can be read.
- [ ] Update `app/sitemap.ts` to include only `/` and, if approved, `/demo/rome`.
- [ ] Add a default static 1200x630 OG image asset under `public/og/`.
- [ ] Add basic landing JSON-LD for `WebSite`, `WebApplication`, and `Organization`, without reviews, ratings, fake counts, or pricing offers.

## Phase 2: Landing Content and Public Demo Refinement

- [ ] Revise landing hero, feature, pricing, demo, and CTA copy to naturally target AI travel planner and AI itinerary planner search intent.
- [ ] Remove or replace unsupported review, rating, and user-count claims across current landing components and dictionary copy.
- [ ] Align feature and workflow copy with actual MVP behavior, avoiding unsupported export/offline/local-hidden-gem claims.
- [ ] Add a concise visible FAQ section if approved, focused on what Travelplanio is, how AI generation works, editing, collaboration, real places/maps, Free, and Trip Pass.
- [ ] Add `FAQPage` JSON-LD only after the FAQ is visible and accurate.
- [ ] Improve `/demo/rome` metadata with the recommended title, description, canonical, OG, Twitter/X metadata, and index decision.
- [ ] Ensure `/demo/rome` has a clear CTA back to `/new` and uses safe image alt text for key demo photos.
- [ ] Keep public itinerary compatibility routes noindex, with generic or carefully public-safe metadata.

## Phase 3: Later Public SEO Expansion

- [ ] Consider dynamic OG images only if public sharing or public itinerary discovery becomes a strategic acquisition channel.
- [ ] Define strict eligibility rules before indexing public itineraries: explicit owner opt-in, safe public content, no private notes, clean title/destination metadata, canonical URL, moderation/privacy review, and sitemap inclusion.
- [ ] Add richer public itinerary metadata only for eligible public trips, with default image fallbacks when trip photos are missing or unsafe.
- [ ] Add dedicated public pages such as `/pricing` or public examples only when they have enough unique crawlable content and match the product strategy.

## 11. Files Likely to Change

- `app/layout.tsx`
- `app/page.tsx`
- `app/robots.ts`
- `app/sitemap.ts`
- `app/new/page.tsx`
- `app/login/page.tsx`
- `app/signup/page.tsx`
- `app/app/layout.tsx`
- `app/app/page.tsx`
- `app/app/new/page.tsx`
- `app/app/settings/page.tsx`
- `app/app/itineraries/[id]/page.tsx`
- `app/itineraries/[id]/page.tsx`
- `app/demo/rome/page.tsx`
- `components/landing/hero.tsx`
- `components/landing/features.tsx`
- `components/landing/how-it-works.tsx`
- `components/landing/itinerary-preview.tsx`
- `components/landing/pricing.tsx`
- `components/landing/cta.tsx`
- `components/landing/faq.tsx` if added
- `lib/i18n/dictionaries.ts` if landing copy remains centralized there
- `public/og/travelplanio-og.png`
- `public/og/rome-demo-og.png` if separate demo image is approved
- `specs/travelplanio-product-scope.md`, `specs/application-architecture.md`, and `specs/index.md` only if SEO/indexing behavior decisions change product requirements beyond current specs

## 12. Verification Checklist

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Open the landing page and inspect page source for title, meta description, canonical, Open Graph tags, Twitter/X tags, and JSON-LD.
- [ ] Verify `/robots.txt` disallows `/api/` and `/app/`, while route-level metadata handles noindex for `/new`, auth pages, and `/itineraries/[id]`.
- [ ] Verify `/sitemap.xml` contains only indexable public URLs, with `/demo/rome` included only if it is intentionally indexable.
- [ ] Verify `/login`, `/signup`, `/new`, `/app`, `/app/new`, `/app/settings`, `/app/itineraries/[id]`, and `/itineraries/[id]` emit `noindex` metadata.
- [ ] Verify private/app pages do not include trip titles, destinations, emails, or private content in metadata.
- [ ] Verify the landing page has one clear H1.
- [ ] Verify social image paths resolve with 200 responses and are 1200x630.
- [ ] Test landing and demo Open Graph output with a validator after deployment.
- [ ] Run Lighthouse manually for mobile and desktop basics: performance, accessibility, best practices, SEO.
- [ ] Check image alt text for landing, demo route, and public itinerary surfaces.
- [ ] Confirm important landing copy is visible in rendered HTML/source and not only after client-side interaction.
- [ ] Confirm canonical URLs use the production domain, not localhost.

## 13. Open Questions

- What production domain should be the canonical `NEXT_PUBLIC_APP_URL` for metadata, robots, and sitemap?
- Should `/demo/rome` be indexable immediately, or should only `/` be indexed until launch copy and visuals are final?
- Is the current pricing visible on the landing page final enough to keep as public copy, or should it be softened until Stripe checkout is live?
- Are there real testimonials, review scores, user counts, or usage metrics available? If not, all current social proof claims should be removed.
- Should `/new` remain noindex as a thin conversion form, or become an indexable acquisition page later with additional explanatory copy?
- If public itinerary sharing/discovery returns later, should owners have a separate "allow search engines" control?
- Should a separate static demo OG image be created now, or should `/demo/rome` use the default Travelplanio OG image for MVP?
- Should landing copy stay hard-coded in components or move back into `lib/i18n/dictionaries.ts` even though the MVP is English-only?
