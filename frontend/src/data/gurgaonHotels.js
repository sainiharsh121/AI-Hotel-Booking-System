// Gurgaon hotel comparison dataset.
//
// DRAFT: competitor details have NOT been checked against official hotel pages.
// Every hotel is marked `verified: false`. Fields that are not confirmed say
// "Information not confirmed" instead of guessing. Set `verified: true` on an
// entry only after every detail has been checked against an official source.
// The ai_booking_agent value is a product statement about this app's
// differentiator, not a hotel fact. The Oberoi details are the sample row from
// the feature spec and are likewise unverified.

export const COMPARISON_FIELDS = [
  { key: 'room_availability', label: 'Room Availability' },
  { key: 'fast_booking', label: 'Fast Booking' },
  { key: 'ai_booking_agent', label: 'AI Agents (Demand-Based Booking with 1-Click Verification)' },
  { key: 'dishes_variety', label: 'Dishes Variety' },
  { key: 'cleaned_every_corner', label: 'Cleaned Every Corner' },
  { key: 'swimming_pool', label: 'Swimming Pool' },
  { key: 'guest_parking', label: 'Parking for Guest' }
];

export const RAJMAHAL_DETAILS = {
  room_availability:
    'Instant Live Availability — Real-time room inventory with guaranteed immediate confirmation and zero overbooking delays.',
  fast_booking:
    'Express 15-Second Booking — Streamlined, zero-friction direct reservation flow without lengthy multi-page forms.',
  ai_booking_agent:
    'Built-in AI Booking Concierge — Intelligent AI agents understand guest demands (dates, room type, budget, dietary/stay preferences), auto-prepare the optimal booking, and finalize with just 1 click for user verification.',
  dishes_variety:
    'Rich Multi-Regional & Royal Menu — Authentic specialties from Rajasthan, Haryana, and Delhi (including Dal Baati Churma, Bajre Ki Roti & Kadhi Pakora, Chole Bhature, Butter Chicken & Butter Naan) plus multi-cuisine dining.',
  cleaned_every_corner:
    '100% Every-Corner Deep Sanitization — Dedicated corner-to-corner hygiene checklist inspected before every check-in for spotless rooms, baths, and common areas.',
  swimming_pool:
    'Available (Complimentary Guest Access) — Clean, well-maintained swimming pool with dedicated lounging area for in-house guests.',
  guest_parking:
    'Free Dedicated On-Site Guest Parking — Spacious, secure, hassle-free parking exclusively reserved for hotel guests.'
};

export const UNCONFIRMED = 'Information not confirmed';
export const NO_AI_AGENT = 'Not Available (Manual search & checkout)';

function hotel(id, hotel_name, location_hub, overrides = {}) {
  return {
    id,
    hotel_name,
    verified: false,
    details: {
      location_hub,
      room_availability: UNCONFIRMED,
      fast_booking: UNCONFIRMED,
      ai_booking_agent: NO_AI_AGENT,
      dishes_variety: UNCONFIRMED,
      cleaned_every_corner: UNCONFIRMED,
      swimming_pool: UNCONFIRMED,
      guest_parking: UNCONFIRMED,
      ...overrides
    }
  };
}

export const GURGAON_HOTELS = [
  hotel('the-oberoi-gurgaon', 'The Oberoi, Gurgaon', 'Udyog Vihar, Sector 19, Gurugram', {
    room_availability: 'Standard real-time & OTA inventory',
    fast_booking: 'Multi-step web reservation flow',
    dishes_variety: 'Fine dining (Indian, Mediterranean, Japanese, All-Day World Cuisine)',
    cleaned_every_corner: '5-Star daily housekeeping & sanitization',
    swimming_pool: 'Available (Temperature-controlled outdoor pool)',
    guest_parking: 'Available (Complimentary valet & on-site parking)'
  }),
  hotel('trident-gurgaon', 'Trident, Gurgaon', 'Udyog Vihar, Sector 19, Gurugram'),
  hotel(
    'the-leela-ambience-gurugram',
    'The Leela Ambience Gurugram Hotel & Residences',
    'Ambience Island, DLF Phase 3, Gurugram'
  ),
  hotel('taj-city-centre-gurugram', 'Taj City Centre, Gurugram', 'Sector 44, Gurugram'),
  hotel(
    'crowne-plaza-gurgaon',
    'Crowne Plaza Gurgaon, an IHG Hotel',
    'Sector 29, Gurugram'
  ),
  hotel(
    'lemon-tree-premier-city-center-gurugram',
    'Lemon Tree Premier, City Center, Gurugram',
    'Sector 29, Gurugram'
  ),
  hotel(
    'lemon-tree-premier-1-leisure-valley-gurugram',
    'Lemon Tree Premier-1, Leisure Valley, Gurugram',
    'Sector 29, Gurugram'
  ),
  hotel(
    'radisson-gurugram-udyog-vihar',
    'Radisson Gurugram Udyog Vihar',
    'Udyog Vihar, Sector 20, Gurugram'
  ),
  hotel('hyatt-regency-gurgaon', 'Hyatt Regency Gurgaon', 'NH-48, Sector 83, Gurugram'),
  hotel(
    'the-westin-gurgaon-new-delhi',
    'The Westin Gurgaon, New Delhi',
    'Sector 29 / MG Road, Gurugram'
  ),
  hotel(
    'courtyard-by-marriott-gurugram-downtown',
    'Courtyard by Marriott Gurugram Downtown',
    'Sector 27, Gurugram'
  ),
  hotel(
    'doubletree-by-hilton-gurugram-baani-square',
    'DoubleTree by Hilton Gurugram Baani Square',
    'Baani Square, Sector 50, Gurugram'
  ),
  hotel(
    'hilton-garden-inn-gurgaon-baani-square',
    'Hilton Garden Inn Gurgaon Baani Square',
    'Baani Square, Sector 50, Gurugram'
  ),
  hotel(
    'radisson-blu-plaza-sohna-road',
    'Radisson Blu Plaza / Sohna Road Properties',
    'Sohna Road, Sector 49, Gurugram'
  ),
  hotel(
    'itc-grand-bharat-gurugram',
    'ITC Grand Bharat, A Luxury Collection Retreat',
    'Gurugram–Sohna Belt, Gurugram'
  )
];
