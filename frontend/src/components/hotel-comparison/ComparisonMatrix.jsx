import { Check, CircleHelp, Dot, X } from 'lucide-react';
import {
  COMPARISON_FIELDS,
  NO_AI_AGENT,
  RAJMAHAL_DETAILS,
  UNCONFIRMED
} from '../../data/gurgaonHotels.js';
import { splitLead } from '../../lib/leadText.js';
import './comparison.css';

const FOOTNOTE = 'Details for this hotel have not been verified. Please confirm with the hotel.';

// Rajmahal copy: the lead phrase is bold for emphasis, the text itself is unchanged.
export function LeadText({ text }) {
  const { lead, sep, rest } = splitLead(text);
  if (lead === null) return text;
  return (
    <>
      <strong>{lead}</strong>
      {sep}
      {rest}
    </>
  );
}

// Only the two known sentinel values carry meaning; free text is never guessed.
function statusOf(value) {
  if (value === UNCONFIRMED) return 'unknown';
  if (value === NO_AI_AGENT || value.startsWith('Not Available')) return 'no';
  return 'neutral';
}

function StatusIcon({ status }) {
  if (status === 'yes') {
    return (
      <>
        <Check className="hc-status hc-status-yes" size={20} strokeWidth={2.5} aria-hidden="true" />
        <span className="hc-sr-only">Offered: </span>
      </>
    );
  }
  if (status === 'no') {
    return (
      <>
        <X className="hc-status hc-status-no" size={20} strokeWidth={2.5} aria-hidden="true" />
        <span className="hc-sr-only">Not available: </span>
      </>
    );
  }
  if (status === 'unknown') {
    return (
      <>
        <CircleHelp className="hc-status hc-status-unknown" size={20} aria-hidden="true" />
        <span className="hc-sr-only">Not confirmed: </span>
      </>
    );
  }
  return <Dot className="hc-status hc-status-neutral" size={20} strokeWidth={4} aria-hidden="true" />;
}

function Value({ text, status, emphasis = false }) {
  return (
    <div className="hc-value">
      <StatusIcon status={status} />
      <span className="hc-value-text">
        {emphasis ? <LeadText text={text} /> : text}
      </span>
    </div>
  );
}

// Two-column matrix. One <table> serves both layouts: under 700px the CSS turns each
// row into a stacked card, and explicit ARIA roles keep the table semantics intact.
export default function ComparisonMatrix({ hotel }) {
  const { details } = hotel;

  return (
    <div className="hc-matrix">
      <table className="hc-table" role="table">
        <caption className="hc-sr-only">
          Rajmahal Residency compared with {hotel.hotel_name} on seven features
        </caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader" className="hc-th hc-th-corner">
              <span className="hc-sr-only">Feature</span>
            </th>
            <th scope="col" role="columnheader" className="hc-th hc-th-rajmahal">
              <span className="hc-th-name">Rajmahal Residency</span>
              <span className="hc-badge">Our property</span>
            </th>
            <th scope="col" role="columnheader" className="hc-th hc-th-hotel">
              <span className="hc-th-name">{hotel.hotel_name}</span>
              {details.location_hub ? <span className="hc-th-hub">{details.location_hub}</span> : null}
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {COMPARISON_FIELDS.map(({ key, label }) => (
            <tr role="row" className="hc-row" key={key}>
              <th scope="row" role="rowheader" className="hc-row-label">
                {label}
              </th>
              <td role="cell" className="hc-cell hc-cell-rajmahal">
                <span className="hc-cell-who">
                  Rajmahal Residency
                  <span className="hc-badge hc-badge-inline">Our property</span>
                </span>
                <Value text={RAJMAHAL_DETAILS[key]} status="yes" emphasis />
              </td>
              <td role="cell" className="hc-cell hc-cell-hotel">
                <span className="hc-cell-who">
                  {hotel.hotel_name}
                </span>
                <Value text={details[key]} status={statusOf(details[key])} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {hotel.verified ? null : <p className="hc-footnote">{FOOTNOTE}</p>}
    </div>
  );
}
