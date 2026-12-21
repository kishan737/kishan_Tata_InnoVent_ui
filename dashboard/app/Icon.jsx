// Small 16 px icons for the panel title strips and the tabs, drawn in one style: a 1 px dark
// outline with a flat fill, the way classic Windows engineering tools mark each window.
const O = "#3b3b3b";
const ICONS = {
  // a tree of three nodes
  assets: <><rect x="1.5" y="1.5" width="5" height="4" fill="#f4c542" stroke={O} /><rect x="8.5" y="6" width="6" height="3.5" fill="#6fa8dc" stroke={O} /><rect x="8.5" y="11" width="6" height="3.5" fill="#6fa8dc" stroke={O} /><path d="M4 5.5v6.5h4.5M4 7.75h4.5" fill="none" stroke={O} /></>,
  // a floor plan
  map: <><rect x="1.5" y="2.5" width="13" height="11" fill="#e8f1fb" stroke={O} /><path d="M1.5 8h7M8.5 2.5v6M8.5 11v2.5M11 8h3.5" fill="none" stroke={O} /><rect x="3" y="4" width="3" height="2.5" fill="#6fa8dc" /><rect x="10" y="9.5" width="3" height="2.5" fill="#e06666" /></>,
  // a warning sign: the verdict on a fault
  verdict: <><path d="M8 1.5l6.8 12.5H1.2z" fill="#f4c542" stroke={O} strokeLinejoin="round" /><path d="M8 6v4" stroke={O} strokeWidth="1.6" /><circle cx="8" cy="12" r="0.9" fill={O} /></>,
  // a green run arrow: the actions
  actions: <><circle cx="8" cy="8" r="6.5" fill="#57a64a" stroke={O} /><path d="M6.3 4.8v6.4L11.2 8z" fill="#fff" /></>,
  // a page of lines: the event log
  log: <><path d="M3 1.5h7l3 3v10H3z" fill="#fff" stroke={O} /><path d="M10 1.5v3h3" fill="none" stroke={O} /><path d="M5 7h6M5 9.2h6M5 11.4h4" stroke="#6fa8dc" strokeWidth="1.2" /></>,
  // a cursor on a box: the selected machine
  selected: <><rect x="1.5" y="1.5" width="10" height="9" fill="#e8f1fb" stroke={O} /><path d="M8 6.5l6.5 3-2.7 1 1.8 3.2-1.3.7-1.8-3.2-2 1.8z" fill="#fff" stroke={O} strokeLinejoin="round" /></>,
  // a gear: the causal engine
  engine: <><path d="M8 1.2l1.2 1.9 2.2-.6.4 2.2 2.1.9-.9 2.1 1.2 1.9-2 1-.3 2.3-2.3-.2-1.6 1.6-1.6-1.6-2.3.2-.3-2.3-2-1 1.2-1.9-.9-2.1 2.1-.9.4-2.2 2.2.6z" fill="#b4a7d6" stroke={O} strokeLinejoin="round" /><circle cx="8" cy="8.3" r="2.2" fill="#fff" stroke={O} /></>,
  // a PLC rack module
  fleet: <><rect x="2.5" y="1.5" width="11" height="13" fill="#d9d9d9" stroke={O} /><rect x="4.5" y="3.5" width="7" height="3" fill="#fff" stroke={O} /><circle cx="5.5" cy="9.5" r="1" fill="#57a64a" /><circle cx="8" cy="9.5" r="1" fill="#57a64a" /><circle cx="10.5" cy="9.5" r="1" fill="#e06666" /><path d="M5 12.5h6" stroke={O} /></>,
  // a label tag
  tags: <><path d="M1.5 3.5v4.6l6.9 6.9 6.1-6.1-6.9-6.9H3.5z" fill="#f9cb9c" stroke={O} strokeLinejoin="round" /><circle cx="4.8" cy="5" r="1.2" fill="#fff" stroke={O} /></>,
  // a line chart
  trends: <><rect x="1.5" y="1.5" width="13" height="13" fill="#fff" stroke={O} /><path d="M3 11.5l3-3.5 2.5 2 4.5-6" fill="none" stroke="#e06666" strokeWidth="1.4" /><path d="M3 13h10" stroke={O} /></>,
  // a server
  edge: <><rect x="2.5" y="1.5" width="11" height="5.5" fill="#cfe2f3" stroke={O} /><rect x="2.5" y="9" width="11" height="5.5" fill="#cfe2f3" stroke={O} /><circle cx="11" cy="4.2" r="0.9" fill="#57a64a" /><circle cx="11" cy="11.7" r="0.9" fill="#57a64a" /><path d="M4.5 4.2h4M4.5 11.7h4" stroke={O} /></>,
};

export default function Icon({ name }) {
  const g = ICONS[name];
  if (!g) return null;
  return <svg className="ico" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">{g}</svg>;
}
