# FitTrack 🌿

A local-first personal fitness and diet tracking PWA built with React + Vite + Dexie.js. All data stays on your device — no server, no subscription, 100% free.

## Features

- **Diet Tracking** — 120+ food items (Indian, Fast Food, Kerala, Chinese, Beverages, Protein, Snacks), calorie & macro tracking, hydration logging
- **Gym Tracking** — 40+ exercises (Strength, Cardio, Bodyweight, Yoga), volume tracking, weekly charts
- **AI Coach** — Gemini-powered chat + offline rule-based insights from your actual data
- **Analytics** — Weight trends, BMI calculator, macro breakdowns
- **Profile** — Biometrics, goals, weight history charts
- **Data Sovereignty** — Export CSV/JSON, import backups, clear data. Your data never leaves your device.
- **Dark/Light Theme** — Beautiful premium UI with smooth transitions
- **Camera** — Take photos of meals directly from the app
- **PWA + Android** — Installable on any device via browser or Capacitor APK

## Tech Stack

| Technology | Purpose |
|-----------|---------|
| React 18 | UI framework |
| Vite 5 | Build tool |
| Dexie.js | IndexedDB wrapper (local storage) |
| Recharts | Charts & analytics |
| React Router | Navigation |
| Capacitor | Android APK build |
| Gemini API | AI Coach (free tier) |

## Quick Start

```bash
# Install dependencies
npm install

# Start dev server
npm run dev
# → Opens at http://localhost:5173

# Production build
npm run build
```

## AI Coach Setup (Free)

1. Go to [aistudio.google.com](https://aistudio.google.com)
2. Sign in with any Google account (free or paid — both work)
3. Click "Get API Key" → Create key (no credit card needed)
4. In FitTrack → Settings → AI Coach → Paste key
5. The coach now uses Gemini + your real fitness data for personalized advice

**Without API key**: The coach still works using offline rule-based insights from your logged data.

## Android APK Build

### Prerequisites
1. Install [Android Studio](https://developer.android.com/studio)
2. During install, accept all SDK licenses
3. Set `ANDROID_HOME` environment variable (usually `C:\Users\<you>\AppData\Local\Android\Sdk`)

### Build Steps
```bash
npm run build
npx cap sync android
npx cap open android
```
In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**

APK location: `android/app/build/outputs/apk/debug/app-debug.apk`

## Free Hosting Options

| Platform | How |
|---------|-----|
| GitHub Pages | Push to GitHub → Settings → Pages → Deploy |
| Netlify | Drag-drop `dist/` folder at netlify.com/drop |
| Vercel | Connect GitHub repo at vercel.com |

All are completely free.

## Project Structure

```
src/
├── App.jsx              # Routes & providers
├── index.css            # Design system & styles
├── components/
│   └── BottomNav.jsx    # Tab navigation
├── context/
│   ├── AppContext.jsx   # Global state
│   └── ThemeContext.jsx # Dark/Light theme
├── db/
│   ├── db.js            # Dexie schema (v5)
│   └── seeds.js         # 120+ foods, 40+ exercises
└── screens/
    ├── DietScreen.jsx   # Food logging & macros
    ├── GymScreen.jsx    # Exercise logging & charts
    ├── CoachScreen.jsx  # AI Coach (Gemini + offline)
    ├── AnalyticsScreen.jsx
    ├── ProfileScreen.jsx
    ├── SettingsScreen.jsx
    └── RecipeDetailScreen.jsx
```

## License

Personal project. All rights reserved.
