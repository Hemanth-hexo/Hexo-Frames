# HexoFrames

Portfolio site for Hemanth Sarode — photographer & videographer, Bengaluru, India. Wildlife, automotive heritage, live music/DJ, and street work, shot on a Sony α6400.

Live at [hexoframes.vercel.app](https://hexoframes.vercel.app) (Vercel project `hexoframes`). The old Netlify site, [hexoframes.netlify.app](https://hexoframes.netlify.app), still deploys from the same repo until it's switched off.

## Stack

- **Next.js** (App Router) + TypeScript
- **Tailwind CSS v4** for styling
- Two routes: `/` (single-page portfolio: hero, work grid, about, contact) and `/gallery` (full archive, filterable by category, with a lightbox)

## Adding or editing photos

All content lives in one file: [`src/data/categories.ts`](./src/data/categories.ts). Each category (nature, automotive, wildlife, concerts, etc.) is an entry with a `title`/`subtitle` and a `photos` array. To add a photo:

1. Drop a **web-sized** copy of the image into `public/assets/` (resize the longest edge to ~1200–1600px first — see "Image sizing" below; never commit a full-resolution original here).
2. Add an entry to the right category's `photos` array with real values — `camera`, `settings` (aperture/shutter/ISO), and `location`/`description` should describe what's actually in the shot, not filler text.
3. A category with an empty `photos: []` array is automatically hidden from both the homepage grid and the gallery's filter pills — no other code changes needed to add or retire a category.

### Image sizing — why this matters

`public/` is what actually gets deployed and downloaded by every visitor. Camera originals from the α6400 are typically 15–30MB each; at that size a handful of photos would blow past the host's free-tier bandwidth fast. Before adding any photo:

```bash
sips -Z 1400 -s formatOptions 75 your-photo.jpg --out public/assets/your-photo.jpg
```

That resizes the longest edge to 1400px and compresses to ~75% JPEG quality — typically under 200KB, indistinguishable from the original at web display sizes. (`sips` is macOS-only and can't write `.webp`; if you want `.webp` specifically you'll need `cwebp` or an online converter — Next.js's `<Image>` component optimizes either format fine, so `.jpg` is a perfectly reasonable default.)

## Running locally

```bash
npm install
npm run dev
```

Opens at `http://localhost:3000`.

## Deployment

Connected to Vercel (and, for now, Netlify) via this GitHub repo — every push to `main` deploys automatically.

Booking requests and contact messages are saved to **Upstash Redis** (Vercel → Storage → Upstash for Redis, connected to this project — it adds `KV_REST_API_URL` / `KV_REST_API_TOKEN`) and show up in `/admin/requests`. Gmail is only used for a short "new request" alert, so if it fails nothing is lost. Locally, without those variables, requests are saved to `.data/requests.json` instead.

Secrets (admin password, Gmail app password, GitHub token…) live in the Vercel dashboard under Settings → Environment Variables, never in the repo. `.vercelignore` keeps `.env*`, RAW originals and old folders out of CLI deploys.

```bash
git add -A
git commit -m "..."
git push
```

That's it — Vercel picks up the push and rebuilds within a couple of minutes.

## Project structure

```
src/
  app/
    page.tsx          Homepage — hero, work grid, about, contact
    gallery/page.tsx   Full archive with category filters + lightbox
    layout.tsx          Fonts (Anton display, Space Mono for technical
                         labels, Inter for body) + page metadata
    globals.css          Color tokens, Tailwind theme
  components/
    Nav.tsx              Shared nav bar (desktop + mobile menu)
  data/
    photos.json          All photo content (categories + photos)
    services.ts          Services, rates, process steps, Instagram handle —
                          drives the homepage pricing, /book and invoices
public/
  assets/                Web-sized photos actually served to visitors
  ads.txt                 AdSense verification — must live here to be
                            served at the real domain root
```
