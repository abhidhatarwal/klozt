# Klozt

Minimalist, animated digital wardrobe & AI stylist built with **Next.js (App Router)**, **Tailwind CSS v4**, and **Framer Motion**.

## Features

- **Today (`/`)**: Live weather badge (Open-Meteo), animated **Fit of the Day** collage with shuffle/save/log actions, wardrobe KPIs, rotation shelf, and quick laundry care strip.
- **Closet (`/wardrobe`)**: Searchable editorial grid with animated category tabs, status/season/occasion filters, density toggle, and bulk-select laundry actions.
- **Scan New Piece (`/wardrobe/add`)**: Camera/gallery/drag-and-drop upload, client-side image compression + dominant color extraction, animated AI laser scan, and auto-filled editable metadata.
- **Item Dossier (`/wardrobe/[id]`)**: Availability status (`Clean` / `In Laundry` / `Dry Clean`), `+ Log Wear`, live cost-per-wear, inline edits, and deep link into the AI Stylist.
- **AI Stylist (`/stylist`)**: Occasion, aesthetic vibe, weather slider, locked must-include garment, prompt input, and 3 outfit cards with piece swapping.
- **Saved Looks & Mix-Match Builder (`/outfits`)**: Saved outfits gallery and interactive slot-based canvas composer.
- **Closet Insights (`/insights`)**: Color DNA palette bar, smart capsule gap tips, cost-per-wear ranking, category balance, unworn alerts, and 14-day wear streak calendar.
- **Settings (`/settings`)**: Profile, city weather, currency/unit preferences, AI/storage status, JSON export, and starter reset.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Optional Environment Variables

Copy `.env.example` to `.env.local` to upgrade from the built-in smart local engine:

- `GEMINI_API_KEY` or `OPENAI_API_KEY` — enables live Vision AI auto-tagging and outfit styling.
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` — ready for cloud sync with `supabase/schema.sql`.
