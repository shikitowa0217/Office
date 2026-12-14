/** Collapse control characters and surrounding whitespace. */
export function cleanLine(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}

export function codePointLength(value: string): number {
  return [...value].length;
}
