# Swedish Kitchen Installers

Marketing website for Swedish Kitchen Installers, serving the Kansas City metro and Lawrence area. Built with Next.js 14 and React 18.

## Current features

- Responsive home page and navigation
- Service pages for kitchens, closets, wardrobes, design, inventory, and IKEA systems
- Local pages for Kansas City, Overland Park, Olathe, Lee's Summit, Independence, and Lawrence
- Process, gallery, about, FAQ, contact, and quote pages
- Search metadata, Open Graph metadata, robots.txt, and XML sitemap
- Reusable service, area, process, FAQ, and quote components
- Interactive cabinet installation estimator using a $180-$250 per-cabinet range
- Four-category closet estimator with project size and complexity controls
- Quote form with closet, inventory, and expedited-service questions
- PDF and image drag-and-drop uploads delivered as email attachments

The quote form is intentionally disabled until a business inbox and secure form-delivery service are connected. Gallery images and contact details are launch placeholders.

## Commands

```bash
pnpm install
pnpm dev
pnpm build
pnpm start
```

- `pnpm install`: install project dependencies
- `pnpm dev`: start the local development site
- `pnpm build`: create and validate the production build
- `pnpm start`: serve the completed production build

## Production checklist

- Purchase Google Workspace for `swedishkitcheninstallers.com`
- Create `quotes@swedishkitcheninstallers.com` and an owner/admin inbox
- Connect a secure quote-form delivery service and test file uploads
- Replace placeholder contact details and gallery images
- Confirm legal business name, phone number, hours, insurance wording, and service claims
- Deploy to a Next.js-compatible host and connect the domain
- Add privacy policy, terms, analytics consent, and spam protection
- Configure Google Analytics, Search Console, Business Profile, and Workspace security

## Quote email setup

Add the following protected environment variables in Vercel for Production, Preview, and Development:

```text
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=quotes@ski-kitchens.com
SMTP_APP_PASSWORD=<Google Workspace app password>
QUOTE_TO_EMAIL=quotes@ski-kitchens.com
```

Enable 2-Step Verification for `quotes@ski-kitchens.com`, create a Google Workspace app password, and use that generated password for `SMTP_APP_PASSWORD`. Never commit the password to GitHub.

## Quote submission protection

Known campaign contacts/links, the hidden bot trap, and high-confidence marketing pitches are quietly discarded before attachments or email are processed. Marketing detection requires seller intent plus an offered marketing service, or an explicit business acquisition pitch. Ambiguous inquiries continue through normally; no third-party AI receives customer submissions.

Exact duplicate inquiries are suppressed for 24 hours using shared Upstash Redis storage. Connect a Redis store in Vercel and set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (the existing `KV_REST_API_URL` / `KV_REST_API_TOKEN` names also work). Use separate stores for preview and production. Only SHA-256 fingerprints and temporary reservation values are stored, not customer text or files. Every form field and attachment content contributes to the fingerprint; changed project details or plans are accepted.

Reservations are atomic across server instances, expire after five minutes if interrupted, and are released on delivery failure. Successful delivery extends suppression to 24 hours. Duplicate requests return generic success without another confirmation or analytics conversion. If storage is missing or unavailable, requests are allowed and a warning is logged; durable duplicate protection is not active until storage is configured. An SMTP acknowledgment lost in transit can still produce a duplicate on retry.

Validation: `node --experimental-vm-modules --test tests/quote-*.test.cjs` and `pnpm build`.
