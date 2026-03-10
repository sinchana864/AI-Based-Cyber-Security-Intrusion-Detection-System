// Hacker mode message transformations
// NOTE: Automatic client-side transformation has been disabled.
// Messages should no longer be auto-modified when hacker mode is enabled.
export function transformMessage(
  originalMessage: string,
  hackerModeEnabled: boolean
): string {
  // Preserve original message by default. Any hacker-review/modification
  // should be performed explicitly through the hacker review UI/flow.
  return originalMessage;
}
