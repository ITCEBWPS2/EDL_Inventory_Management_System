/**
 * appointmentLetterConfig.js
 * Central configuration for the WPS-II Annual Inventory Survey Appointment Letter.
 */

export const DEFAULT_SENDER_ADDRESS = [
  'Office of the Director (WPS II)',
  'Electricity Distribution Lanka (Private) Limited',
  'No. 644,',
  'Sri Jayawardenapura Mawatha,',
  'Ethul Kotte.',
];

// Note: Reference sample had 'Manchanayaka'; default set to 'Eng. H.P.C.S. Manchanayake' as requested
export const DEFAULT_SENDER_NAME = 'Eng. H.P.C.S. Manchanayake';
export const DEFAULT_SENDER_DESIGNATION = 'Chief Engineer (Commercial)';
export const DEFAULT_SENDER_BRANCH = 'Western Province South II';

export const DEFAULT_FOOTER_TEXT = 'Tel: +94 11 288 0600     Fax: +94 11 288 0694     E-mail: cecomwps2@edl.lk';

export const TITLE_OPTIONS = ['', 'Mr.', 'Ms.', 'Eng.', 'Dr.'];

export const MEMBER_PARTICIPATION_NOTE =
  'As you have been appointed as a member of the survey board, to participate in that work with the other members on the scheduled date.';

/**
 * Format a Date object or date string to ordinal format: e.g. "27th November 2026"
 */
export function formatOrdinalDate(dateInput) {
  if (!dateInput) return '';
  if (typeof dateInput === 'string' && /[a-zA-Z]/.test(dateInput)) {
    return dateInput;
  }
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const day = d.getDate();
  const suffix = (day === 1 || day === 21 || day === 31) ? 'st'
    : (day === 2 || day === 22) ? 'nd'
    : (day === 3 || day === 23) ? 'rd' : 'th';

  return `${day}${suffix} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Default deadline 1 month from today in YYYY-MM-DD format
 */
export function defaultDeadlineISO() {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Standard default instructions list
 */
export function buildDefaultInstructions(deadlineStr) {
  const dl = deadlineStr || defaultDeadlineISO();
  return [
    'At the inventory survey, an inventory register should be available at all units, and all the items in it should be verified.',
    'Any items that are not in the inventory register should be recorded.',
    'After the inventory items are verified, labels should be affixed to those items.',
    `A report on the condition of those inventory items should be prepared and forwarded to the Director (WPS II) Branch on or before ${dl}.`,
  ];
}

/**
 * Standard default copies list for a given single location and members
 */
export function buildDefaultCopies(locationName, members = []) {
  const loc = locationName || 'this unit';
  const m2 = members[1]?.name ? `${members[1].name} - ${members[1].designation || 'Member'}` : 'Member 2 - Designation';
  const m3 = members[2]?.name ? `${members[2].name} - ${members[2].designation || 'Member'}` : 'Member 3 - Designation';

  return [
    `Head of ${loc} - To make the necessary arrangements for the inventory survey of ${loc}.`,
    m2,
    m3,
    MEMBER_PARTICIPATION_NOTE,
    'Provincial Accountant (Expenditure) - For information and necessary action.',
    'To file',
  ];
}
