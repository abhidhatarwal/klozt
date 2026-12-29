# Klozt

Minimalist, animated digital wardrobe & AI stylist built with **Next.js (App Router)**, **Tailwind CSS v4**, and **Framer Motion**.

## What's Inside (v2)

- **Today (`/`)**: Live Open-Meteo weather, animated **Fit of the Day** collage with shuffle/save/log, **9:16 Share Story Card**, quick shortcuts, KPIs, and laundry banner.
- **Closet (`/wardrobe`)**: Search, category tabs, **Collections/Capsules**, **Laundry** & **Archive** views, density toggle, and bulk status actions.
- **Add / Scan (`/wardrobe/add`)**:
  - **Single Scan**: camera/gallery/drag-and-drop, animated AI laser scan, **client-side background cutout**, and **duplicate detector**.
  - **Batch Upload**: drop up to **20 photos** at once with live scan queue.
  - **Store Link Import**: paste a product URL to extract OpenGraph image, brand & price.
- **Item Dossier (`/wardrobe/[id]`)**: Smart laundry wear counter, care notes, collections, **Borrow/Lend tracker**, **Archive/Resell tracker** (net spend!), and **Style With This**.
- **AI Stylist (`/stylist`)**: **Grid & Tinder-style Swipe Deck**, occasion/vibe/weather controls, quick refinement chips, **thumbs up/down taste learning**, piece swapping, and **9:16 Share Card**.
- **Looks & Moodboard (`/outfits`)**: Saved gallery + **Freeform drag-and-resize Moodboard Canvas** with backdrop swatches (`Paper`, `Stone`, `Obsidian`, `Volt`).
- **Plan & Trips (`/plan`)**: Future **10-day Outfit Calendar**, **OOTD Mirror Selfie diary**, and weather-aware **Trip Capsule Packing Lists**.
- **Shop Check (`/check`)**: *"Should I Buy This?"* closet compatibility score, duplicate alerts, pairing previews, and **Wishlist**.
- **Insights (`/insights`)**: Interactive **Klozt Wrapped** story recap, net spend & resale recovered, **Color DNA**, capsule gap tips, cost-per-wear ranking, spend chart, and 14-day streak calendar.
- **Settings (`/settings`)**: **Light / Dark theme**, personal color season & silhouette profile, auto-laundry rules, custom collections, JSON export, and starter reset.

## Architecture Highlights

- **IndexedDB storage (`src/lib/db.ts`)**: Removes the 5MB `localStorage` limit for real garment photos & OOTD selfies (auto-migrates legacy `localStorage` data).
- **Rate-limited API routes (`src/lib/rate-limit.ts`)**: Protects `/api/ai/tag-item`, `/api/ai/stylist`, and `/api/import-url` (with SSRF hostname guards).
- **PWA offline shell (`public/sw.js` + `manifest.ts`)**.

## Getting Started

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` to enable live **Gemini/OpenAI Vision** or **Supabase** cloud sync (`supabase/schema.sql`).
