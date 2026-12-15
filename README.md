# SkillSwap — Peer Skill Exchange & Time-Credit Platform

SkillSwap is a peer-to-peer student skill exchange web application built with React and Vite where students teach what they know, learn what they need, and pay each other using honest time credits.

- **Live Link**: https://skillswap-six-coral.vercel.app/
- **Roll Number**: `2601030001`
- **Repository**: https://github.com/Ritik-Kumar-21/skillswap

---

## Completed Features

### Core Modules (5 Mandatory Areas)
1. **Skill Marketplace** (`src/components/MarketplaceView.jsx`)
   - 14 seeded skill offers across 6 categories (`Programming`, `Design`, `Data & Math`, `Languages`, `Music`, `Career & Prep`), 3 difficulty levels (`Beginner`, `Intermediate`, `Advanced`), `30`/`60`-minute durations, and `1–5` credit costs.
   - Combined live search (by skill title or mentor name), category filter, level filter, and sorting (`Recommended`, `Credit Cost: Low to High`, `Credit Cost: High to Low`, `Rating: Highest First`).
   - Displays average rating, open future slot count, `Fully Booked` disabled state when no future slots remain, and own-offer self-booking protection.

2. **Credit Wallet** (`src/components/WalletView.jsx`)
   - Every student starts with `10` credits (`STARTING_CREDITS`).
   - Complete chronological transaction ledger displaying unique transaction ID, date and time, type (`Booking`, `Refund`, `Earning`), booking ID, skill title, signed amount, and running balance (plus responsive mobile cards and an empty state when no transactions exist).
   - Genuine reconciliation indicator (`Ledger verified ✓`) verifying the ledger sum against independent booking totals.

3. **Session Booking** (`src/components/BookingModal.jsx`)
   - Enforces all mandatory booking blocks without altering balances on failure:
     1. Own-offer booking blocked (`OWN_OFFER`).
     2. Occupied slot blocked (`SLOT_OCCUPIED`).
     3. Past slot blocked (`SLOT_IN_PAST`).
     4. Insufficient credits blocked (`INSUFFICIENT_CREDITS`).
     5. Maximum 3 active bookings limit enforced (`MAX_BOOKINGS_REACHED`).
     6. Overlapping session window blocked (`OVERLAPPING_SESSION`).
   - Generates unique booking IDs (`BK-...`), deducts credits immediately, reserves the slot, records a ledger entry, and shows booking confirmation.

4. **My Sessions** (`src/components/MySessionsView.jsx`)
   - Displays all learner sessions with Booking ID, skill, mentor, date/time, credits, and status (`Booked`, `Completed`, `Cancelled`) with status filter tabs.
   - Exact cancellation policy: `>= 2 hours` before start refunds `100%`; `< 2 hours` before start refunds `Math.floor(credits * 0.5)`; cancelling at or after session start time is blocked (`SESSION_ALREADY_STARTED`), with the UI button disabled and reason shown.
   - Reopens cancelled slots (`bookedByBookingId: null`) and prevents duplicate refunds.
   - One-time 1–5 star rating allowed only after `Completed`, updating the offer's live average rating.

5. **Mentor Desk** (`src/components/MentorDeskView.jsx`)
   - Validated offer creation form rejecting empty/invalid inputs and requiring at least one non-overlapping future slot.
   - Incoming mentor bookings sorted ascending by start time.
   - Start-time-gated completion (`nowMs >= startTime`) transferring credits to the mentor's ledger only on completion, while blocking duplicate payments and cancelled-session completion.

### Should-Have & Platform Items
- Active student switching via header selector + dedicated **Student Onboarding & Access** (`src/components/OnboardingView.jsx`) and **Student Profile Dashboard** (`src/components/ProfileView.jsx`) with duplicate roll number prevention, profile editing, Guest Mode browsing, and no mandatory sign-in gate.
- `localStorage` persistence (`skillswap_platform_state_v1`) surviving page refreshes, navigation, and member switches, paired with a `Reset Demo Data` control.
- Accessible labels (`htmlFor`), `aria-label` icon controls, `role="alert"` / `role="status"` notifications, WCAG AA contrast tokens, and responsive desktop/tablet/mobile (`360px`+) layouts with `>= 40px` tap targets.

### Optional Enhancements Implemented
- **CSV Ledger Export**: Exports active student's ledger (`Transaction ID`, `Date`, `Type`, `Amount`, `Skill`, `Booking ID`, `Running Balance`, `Note`) from Wallet.
- **Top Mentors Leaderboard**: Live ranking on Overview by completed mentoring sessions and rating.
- **Dark Mode Toggle**: Remembered in `localStorage` (`skillswap_theme_v1`) and initialized from `prefers-color-scheme`.
- **Upcoming Calendar / Agenda View**: Day-grouped view of upcoming learning and teaching sessions inside My Sessions.
- **Skill Recommendations**: Suggests open offers matching booked categories and student learning interests.

---

## How the Rules Are Enforced

- **Central Engine (`src/engine/skillSwapEngine.js`)**: All booking, cancellation, completion, rating, offer creation, and student profile rules live in pure functions inside `src/engine/skillSwapEngine.js`. UI components only dispatch engine calls and display returned success/error messages.
- **Ledger-Derived & Reconciled Balances**: `getMemberWalletSummary` computes `balance = startingCredits + sum(ledger amounts)` and cross-checks it against an independent total derived directly from `bookings` (spent credits, cancelled refunds, and completed mentor earnings), setting `reconciled = false` and failing `verifyLedgerIntegrity` if any ledger entry is missing or corrupted.
- **Real-Time 2-Hour & Start-Time Checks**: Every time-sensitive validation (`SLOT_IN_PAST`, `SESSION_ALREADY_STARTED`, `SESSION_NOT_STARTED`, and `TWO_HOURS_MS = 7200000`) compares against real `Date.now()`.
- **One-Rating Rule**: `rateBooking` permits rating only when `status === "Completed"` and `booking.rating == null`, rejecting duplicate submissions (`ALREADY_RATED`) and appending the integer `1–5` score to `offer.ratings`.

---

## Self-Test Scenarios & Running Tests

Run the automated test suite and production build:

```bash
npm test
npm run build
```

`tests/skillSwapEngine.test.js` and `tests/uiRender.test.js` cover:
1. New student starting balance (`10` credits) and marketplace seed invariants.
2. Booking a 3-credit session leaving `7` credits with ledger entry.
3. Blocking insufficient credits (`4` credits attempting `5`-credit session).
4. Blocking own-offer booking.
5. Blocking occupied and past slots.
6. Blocking a 4th active booking (`MAX_BOOKINGS_REACHED`).
7. Blocking overlapping session times.
8. Exact 2-hour (`100%`) and `< 2h` (`1h59m`, `50%` rounded down: `3 -> 1`, `1 -> 0`) cancellation refunds, plus blocking cancellation once started.
9. Reopening cancelled slots and blocking duplicate refunds.
10. Blocking cancellation of `Completed` sessions.
11. Blocking mentor completion before start time and of `Cancelled` sessions.
12. Crediting mentor wallet on completion and blocking duplicate payouts.
13. One-time `1–5` rating updating average rating and blocking duplicate ratings.
14. Rejecting offers with missing or past slots.
15. Combined marketplace search, category/level filters, and credit/rating sorting.
16. Genuine ledger reconciliation catching corrupted/rogue transactions.
17. `localStorage` persistence across refresh, member switching, guest mode, student registration, duplicate roll number rejection, and React SSR rendering of all views.

---

## AI Tools Used

- **Claude**
- **Antigravity**

---

## Known Issues

- Application state (`members`, `offers`, `bookings`, `transactions`) is persisted locally per browser via `localStorage` rather than a shared backend database, so changes on one device/browser do not sync to another.
- Uploaded custom profile pictures are stored as data URLs in `localStorage` and capped at `400 KB`.
- Interactive headless Chrome DevTools automation could not attach on the build machine (`DevToolsActivePort` unavailable); UI rendering was verified via Vite SSR (`tests/uiRender.test.js`) and source/CSS inspection, so a final manual click-through in a browser window is recommended before evaluation.
