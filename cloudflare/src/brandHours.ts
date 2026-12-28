/**
 * KAN-683. Chains whose shops close later than the default window of their
 * type (a shop: 19:00), so the app does not hide them while they are open.
 * Applied when places are served; no place data is rewritten. Only chains the
 * owner named: FNAC, "normally 22h".
 */
const LATE_CLOSING_BRANDS: ReadonlyMap<string, number> = new Map([['Fnac', 22 * 60]]);

/** The closing time to serve. A place with no window stays without one. */
export function servedCloseMin(brand: string | null, closeMin: number | null): number | null {
  const late = brand == null ? undefined : LATE_CLOSING_BRANDS.get(brand);
  return late == null || closeMin == null ? closeMin : Math.max(closeMin, late);
}
