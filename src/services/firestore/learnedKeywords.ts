/**
 * Learned POI keywords (KAN-196).
 *
 * Durable store for keyword→POI pairs confirmed by the on-device LLM or a user
 * POI edit, so the dictionary's learned layer survives a restart. One doc per
 * (normalized keyword + language). All reads/writes are scoped to /users/{uid}.
 */

import { getDocs, setDoc, doc, serverTimestamp } from '@react-native-firebase/firestore';
import { learnedKeywordSession, registerLearnedKeyword, learnedTypes, normalize, isSupportedLang, type SupportedLang, type PoiMatch } from '../poiInference';
import { learnedChoicesRef, learnedKeywordsRef, learnedKeywordId } from './refs';
import { reportHandledError } from '../crashlytics';

/** A persisted learned keyword→POI association. */
export interface LearnedKeyword {
  keyword: string;
  poi: PoiMatch;
  lang: SupportedLang;
  source: 'llm' | 'user';
}

/**
 * Persist one learned keyword→POI pair (idempotent upsert keyed by keyword+lang).
 * No-op when the keyword normalizes to empty.
 */
export async function persistLearnedKeyword(
  uid: string,
  entry: LearnedKeyword,
): Promise<void> {
  const key = normalize(entry.keyword);
  const poi = learnedTypes(entry.poi);
  if (!key || !poi.length) { return; }
  // Singletons stay readable by older importers. A separate collection also
  // protects alternatives from a queued legacy upsert for the same key.
  const collection = poi.length === 1 ? learnedKeywordsRef(uid) : learnedChoicesRef(uid);
  const ref = doc(collection, learnedKeywordId(entry.keyword, entry.lang));
  await setDoc(ref, {
    keyword: key,
    poi: poi.length === 1 ? poi[0] : poi,
    lang: entry.lang,
    source: entry.source,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Load all persisted learned keywords for `uid` into the in-memory learned
 * layer. Call on app start so LLM/user-confirmed keywords are available to the
 * rule map. Skips malformed docs; never throws on an individual bad entry.
 */
export async function loadLearnedKeywords(uid: string): Promise<void> {
  const session = learnedKeywordSession(uid);
  if (!session) { return; }
  // Apply choices last regardless of network order, so a legacy scalar
  // never replaces a saved set of alternatives when both documents exist.
  const results = await Promise.allSettled([
    getDocs(learnedKeywordsRef(uid)),
    getDocs(learnedChoicesRef(uid)),
  ]);
  if (session !== learnedKeywordSession(uid)) { return; }
  for (const result of results) {
    if (result.status === 'rejected') {
      reportHandledError('[learnedKeywords] read failed', result.reason);
      continue;
    }
    for (const d of result.value.docs) {
      const data = d.data() as Partial<LearnedKeyword>;
      if (typeof data.keyword !== 'string' || !data.poi || !isSupportedLang(data.lang)) { continue; }
      registerLearnedKeyword(data.keyword, data.poi, data.lang);
    }
  }
}
