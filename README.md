# Salwan-Bagga Wedding Website

The wedding website for **Ambika Salwan & Sahil Bagga**. It's a single-page React app, served from GitHub Pages on a custom domain. Firebase handles data, and Google Apps Script webhooks copy form submissions into Google Sheets.

---

## Contents

- [Pages and routes](#pages-and-routes)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [How the RSVP flow works](#how-the-rsvp-flow-works)
- [Other backend integrations](#other-backend-integrations)
- [Editing content](#editing-content)
- [Testing](#testing)
- [Deployment](#deployment)
- [Known gotchas](#known-gotchas)

---

## Pages and routes

Routing uses `HashRouter`, so URLs look like `/#/journey`. GitHub Pages can't rewrite deep links, so hash routing avoids 404s on refresh. Routes are defined in [src/App.jsx](src/App.jsx).

| Route                | Component          | Description                                                                          |
| -------------------- | ------------------ | ------------------------------------------------------------------------------------ |
| `/`                  | `Home`             | Save-the-date card, countdown to June 3, 2027                                        |
| `/journey`           | `Journey`          | Photo timeline of the couple's story                                                 |
| `/gallery`           | `Gallery`          | Photo gallery with lightbox; guests can upload photos                                |
| `/lineup`            | `Lineup`           | Wedding party profiles                                                               |
| `/wedding-logistics` | `WeddingLogistics` | Three-day schedule, venues, hotel link, dress code, and the **RSVP modal**           |
| `/quiz`              | `Quiz`             | Trivia game about the couple, with a live leaderboard                                |
| `/roommates`         | `RoommateForm`     | Hotel roommate finder. Not in the nav; shared by link. Hides nav and music controls  |
| `/guests`            | `GuestAdmin`       | Admin screen to add or delete invited guests. Not in the nav; hides nav and music controls |

Other app-wide behaviour in `App.jsx`:

- A **splash screen** with the save-the-date image shows once per browser session (tracked with `sessionStorage`).
- A floating **`MusicPlayer`** is mounted on every page. Its play button is hidden on `/` and on the unlisted pages.
- `GalleryProvider` wraps the app, signs in to Firebase anonymously, and preloads gallery images.

---

## Tech stack

| Layer         | Technology                                                       |
| ------------- | ---------------------------------------------------------------- |
| UI            | React 19                                                         |
| Build         | Vite 7                                                           |
| Styling       | Tailwind CSS 4 (via `@tailwindcss/vite`)                         |
| Routing       | React Router v7 (`HashRouter`)                                   |
| Data          | Firebase: Firestore (data), Storage (gallery uploads), Anonymous Auth |
| Sheets sync   | Google Apps Script webhooks                                      |
| Hosting       | GitHub Pages (`gh-pages` package + GitHub Actions), custom domain via `public/CNAME` |
| Tests         | Vitest + React Testing Library (jsdom)                           |
| Lint          | ESLint 9                                                         |

---

## Getting started

**Requirements:** Node 22 (CI uses 22; 20+ should work) and npm.

```bash
npm install
npm run dev      # http://localhost:5173
```

The Firebase config lives in [src/firebase_config.js](src/firebase_config.js). It points at the production project, so **local dev reads and writes real data**. Firebase web API keys are not secrets (access is controlled by Firestore and Storage security rules). If you want an isolated environment, create your own Firebase project and swap in its config.

---

## Scripts

Run these from the repo root.

| Script               | What it does                                                  |
| -------------------- | ------------------------------------------------------------- |
| `npm run dev`        | Vite dev server with hot reload                               |
| `npm run build`      | Production build into `dist/`                                 |
| `npm run preview`    | Serve the production build locally                            |
| `npm test`           | Run the test suite once                                       |
| `npm run test:watch` | Run tests in watch mode                                       |
| `npm run deploy`     | Build, then publish `dist/` to the `gh-pages` branch (see [Deployment](#deployment)) |

---

## Project structure

```
.
├── .github/workflows/deploy.yml   # CI: deploy to GitHub Pages on push to main
├── docs/
│   ├── rsvp-data-model.md         # Firestore schema + ERD
│   ├── rsvp-data-model.puml       # PlantUML source for the ERD
│   └── rsvp-data-model.png
├── public/
│   ├── CNAME                      # Custom domain for GitHub Pages
│   └── heart.png
├── src/
│   ├── api/                       # All Firebase / webhook access. No UI here.
│   │   ├── rsvp.js                # Low-level Firestore ops for guests + rsvps, Sheets webhook
│   │   ├── party.js               # RSVP business logic (party lookup, validation, save/submit)
│   │   ├── guests.js              # Admin: list / add / delete guests
│   │   ├── gallery.js             # Gallery fetch + upload (Storage + Firestore)
│   │   ├── quiz.js                # Quiz score submission + live leaderboard
│   │   └── test/rsvp.test.js
│   ├── hooks/
│   │   └── useRsvpFlow.js         # State machine for the RSVP modal
│   ├── components/
│   │   ├── Home, Journey, Gallery, Lineup, Quiz, WeddingLogistics, RoommateForm, GuestAdmin  # one per route
│   │   ├── RsvpModal.jsx          # The RSVP dialog and its steps
│   │   ├── EventCard.jsx          # Schedule card
│   │   ├── NavBar.jsx, MusicPlayer.jsx, ChevronIcon.jsx
│   │   └── test/                  # Component tests + rsvpTestHelpers.js
│   ├── contexts/                  # GalleryContext + GalleryProvider
│   ├── assets/                    # Images (webp/png) and music (mp3)
│   ├── weddingConstants.js        # Event list, schedule, hotel URL, name→role map
│   ├── types.js                   # JSDoc typedefs for Firestore documents
│   ├── firebase_config.js         # Firebase init (exports db, auth, storage)
│   ├── setup.js                   # Vitest setup (jest-dom)
│   ├── App.jsx / main.jsx / *.css
├── index.html
├── vite.config.js                 # Vite + Vitest config
├── tailwind.config.js
└── eslint.config.js
```

**Layering rule of thumb:** components render, [src/hooks/useRsvpFlow.js](src/hooks/useRsvpFlow.js) holds RSVP UI state, [src/api/party.js](src/api/party.js) holds RSVP rules, and [src/api/rsvp.js](src/api/rsvp.js) is the only RSVP code that talks to Firestore.

---

## How the RSVP flow works

The RSVP is a modal opened from `WeddingLogistics`. Each guest RSVPs for their whole party. The state machine in `useRsvpFlow` moves through these steps (the `STEP` enum in `party.js`):

```
NAME → ON_FILE → ATTENDING → EVENTS → DONE
                     └──────→ DECLINED
```

1. **NAME** – the guest enters their first and last name. `findParty` looks them up in the `guests` collection (disambiguating duplicate names by phone number).
2. **ON_FILE** – if they already RSVP'd or have a draft, their saved answers are loaded so they can review or edit.
3. **ATTENDING** – "Are you coming?" Declining everyone goes to **DECLINED** and saves all events as `false`.
4. **EVENTS** – per-person, per-event yes/no, plus dietary restrictions. Names of party members can be corrected here.
5. **DONE** – final submit.

Other behaviours:

- **Drafts:** closing the modal midway (after confirming) saves progress with `isDraft: true`. Reopening resumes it. A final submit sets `isDraft: false` and requires every event to be answered.
- **Unlisted guests:** someone not on the list can still RSVP; a guest doc is created for them, with up to `MAX_UNLISTED_PARTY` (2) people.
- **Sheets notification:** on final submit, `notifyGoogleSheets` fires a fire-and-forget POST to an Apps Script webhook that appends to a Google Sheet. Failures don't block the RSVP.

### Firestore data

Two collections, both keyed by `guestId` (the document ID):

- **`guests`**: the invite list. One doc per person, including party members. Fields: `firstName`, `lastName` (lowercase), `guestId`, `guestCount`, `partyMemberIds`, optional `phoneNumber`, optional `parentGuestId`.
- **`rsvps`**: one doc per person (not per party). Fields: `guestId`, `name`, `submittedBy`, `phoneNumber`, `dietaryRestrictions`, `events`, `isDraft`, `submittedAt`.

`guestId` is `{firstName}{lastName}-{8digits}`, a deterministic SHA-256 hash, so the same name always produces the same ID. See [docs/rsvp-data-model.md](docs/rsvp-data-model.md) for the ERD and the full field-by-field description. Typedefs are in [src/types.js](src/types.js).

### Events

Defined once in [src/weddingConstants.js](src/weddingConstants.js).

| Key               | Event                | Date        | Time     | Venue             |
| ----------------- | -------------------- | ----------- | -------- | ----------------- |
| `haldi`           | Ganesh Pooja & Haldi | Thu, June 3 | 10:00 am | Retune Terrace    |
| `sangeet`         | Sangeet              | Thu, June 3 | 5:30 pm  | Serenade Terrace  |
| `baraat`          | Baraat               | Fri, June 4 | 3:00 pm  | —                 |
| `weddingCeremony` | Wedding Ceremony     | Fri, June 4 | 4:00 pm  | Coda Gardens      |
| `cocktailDinner`  | Cocktail & Dinner    | Fri, June 4 | 7:00 pm  | Moonlight Terrace |
| `cocktailHour`    | Cocktail Hour        | Sat, June 5 | 6:00 pm  | Harmony Ballroom  |
| `dinner`          | Dinner               | Sat, June 5 | 7:30 pm  | Harmony Ballroom  |

---

## Other backend integrations

| Feature       | Where                                    | Backing service                                                                 |
| ------------- | ---------------------------------------- | ------------------------------------------------------------------------------- |
| Gallery       | `api/gallery.js`, `contexts/`            | Images upload to Firebase Storage; URLs are recorded in the `galleryPhotoURLs` Firestore collection and listed in upload order |
| Quiz          | `api/quiz.js`                            | `quizleaderboard` collection, with a realtime `onSnapshot` subscription (top 100). One entry per name; a repeat submission overwrites the earlier score |
| Roommates     | `components/RoommateForm.jsx`            | Posts to a separate Apps Script webhook; the form links to the shared Google Sheet |
| Guest admin   | `api/guests.js`, `components/GuestAdmin.jsx` | Writes directly to `guests`. The `/guests` route is hidden but **not password-protected** in the client |

---

## Editing content

| I want to change…                      | Edit                                                                 |
| -------------------------------------- | -------------------------------------------------------------------- |
| Event names, times, venues             | `EVENTS`, `EVENT_DAYS_RSVP`, `EVENT_DAYS` in `src/weddingConstants.js` (keep the `key`s in sync with Firestore data) |
| Hotel booking link                     | `HOTEL_URL` in `src/weddingConstants.js`                             |
| Lineup titles (Best Man, etc.)         | `NAME_ROLES` in `src/weddingConstants.js` (keys are lowercase full names) |
| Countdown target date                  | `new Date(...)` in `src/components/Home.jsx`                         |
| Photos                                 | `src/assets/` (Lineup loads everything in `src/assets/bach-trip/` automatically) |
| Music                                  | mp3s in `src/assets/`, wired up in `MusicPlayer.jsx` and `Quiz.jsx`  |
| Custom domain                          | `public/CNAME`                                                       |

Adding a new event means updating all three lists in `weddingConstants.js`, `types.js` (`EventKey`), `docs/rsvp-data-model.*`, and the Google Sheet columns.

---

## Testing

```bash
npm test
```

- `src/api/test/rsvp.test.js`: Firestore and webhook logic, with Firebase mocked.
- `src/components/test/`: RSVP modal behaviour: guest lookup, form validation, modal open/close, and the end-to-end flow. Shared fixtures are in `rsvpTestHelpers.js`.

Tests run in jsdom (see `vite.config.js`) and never hit the real Firebase project.

---

## Deployment

Pushing to **`main`** triggers [.github/workflows/deploy.yml](.github/workflows/deploy.yml). It installs dependencies with `npm ci` and runs `npm run deploy`, which builds and pushes `dist/` to the `gh-pages` branch. GitHub Pages serves that branch at the custom domain in `public/CNAME`.

The workflow does not run tests or lint, so run `npm test` before merging. You can also deploy manually with `npm run deploy` if you have push access.

---

## Known gotchas

- **Local dev uses production Firebase.** Be careful when testing RSVPs or the guest admin.
- **Webhook URLs are hard-coded** in `src/api/rsvp.js` and `src/components/RoommateForm.jsx`. If the Apps Script deployment changes, update them there.
- **`src/firebase_config.js` has commented-out maintenance scripts** (duplicate-name and missing-guest checkers) that can be copied out for one-off data checks.
- **Names are stored lowercase** and matched lowercase. Normalize before comparing.
