/**
 * Prepares a text to be compared: no difference between uppercase and lowercase, or between one space and many.
 * @param text - Text from a file or from the user.
 */
export function normalizeText(text: string): string {
  return text.toLowerCase().normalize().replaceAll(/\s+/g, ' ').trim()
}
