// Splits "Lead phrase — rest" at the FIRST " — " only, so lead + sep + rest === text.
// Text with no separator returns lead: null and the whole string as rest.
export const LEAD_SEPARATOR = ' — ';

export function splitLead(text) {
  const at = text.indexOf(LEAD_SEPARATOR);
  if (at === -1) return { lead: null, sep: '', rest: text };
  return {
    lead: text.slice(0, at),
    sep: LEAD_SEPARATOR,
    rest: text.slice(at + LEAD_SEPARATOR.length)
  };
}
