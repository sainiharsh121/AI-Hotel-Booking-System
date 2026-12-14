# Gurgaon Hotel Comparison Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a self-contained "Compare Rajmahal Residency with Any Gurgaon Hotel" module as the first element of the Sightseeing page: a name-only search box, a 7-field side-by-side matrix, and a 1-click AI booking panel.

**Architecture:** A standalone `HotelComparisonSection` (own folder, own CSS, own data module) is mounted once in `SightseeingPage`. Search and the booking-request agent are pure functions in `src/lib/`, tested with Node's built-in runner. The agent is deterministic and client-side; it books through the existing `POST /book` via App's existing `handleBookingSuccess`, so the backend is untouched.

**Tech Stack:** React 19, Vite 8, plain CSS (`hc-` prefix), `node --test` for logic tests, oxlint.

**Spec:** `.claude/specs/02-comparison-hotel.md`

## Global Constraints

- Only existing files that may change: `SightseeingPage.jsx` (mount + prop pass-through), `App.jsx` (pass props to `SightseeingPage`), `frontend/package.json` (add `test` script). Nothing else, and no backend file.
- Module is the first child inside the Sightseeing `.rk-page` container, above `<header className="rk-page-head">`.
- Search dropdown rows render `hotel_name` only. No rating, price, address, thumbnail, tag or summary.
- Empty-state copy, exact: `No matching Gurgaon hotel found. Try another hotel name.`
- Placeholder, exact: `Search any Gurgaon hotel to compare with Rajmahal Residency...`
- Banner heading, exact: `Compare Rajmahal Residency with Any Gurgaon Hotel`
- Agent confirm button label, exact: `Verify & Confirm Booking (1-Click)`
- Seven fields, in this order and with these labels: Room Availability; Fast Booking; AI Agents (Demand-Based Booking with 1-Click Verification); Dishes Variety; Cleaned Every Corner; Swimming Pool; Parking for Guest.
- Rajmahal baseline text for each field is copied verbatim from spec section 5.
- Dataset schema is spec section 7 (`id`, `hotel_name`, `details.{location_hub, room_availability, fast_booking, ai_booking_agent, dishes_variety, cleaned_every_corner, swimming_pool, guest_parking}`). The 15 hotels in spec section 7 are the minimum.
- Search: case-insensitive substring plus fuzzy; ArrowUp, ArrowDown, Enter, Escape; click outside closes; under 50 ms.
- Dropdown items min-height 44px on mobile; no horizontal scroll at 390px.
- Colours come from the existing `--rk-*` tokens in `home.css`, not new hex values (see Decisions below).

## Decisions needing the owner before Task 1

1. **Palette.** Spec names `#0F3D2E` and `#C5A059`. The app already has `--rk-ink #0d2a1e`, `--rk-green #14573a`, `--rk-brass #b38d3a`, and `home.css` reserves brass for fobs and the current-page rule. Plan uses the existing tokens so the module matches the rest of the site. Say so if you want the literal hexes.
2. **Competitor facts.** Spec section 7 asks for pool, parking, dining and housekeeping claims about 15 real hotels. Several of its own examples are guesses. Plan stores each hotel with a `verified: boolean` and shows a one-line footnote ("Details from public listings; confirm with the hotel."). Someone must check the 15 entries before this ships.
3. **Rajmahal claims.** "15-Second Booking", "Free Dedicated On-Site Guest Parking", "Complimentary pool", and "100% sanitization" are copied from the spec. Confirm they are true of the property.
4. **Voice input.** Spec says "enters or speaks". Plan builds text input only. Voice (Web Speech API) is a separate task if wanted.
5. **Commit `021b0b6`** (9 images, "add home page") is on this branch unpushed. Resolve it first (reword, or drop the watermarked and real-hotel photos), so this feature's PR stays reviewable.

## Review Focus

- Whitespace-only or empty query on focus: show the full list, not an empty state.
- Regex characters or odd input in search (`(`, `[`, `\`, `&`, 500 characters): no throw, no crash.
- "Gurugram" vs "Gurgaon" spelling, and "sector 29" matching by location while rows still show names only.
- Agent text with ambiguous numbers ("2 nights for 3 guests", "for two", "party of 4"): guests and nights are not swapped.
- Agent with no fitting room, empty `rooms` (backend offline), or signed-out user: a plain-language reason or the existing sign-in flow, never a broken card.
- Confirm clicked twice, or the room taken between summary and confirm: one booking, error shown, card stays usable.

---

## File Structure

| File | Responsibility |
|---|---|
| `frontend/src/data/gurgaonHotels.js` (new) | `COMPARISON_FIELDS`, `RAJMAHAL_DETAILS`, `GURGAON_HOTELS` |
| `frontend/src/lib/hotelSearch.js` (new) | `normalize`, `searchHotels` |
| `frontend/src/lib/agentRequest.js` (new) | `parseStayRequest`, `planStay` |
| `frontend/src/components/hotel-comparison/HotelComparisonSection.jsx` (new) | Container, state, default view |
| `frontend/src/components/hotel-comparison/HotelSearchBox.jsx` (new) | Combobox |
| `frontend/src/components/hotel-comparison/ComparisonMatrix.jsx` (new) | 7-row matrix, desktop and mobile layouts |
| `frontend/src/components/hotel-comparison/AgentBookingPanel.jsx` (new) | Request box, summary card, 1-click confirm |
| `frontend/src/components/hotel-comparison/comparison.css` (new) | All `hc-` styles, imported by the section |
| `frontend/tests/*.test.js` (new) | Logic tests |
| `frontend/src/components/SightseeingPage.jsx` (modify) | Mount module as first child |
| `frontend/src/App.jsx` (modify) | Pass four props to `SightseeingPage` |
| `frontend/package.json` (modify) | `"test": "node --test tests/"` |

---

### Task 1: Test runner and hotel dataset

**Files:**
- Modify: `frontend/package.json` (scripts)
- Create: `frontend/src/data/gurgaonHotels.js`
- Test: `frontend/tests/gurgaonHotels.test.js`

**Interfaces:**
- Produces:
  - `COMPARISON_FIELDS: Array<{ key: FieldKey, label: string }>` (7 items, spec order)
  - `RAJMAHAL_DETAILS: Record<FieldKey, string>`
  - `GURGAON_HOTELS: Array<{ id: string, hotel_name: string, verified: boolean, details: { location_hub: string } & Record<FieldKey, string> }>`
  - `FieldKey = 'room_availability' | 'fast_booking' | 'ai_booking_agent' | 'dishes_variety' | 'cleaned_every_corner' | 'swimming_pool' | 'guest_parking'`

- [ ] **Step 1: Write the failing tests** in `gurgaonHotels.test.js`: `fields are the seven spec labels in order`; `every hotel has a unique kebab-case id`; `every hotel has non-empty location_hub and all seven FieldKey details`; `all 15 spec hotel names are present` (exact names from spec section 7); `RAJMAHAL_DETAILS has all seven keys`.
- [ ] **Step 2: Add `"test": "node --test tests/"`; run `cd frontend && npm test`.** Expected: FAIL, module not found.
- [ ] **Step 3: Create `gurgaonHotels.js`.** Baseline strings verbatim from spec section 5. Hotel entries follow the spec section 7 sample shape; for the competitor details use only what you can source, mark `verified: false` where you cannot, and never write a claim you cannot source as verified. For `ai_booking_agent` use `Not Available (Manual search & checkout)`.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(compare): add Gurgaon hotel dataset and test runner`.

---

### Task 2: Hotel search

**Files:**
- Create: `frontend/src/lib/hotelSearch.js`
- Test: `frontend/tests/hotelSearch.test.js`

**Interfaces:**
- Consumes: `GURGAON_HOTELS` (Task 1)
- Produces:
  - `normalize(s: string): string` lowercases, strips diacritics, maps `gurugram` to `gurgaon` and `&` to `and`, turns other punctuation into spaces, collapses whitespace.
  - `searchHotels(query: string, hotels?: Hotel[]): Hotel[]` returns matches ranked: name prefix, name substring, location substring, fuzzy. Empty or whitespace query returns every hotel in dataset order. Never throws.

- [ ] **Step 1: Write the failing tests:** `oberoi`, `lemon`, `taj`, `radisson` each return the expected names (Lemon Tree gives two; Radisson gives the Udyog Vihar and the Sohna Road entries); `OBEROI` equals `oberoi`; `sector 29` returns Crowne Plaza, both Lemon Trees and Westin; `gurugram` and `gurgaon` give the same result; `oberoy` and `raddison` resolve via fuzzy; `zzzz` returns `[]`; `"("`, `"["`, `"\\"`, and a 500-char string do not throw; empty and `"   "` return all 15; ranking puts a name-prefix hit before a location-only hit; 15-hotel search over 1,000 calls averages under 1 ms.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL, module not found.
- [ ] **Step 3: Implement `normalize` and `searchHotels`.** No regex built from user input. Fuzzy: every query token is within edit distance 1 (token length 4 to 6) or 2 (7 or more) of some haystack token; tokens under 4 characters match by substring only. Haystack is the normalized `hotel_name` plus `details.location_hub`.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(compare): add hotel search with fuzzy matching`.

---

### Task 3: Booking-request agent (pure logic)

**Files:**
- Create: `frontend/src/lib/agentRequest.js`
- Test: `frontend/tests/agentRequest.test.js`

**Interfaces:**
- Consumes: `addDays`, `toLocalISO` from `lib/dates.js`; `CATEGORY_ORDER` from `lib/rooms.js`; room shape from `GET /rooms` (`id, type, price, is_available, capacity, amenities: string[]`).
- Produces:
  - `StayRequest = { guests: number|null, nights: number|null, startDate: string|null, category: string|null, budgetMax: number|null, wantsBreakfast: boolean, wantsParking: boolean }`
  - `parseStayRequest(text: string, today: string): StayRequest`. Recognises: `N guests/people/adults`, `party of N`, `for two` (number words one to ten), `couple` as 2, `N night(s)`, `tonight/today`, `tomorrow`, `this weekend` (next Saturday on or after today, 2 nights unless stated), a category name from `CATEGORY_ORDER`, `under/below/within N` as budget, `breakfast`, `parking`.
  - `StayPlan = { ok: true, room, startDate, endDate, nights, guests, total, breakfast: 'included'|'not included', parking: 'free on-site' } | { ok: false, reason: string }`
  - `planStay(req: StayRequest, rooms: Room[], today: string): StayPlan`. Defaults: guests 1, nights 1, start `today`. Picks the cheapest available room with `capacity >= guests`, matching `category` and `budgetMax` when given. Ties go to the lowest id. `total = price * nights`. `breakfast` is `included` only if some amenity matches `/breakfast/i`.

- [ ] **Step 1: Write the failing tests** with a fixed `today = '2026-11-14'` (a Saturday): `"Need a deluxe room for 2 guests this weekend with breakfast and parking"` parses to Deluxe, 2 guests, start `2026-11-14`, 2 nights, both wants true; `"2 nights for 3 guests"` gives nights 2, guests 3; `"party of 4"` gives 4; `"for two"` gives 2; `"tomorrow"` gives `2026-11-15`; `"under 3000"` gives budget 3000; empty string gives all null/false; `planStay` picks the cheapest fitting room; skips unavailable rooms; `ok:false` with a reason naming the unmet constraint when nothing fits; `ok:false` when `rooms` is `[]`; `endDate` equals start plus nights across a month boundary; `breakfast` is `not included` for a room without the amenity.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement both functions.** Pure; no `Date.now()` inside, `today` is always a parameter.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(compare): add deterministic stay-request parser and room planner`.

---

### Task 4: Search box component

**Files:**
- Create: `frontend/src/components/hotel-comparison/HotelSearchBox.jsx`, `comparison.css`

**Interfaces:**
- Consumes: `searchHotels` (Task 2)
- Produces: `HotelSearchBox({ onSelect: (hotel: Hotel) => void, onClear: () => void, selectedName: string|null }): JSX.Element`

- [ ] **Step 1: Build the ARIA combobox** (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, listbox with `role="option"` rows). Left magnifier icon from `lucide-react`, right X button when text exists, border-radius 12px, soft shadow. Dropdown rows render `hotel.hotel_name` only. Opens on focus (full list when empty). ArrowUp/Down wrap, Enter selects the highlighted row, Escape closes, outside click closes. Empty state uses the exact copy from Global Constraints. X clears text, calls `onClear`, keeps focus in the input. Selecting fills the input with the name and closes the list.
- [ ] **Step 2: Run `npm run lint` and `npm run build`.** Expected: no new warnings, build succeeds.
- [ ] **Step 3: Commit** `feat(compare): add Google-Maps-style hotel search box`.

---

### Task 5: Comparison matrix and section shell

**Files:**
- Create: `ComparisonMatrix.jsx`, `HotelComparisonSection.jsx`; extend `comparison.css`

**Interfaces:**
- Consumes: Task 1 data, Task 4 `HotelSearchBox`
- Produces:
  - `ComparisonMatrix({ hotel: Hotel }): JSX.Element`
  - `HotelComparisonSection({ rooms, currentUser, onRequireAuth, onConfirmBooking }): JSX.Element`. Props are passed through to `AgentBookingPanel` (Task 6). Types are in Task 6.

- [ ] **Step 1: `ComparisonMatrix`.** Desktop: a table with Rajmahal on the left (highlight badge), selected hotel on the right, 7 rows, status icon per row. Under 700px: each field becomes a stacked card with the two values one above the other, no horizontal scroll. Use a real `<table>` with `<th scope>` on desktop.
- [ ] **Step 2: `HotelComparisonSection`.** Banner heading, `HotelSearchBox`, then either the default view (a grid of Rajmahal's seven strengths from `RAJMAHAL_DETAILS`, shown before any selection) or `ComparisonMatrix`. Editing the text does not clear the shown comparison; selecting another hotel replaces it; X clears it back to the default view. One-line footnote under the matrix when `hotel.verified` is false.
- [ ] **Step 3: Run `npm run lint` and `npm run build`.** Expected: pass.
- [ ] **Step 4: Commit** `feat(compare): add comparison matrix and section shell`.

---

### Task 6: AI booking panel

**Files:**
- Create: `AgentBookingPanel.jsx`; extend `comparison.css`

**Interfaces:**
- Consumes: `parseStayRequest`, `planStay` (Task 3); `toLocalISO` from `lib/dates.js`
- Produces: `AgentBookingPanel({ rooms: Room[], currentUser: {id,name,email}|null, onRequireAuth: (room, dates: {startDate: string, nights: number}) => void, onConfirmBooking: (payload: {room_id: number, start_date: string, end_date: string}) => Promise<void> }): JSX.Element`

- [ ] **Step 1: Request box and plan.** Textarea plus "Prepare my booking" button with the spec's example as placeholder. On submit, call `parseStayRequest` then `planStay` with `today = toLocalISO(new Date())`. On `ok:false` show the reason in an `aria-live="polite"` region. On `ok:true` render a summary card: room type and number, dates, nights, guests, total in rupees, breakfast, parking.
- [ ] **Step 2: Confirm.** Button labelled `Verify & Confirm Booking (1-Click)`. Signed out: call `onRequireAuth(room, { startDate, nights })` (existing sign-in flow reopens the booking modal after login). Signed in: call `onConfirmBooking({ room_id, start_date, end_date })`. Disable the button while pending (no double submit); on rejection show `err.message` and keep the card. Clear the card after success.
- [ ] **Step 3: Run `npm run lint` and `npm run build`.** Expected: pass.
- [ ] **Step 4: Commit** `feat(compare): add AI booking panel with 1-click verification`.

---

### Task 7: Mount and wire props

**Files:**
- Modify: `frontend/src/components/SightseeingPage.jsx` (add one import and one element; signature gains four props)
- Modify: `frontend/src/App.jsx:210` (pass props)

**Interfaces:**
- Consumes: `HotelComparisonSection` (Task 5)
- `SightseeingPage({ onNavigate, rooms, currentUser, onRequireAuth, onConfirmBooking })`
- `App.jsx` passes `rooms={rooms}`, `currentUser={currentUser}`, `onRequireAuth={handleRequireAuthForBooking}`, `onConfirmBooking={handleBookingSuccess}`.

- [ ] **Step 1: Mount** `<HotelComparisonSection ... />` as the first child inside `<div className="rk-page">`, above `<header>`. Touch nothing else in either file.
- [ ] **Step 2: Non-regression check.** Run `git diff --name-only main...HEAD`. Expected: only the files in the File Structure table. Run `git diff main -- frontend/src/components/SightseeingPage.jsx frontend/src/App.jsx` and confirm every changed line is one of the changes above.
- [ ] **Step 3: Run `npm test`, `npm run lint`, `npm run build`.** Expected: all pass, lint warning count not higher than before (2 existing).
- [ ] **Step 4: Commit** `feat(compare): mount hotel comparison on the sightseeing page`.

---

### Task 8: Verification in a real browser

- [ ] **Step 1: Start backend and `npm run dev`; open Sightseeing at 1280px and 390px in headless Edge (as in earlier sessions).**
- [ ] **Step 2: Walk the spec acceptance list:** module is the first block; dropdown rows are names only; `oberoi`, `lemon`, `taj`, `radisson`, `sector 29` resolve; all 7 fields render for a selected hotel; empty-state copy; keyboard flow; X clears; no horizontal scroll at 390px; rows at least 44px tall.
- [ ] **Step 3: Agent flow while signed in:** the spec example sentence yields a summary card; confirming books a room, App refreshes and lands on My Bookings. Then signed out: confirm opens sign-in, then the booking modal. Then stop the backend and confirm the panel shows a plain reason, not a broken card.
- [ ] **Step 4: Confirm the other tabs and the rest of Sightseeing look identical** (Home, Rooms, AI Agent, Bookings, the place lists below the module).
- [ ] **Step 5: Push and report.** Do not open the PR until the owner has checked the hotel data (Decision 2).

---

## Self-Review

- **Spec coverage:** placement and guardrails (Tasks 5, 7); search rules (2, 4); seven fields (1, 5); AI flow (3, 6); dataset schema and 15 hotels (1); responsive and default state (4, 5, 8); acceptance list (8).
- **Gaps by design:** spec's "all listed Gurgaon hotels" cannot be met; the 15-hotel baseline ships and the data file is append-only. Voice input is deferred.
- **Type consistency:** `FieldKey`, `Hotel`, `StayPlan`, and the `onRequireAuth` and `onConfirmBooking` shapes are defined once and reused.
- **Spec conflict noted:** section 2 forbids touching other files, but section 6 requires booking from the module, so two small pass-through edits (Task 7) are unavoidable.
