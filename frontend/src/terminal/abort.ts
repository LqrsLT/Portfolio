// An aborted request is the terminal going away, not a failure worth printing.
export function isAbort(cause: unknown): boolean {
  return cause instanceof DOMException && cause.name === 'AbortError';
}
