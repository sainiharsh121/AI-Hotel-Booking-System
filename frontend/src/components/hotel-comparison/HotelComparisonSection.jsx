import { useState } from 'react';
import { COMPARISON_FIELDS, RAJMAHAL_DETAILS } from '../../data/gurgaonHotels.js';
import AgentBookingPanel from './AgentBookingPanel.jsx';
import ComparisonMatrix,{ LeadText } from './ComparisonMatrix.jsx';
import HotelSearchBox from './HotelSearchBox.jsx';
import './comparison.css';

const HEADING = 'Compare Rajmahal Residency with Any Gurgaon Hotel';
const LEDE =
  'Pick a hotel to see how it stacks up against Rajmahal Residency on seven things guests care about.';

function DefaultView() {
  return (
    <div className="hc-default">
      <h3 className="hc-subhead">What sets Rajmahal Residency apart</h3>
      <ul className="hc-strengths">
        {COMPARISON_FIELDS.map(({ key, label }) => (
          <li className="hc-strength" key={key}>
            <span className="hc-strength-label">{label}</span>
            <p className="hc-strength-text">
              <LeadText text={RAJMAHAL_DETAILS[key]} />
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function HotelComparisonSection({ rooms, currentUser, onRequireAuth, onConfirmBooking }) {
  const [selected, setSelected] = useState(null);

  return (
    <section className="hc-section" aria-labelledby="hc-section-heading">
      <div className="hc-section-inner">
        <header className="hc-banner">
          <h2 id="hc-section-heading" className="rk-h2 hc-heading">
            {HEADING}
          </h2>
          <p className="hc-lede">{LEDE}</p>
        </header>

        <div className="hc-search-wrap">
          <HotelSearchBox
            onSelect={setSelected}
            onClear={() => setSelected(null)}
            selectedName={selected?.hotel_name ?? null}
          />
        </div>

        <div className="hc-stage">{selected ? <ComparisonMatrix hotel={selected} /> : <DefaultView />}</div>

        <AgentBookingPanel
          rooms={rooms}
          currentUser={currentUser}
          onRequireAuth={onRequireAuth}
          onConfirmBooking={onConfirmBooking}
        />
      </div>
    </section>
  );
}
