/**
 * KAN-663. Shop kinds that cover other kinds: a women's clothing shop is a
 * clothing shop. The classifier stores the finer kind only, so the umbrella is
 * applied when places are searched and served; no place data is rewritten.
 */
export const STORE_KIND_GROUPS: Record<string, readonly string[]> = {
  clothing: ['clothing', 'womens_clothing', 'mens_clothing', 'childrens_clothing'],
  // KAN-691: the app offers one Music kind.
  music_and_dvd: ['music_and_dvd', 'vinyl_record'],
};

/**
 * The attributes as served: each umbrella kind a place belongs to is added just
 * before its first finer kind. Earlier kinds keep their place, because the app
 * stores only the first kind of a downloaded trip area.
 */
export function withUmbrellaKinds<T extends Record<string, string[]>>(attributes: T): T {
  const held = attributes.store_kind;
  if (!held) return attributes;
  const kinds = [...held];
  for (const [umbrella, covered] of Object.entries(STORE_KIND_GROUPS)) {
    const first = kinds.findIndex(kind => covered.includes(kind));
    if (first === -1 || kinds[first] === umbrella) continue;
    const already = kinds.indexOf(umbrella);
    if (already !== -1) kinds.splice(already, 1);
    kinds.splice(first, 0, umbrella);
  }
  return { ...attributes, store_kind: kinds };
}
