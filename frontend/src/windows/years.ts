// An ongoing project has no end year, a one-year project shows a single year.
export function yearRange(start: number | null, end: number | null): string {
  if (start === null) {
    return end === null ? '' : String(end);
  }
  if (end === null) {
    return `${start}-`;
  }
  return start === end ? String(start) : `${start}-${end}`;
}
