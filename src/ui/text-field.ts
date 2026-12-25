/**
 * Tells whether the user can write in an element. There, copy, paste and undo are the ones of the browser.
 * @param element - Element with the focus.
 */
export function isTextField(element: EventTarget | null): boolean {
  if (element instanceof HTMLTextAreaElement) return true
  return element instanceof HTMLInputElement && !['checkbox', 'file'].includes(element.type)
}
