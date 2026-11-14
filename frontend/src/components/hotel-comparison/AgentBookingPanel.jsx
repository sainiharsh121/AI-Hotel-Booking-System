import { useEffect, useId, useRef, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { parseStayRequest, planStay } from '../../lib/agentRequest.js';
import { addDays, formatDay, toLocalISO } from '../../lib/dates.js';
import './comparison.css';

const HEADING = 'Book with the Rajmahal AI agent';
const LEDE =
  'Tell us what you need in plain words and the agent will pick the best matching available room and prepare a booking for you to confirm.';
const PLACEHOLDER = 'Need a deluxe room for 2 guests this weekend with breakfast and parking';
const EMPTY_PROMPT = 'Please describe your stay first, for example the room type, number of guests and dates.';
const TAKEN_MESSAGE = 'That room has just been taken. Please prepare the booking again.';
const FALLBACK_ERROR = 'We could not complete the booking. Please try again.';
const CONFIRM_LABEL = 'Verify & Confirm Booking (1-Click)';
const PENDING_LABEL = 'Confirming your booking…';
const INFO_NOTE =
  'Breakfast and parking are as described for this room and the hotel. They are not extra items on your booking.';

const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const formatRupees = (amount) => `₹${rupees.format(amount)}`;

const formatDate = (iso) => {
  const d = addDays(iso, 0);
  return `${formatDay(d)} ${d.getFullYear()}`;
};

const capitalise = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function describePlan(plan) {
  return (
    `Booking prepared: ${plan.room.type} room ${plan.room.id}, ` +
    `${formatDate(plan.startDate)} to ${formatDate(plan.endDate)}, ` +
    `${plan.nights} ${plan.nights === 1 ? 'night' : 'nights'}, ` +
    `total ${formatRupees(plan.total)}.`
  );
}

function SummaryCard({ plan }) {
  const { room, nights, guests } = plan;
  const rows = [
    ['Room', `${room.type}, room ${room.id}`],
    ['Check-in', formatDate(plan.startDate)],
    ['Check-out', formatDate(plan.endDate)],
    ['Nights', String(nights)],
    ['Guests', String(guests)],
    ['Price per night', formatRupees(room.price)],
    ['Total', formatRupees(plan.total), true],
    ['Breakfast', capitalise(plan.breakfast)],
    ['Parking', capitalise(plan.parking)]
  ];

  return (
    <div className="hc-agent-card">
      <h4 className="hc-agent-card-title">Your prepared booking</h4>
      <dl className="hc-agent-facts">
        {rows.map(([label, value, strong]) => (
          <div className={strong ? 'hc-agent-fact hc-agent-fact-total' : 'hc-agent-fact'} key={label}>
            <dt className="hc-agent-fact-label">{label}</dt>
            <dd className="hc-agent-fact-value">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="hc-agent-note">{INFO_NOTE}</p>
      {plan.assumptions.length > 0 ? (
        <div className="hc-agent-assumed">
          <h5 className="hc-agent-assumed-title">We assumed</h5>
          <ul className="hc-agent-assumed-list">
            {plan.assumptions.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export default function AgentBookingPanel({ rooms, currentUser, onRequireAuth, onConfirmBooking }) {
  const inputId = useId();
  const [text, setText] = useState('');
  const [plan, setPlan] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);
  const planRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const showPlan = (next) => {
    planRef.current = next;
    setPlan(next);
  };

  const handleChange = (event) => {
    setText(event.target.value);
    showPlan(null);
    setNotice('');
    setError('');
  };

  const prepare = () => {
    setError('');
    if (text.trim() === '') {
      showPlan(null);
      setNotice(EMPTY_PROMPT);
      return;
    }
    const today = toLocalISO(new Date());
    const result = planStay(parseStayRequest(text, today), rooms, today);
    if (result.ok) {
      showPlan(result);
      setNotice('');
    } else {
      showPlan(null);
      setNotice(result.reason);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    prepare();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      prepare();
    }
  };

  const handleConfirm = async () => {
    if (!plan || inFlightRef.current) return;
    const confirmed = plan;

    const stillAvailable = rooms?.find((r) => r.id === confirmed.room.id)?.is_available;
    if (!stillAvailable) {
      showPlan(null);
      setError('');
      setNotice(TAKEN_MESSAGE);
      return;
    }

    if (!currentUser) {
      onRequireAuth(confirmed.room, { startDate: confirmed.startDate, nights: confirmed.nights });
      return;
    }

    inFlightRef.current = true;
    setPending(true);
    setError('');
    try {
      await onConfirmBooking({
        room_id: confirmed.room.id,
        start_date: confirmed.startDate,
        end_date: confirmed.endDate
      });
      if (mountedRef.current && planRef.current === confirmed) showPlan(null);
    } catch (err) {
      if (mountedRef.current && planRef.current === confirmed) {
        setError((err && err.message) || FALLBACK_ERROR);
      }
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) setPending(false);
    }
  };

  return (
    <section className="hc-agent" aria-labelledby={`${inputId}-heading`}>
      <h3 id={`${inputId}-heading`} className="hc-agent-heading">
        {HEADING}
      </h3>
      <p className="hc-agent-lede">{LEDE}</p>

      <form className="hc-agent-form" onSubmit={handleSubmit}>
        <label className="hc-agent-label" htmlFor={inputId}>
          Describe your stay
        </label>
        <textarea
          id={inputId}
          className="hc-agent-input"
          rows={3}
          maxLength={500}
          value={text}
          placeholder={PLACEHOLDER}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
        />
        <div className="hc-agent-actions">
          <button type="submit" className="rk-btn hc-agent-btn">
            Prepare my booking
          </button>
          <span className="hc-agent-hint">Tip: press Ctrl or Cmd + Enter to submit.</span>
        </div>
      </form>

      <div className="hc-agent-status" role="status" aria-live="polite">
        {notice}
      </div>
      <div className="hc-sr-only" role="status" aria-live="polite">
        {plan ? describePlan(plan) : ''}
      </div>

      {plan ? (
        <div className="hc-agent-result">
          <SummaryCard plan={plan} />
          {currentUser ? null : (
            <p className="hc-agent-signin">You will be asked to sign in first, then you can confirm.</p>
          )}
          {error ? (
            <p className="hc-agent-error" role="alert">
              <CircleAlert size={20} aria-hidden="true" className="hc-agent-error-icon" />
              <span>{error}</span>
            </p>
          ) : null}
          <button
            type="button"
            className="rk-btn hc-agent-btn hc-agent-confirm"
            onClick={handleConfirm}
            disabled={pending}
          >
            {pending ? PENDING_LABEL : CONFIRM_LABEL}
          </button>
        </div>
      ) : null}
    </section>
  );
}
