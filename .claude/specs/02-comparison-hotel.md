Product & Technical Specification: Gurgaon Hotel Comparison Feature (Rajmahal Residency)
Document Version: 1.0
Target Property: Rajmahal Residency
Feature Module: Interactive Gurgaon Hotel Comparison Widget
Mount Location: Top of the Sightseeing Section
1. Executive Summary & Objective
The objective of this specification is to add a self-contained Hotel Comparison Feature at the very top of the existing Sightseeing page/section of the Rajmahal Residency web application. This feature enables prospective guests to search for any hotel in Gurugram (Gurgaon) using a clean, Google Maps-style search bar and immediately compare that hotel side-by-side against Rajmahal Residency across seven core hospitality and technology parameters.
2. Strict Scope & Non-Regression Guardrails (CRITICAL)
To protect the stability of the existing application, all developers and AI coding agents implementing this specification must adhere strictly to the following boundaries:

Zero Modification to Existing Features: Apart from adding the Hotel Comparison module at the top of the Sightseeing section, do not modify, refactor, restyle, rename, delete, or alter any other existing pages, components, routes, navigation bars, footers, APIs, or sightseeing cards in the project.
Isolated Component Architecture: Implement the comparison module as a completely standalone, self-contained component (e.g., HotelComparisonSection) and mount it strictly as the first (top-most) element inside the Sightseeing container.
No Side Effects on Existing Sightseeing Items: All existing sightseeing listings, filters, layouts, and interactions below this module must remain 100% unchanged in behavior and appearance.
Self-Contained Data Store: Store the Gurgaon hotels dataset in a dedicated static/JSON data module or isolated endpoint so no existing database schemas or shared state stores are disrupted.
3. Placement & End-to-End User Flow
3.1 UI Placement
Exact Position: Top-most section (position: top / first child block) of the Sightseeing view, appearing directly above the existing sightseeing header/cards.
Visual Alignment: Matches Rajmahal Residency's royal heritage visual identity (deep emerald green #0F3D2E, warm antique gold #C5A059, crisp white cards, and clean typography).
3.2 Step-by-Step User Journey
Entry: User navigates to the Sightseeing section and immediately sees the Compare Rajmahal Residency with Gurgaon Hotels module at the top.
Search Interaction: User clicks into the Google Maps-style search bar and types the name of a hotel in Gurgaon (or browses the dropdown list when focused).
Hotel-Name-Only Autocomplete: The search dropdown dynamically filters the listed Gurgaon hotels and displays only the hotel name in each suggestion row.
Hotel Selection: User clicks on a specific hotel name from the dropdown (or presses Enter on a highlighted suggestion).
Side-by-Side Comparison Display: The comparison matrix immediately renders below the search bar, displaying Rajmahal Residency alongside the Selected Gurgaon Hotel across all 7 mandatory comparison fields.
1-Click AI Agent Booking Action: User can trigger Rajmahal Residency's AI Booking Agent directly from the comparison panel to reserve a room matching their requirements with a single verification click.
4. Google Maps-Style Search Bar Specification
The search interface must replicate the responsiveness, clarity, and ergonomics of a Google Maps place search bar while enforcing strict display rules:

Visual Design:
Pill-shaped or softly rounded elevated search container (border-radius: 12px, subtle drop shadow, clean border).
Left search magnifying-glass icon, clear placeholder text ("Search any Gurgaon hotel to compare with Rajmahal Residency..."), and a right-side X (clear) button when text is entered.
Comprehensive Gurgaon Hotel Coverage:
The underlying dataset must include all listed Gurgaon hotels across major sectors and corridors (Udyog Vihar, Sector 29, Sector 44, DLF Phase 1–5, Golf Course Road, Golf Course Extension Road, Sohna Road, MG Road, NH-48, and Cyber City), complete with their full structured attributes in the data layer.
Strict Dropdown Display Rule (Hotel Name Only):
When the user types or focuses the search bar, the dropdown suggestion list must render ONLY the hotel name (hotel_name) per row.
Do NOT display ratings, prices, addresses, thumbnails, tags, or feature summaries inside the search bar dropdown list.
Detailed attributes are stored in each hotel's data object and revealed only in the comparison table after a hotel is selected.
Search Behavior & UX:
Case-insensitive substring and fuzzy matching on hotel_name (e.g., typing "oberoi", "lemon", "taj", "radisson", or "sector 29" resolves matching hotel names smoothly).
Instant filtering (< 50ms response time), keyboard navigation (ArrowUp, ArrowDown, Enter, Escape), and click-outside-to-close dropdown behavior.
Empty-state message if no match is found: "No matching Gurgaon hotel found. Try another hotel name."
5. Mandatory Comparison Fields (7 Core Parameters)
Once a user selects a Gurgaon hotel from the search bar, the comparison table/cards must compare Rajmahal Residency against the Selected Gurgaon Hotel across these exact seven fields:

#
Comparison Field
Rajmahal Residency (Baseline)
Selected Gurgaon Hotel (Dynamic from Dataset)
1
Room Availability
Instant Live Availability — Real-time room inventory with guaranteed immediate confirmation and zero overbooking delays.
Displays the selected hotel's availability model (e.g., Standard OTA/desk availability, subject to seasonal occupancy & third-party sync).
2
Fast Booking
Express 15-Second Booking — Streamlined, zero-friction direct reservation flow without lengthy multi-page forms.
Displays the selected hotel's booking process (e.g., Multi-step reservation portal / front-desk verification required).
3
AI Agents (Demand-Based Booking with 1-Click Verification)
Built-in AI Booking Concierge — Intelligent AI agents understand guest demands (dates, room type, budget, dietary/stay preferences), auto-prepare the optimal booking, and finalize with just 1 click for user verification.
Displays whether AI demand-based 1-click booking exists (typically Not Available — requires manual room filtering, form entry, and multi-step checkout).
4
Dishes Variety
Rich Multi-Regional & Royal Menu — Authentic specialties from Rajasthan, Haryana, and Delhi (including Dal Baati Churma, Bajre Ki Roti & Kadhi Pakora, Chole Bhature, Butter Chicken & Butter Naan) plus multi-cuisine dining.
Displays the selected hotel's cuisine and dining variety from its structured profile (e.g., Multi-cuisine / Continental / Pan-Asian / North Indian).
5
Cleaned Every Corner
100% Every-Corner Deep Sanitization — Dedicated corner-to-corner hygiene checklist inspected before every check-in for spotless rooms, baths, and common areas.
Displays the selected hotel's housekeeping standard (e.g., Daily standard housekeeping & turndown service).
6
Swimming Pool
Available (Complimentary Guest Access) — Clean, well-maintained swimming pool with dedicated lounging area for in-house guests.
Displays the selected hotel's swimming pool availability and access terms (e.g., Outdoor Pool / Rooftop Pool / Not Available).
7
Parking for Guest
Free Dedicated On-Site Guest Parking — Spacious, secure, hassle-free parking exclusively reserved for hotel guests.
Displays the selected hotel's guest parking setup (e.g., Valet Parking / On-Site Parking / Paid or Limited Basement Parking).

6. AI Booking Agent & 1-Click User Verification Specification
Because AI Agents for Demand-Based Room Booking with 1-Click User Verification is a signature differentiator of Rajmahal Residency in this comparison, the comparison view should include an interactive action flow for it:

Demand Input: User enters or speaks a natural-language stay request (e.g., "Need a deluxe room for 2 guests this weekend with breakfast and parking").
Autonomous Agent Preparation: The AI agent checks real-time Room Availability, selects the best-matching room and meal package, applies guest preferences, and generates a concise booking summary card.
1-Click User Verification: Instead of filling out repetitive forms, the user reviews the pre-filled summary card and clicks a single "Verify & Confirm Booking (1-Click)" button to authenticate and lock in the reservation immediately.
7. Gurgaon Hotels Reference Dataset Structure
Each hotel entry in the Gurgaon directory must follow this clean JSON data schema so that the search bar displays only hotel_name while the comparison engine populates all seven fields automatically:

{
  "id": "the-oberoi-gurgaon",
  "hotel_name": "The Oberoi, Gurgaon",
  "details": {
    "location_hub": "Udyog Vihar, Sector 19, Gurugram",
    "room_availability": "Standard real-time & OTA inventory",
    "fast_booking": "Multi-step web reservation flow",
    "ai_booking_agent": "Not Available (Manual search & checkout)",
    "dishes_variety": "Fine dining (Indian, Mediterranean, Japanese, All-Day World Cuisine)",
    "cleaned_every_corner": "5-Star daily housekeeping & sanitization",
    "swimming_pool": "Available (Temperature-controlled outdoor pool)",
    "guest_parking": "Available (Complimentary valet & on-site parking)"
  }
}
Pre-Loaded Gurgaon Hotels Directory (Minimum Baseline List)
The dataset must come pre-populated with major Gurgaon hotels across categories and localities, including:

The Oberoi, Gurgaon (Udyog Vihar, Sector 19)
Trident, Gurgaon (Udyog Vihar, Sector 19)
The Leela Ambience Gurugram Hotel & Residences (Ambience Island, DLF Phase 3)
Taj City Centre, Gurugram (Sector 44)
Crowne Plaza Gurgaon, an IHG Hotel (Sector 29)
Lemon Tree Premier, City Center, Gurugram (Sector 29)
Lemon Tree Premier-1, Leisure Valley, Gurugram (Sector 29)
Radisson Gurugram Udyog Vihar (Sector 20)
Hyatt Regency Gurgaon (NH-48, Sector 83)
The Westin Gurgaon, New Delhi (Sector 29 / MG Road)
Courtyard by Marriott Gurugram Downtown (Sector 27)
DoubleTree by Hilton Gurugram Baani Square (Sector 50)
Hilton Garden Inn Gurgaon Baani Square (Sector 50)
Radisson Blu Plaza / Sohna Road Properties (Sohna Road, Sector 49)
ITC Grand Bharat, A Luxury Collection Retreat (Gurugram–Sohna Belt)

(Note: Additional Gurgaon hotels can be appended to the JSON dataset at any time without modifying any UI or comparison logic.)
8. UI Layout & Responsive Design Guidelines
Desktop View:
Top full-width header banner: "Compare Rajmahal Residency with Any Gurgaon Hotel" with the Google Maps-style search bar centered prominently.
Below the search bar: A clean two-column comparison matrix (Rajmahal Residency on the left with a subtle highlight badge, Selected Gurgaon Hotel on the right) displaying all 7 parameters row by row with clear status icons.
Mobile View:
Full-width responsive search bar with touch-friendly dropdown items (min-height: 44px).
Stacked or horizontally aligned compact comparison cards for each of the 7 parameters so all details remain readable without horizontal scrolling issues.
Default Initial State (Before Search Selection):
Displays the Google Maps-style search bar at the top of Sightseeing along with a quick-preview summary of Rajmahal Residency's 7 signature strengths (or a default featured Gurgaon hotel comparison) so the section immediately communicates value before the user even types.
9. Acceptance Criteria & QA Verification Checklist
The Hotel Comparison module is rendered at the very top of the Sightseeing section.
Zero changes were made to any other page, route, component, or existing sightseeing card outside this module.
The search bar matches Google Maps UX and contains the structured directory of Gurgaon hotels with their full details in the data layer.
Typing or clicking in the search bar displays ONLY the hotel name in the dropdown suggestion list (no extra metadata clutter inside the dropdown).
Selecting any hotel from the search bar dynamically compares it against Rajmahal Residency across all 7 exact fields:
Room Availability
Fast Booking
AI Agents (Demand-based room booking with 1-click user verification)
Dishes Variety
Cleaned Every Corner
Swimming Pool
Parking for Guest
The 1-click AI agent booking verification flow works smoothly from the comparison view without affecting existing site modules.

