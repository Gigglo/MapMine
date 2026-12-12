// Each subscription reports cumulative steps for one unpaused leg.
// Expo Android emits 1 on its initial sensor snapshot, even at rest.
export function stepDelta(previous: number, reading: number, elapsedMs: number, android: boolean) {
  const count = reading - (android ? 1 : 0);
  if (!Number.isSafeInteger(count) || count <= previous || !Number.isFinite(elapsedMs) ||
      elapsedMs < 0 || count > Math.floor(elapsedMs / 1000 * 5) + 2) return 0;
  return count - previous;
}
