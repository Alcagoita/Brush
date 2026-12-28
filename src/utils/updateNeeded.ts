/** KAN-682 — a call refused because this Brush is too old for it: 426 from the Worker, a marked error from the functions. */
export function isUpdateNeeded(error: unknown): boolean {
  const { status, details } = (error ?? {}) as { status?: unknown; details?: { updateNeeded?: unknown } | null };
  return status === 426 || details?.updateNeeded === true;
}
