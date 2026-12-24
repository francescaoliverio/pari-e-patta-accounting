/*
 * Attributes to spread on the element around some buttons: Tab stops once in the group, and the arrows move inside it.
 * A browser that does not know them stops at every button.
 */

/** Buttons in a line. */
export const FOCUS_LINE = { focusgroup: 'toolbar' }

/** Buttons one above the other. */
export const FOCUS_COLUMN = { focusgroup: 'toolbar block' }

/** Where Tab enters the group the first time. */
export const FOCUS_START = { focusgroupstart: '' }

/** Field to write in, inside a group: without this, Tab would skip it. */
export const FOCUS_APART = { focusgroup: 'none' }
