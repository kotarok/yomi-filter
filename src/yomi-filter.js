/**
 * yomi-filter.js
 *
 * YomiFilter — Japanese-aware incremental search filter library.
 *
 * ローマ字入力の途中でも日本語テキストにマッチするフィルタリングライブラリ。
 * 例: "tok" → 東京都, "osaka" → 大阪府, "to" → 東京都・栃木県・鳥取県
 *
 * Usage:
 *   // HTML: <script src="yomi-filter.js"></script>  (works with file://)
 *   // Node: const { YomiFilter } = require('./yomi-filter.js');
 *
 *   const filter = new YomiFilter();
 *   const results = filter.filter(items, query, item => ({
 *     label: item.name,
 *     reading: item.kana,
 *   }));
 */

// ---------------------------------------------------------------------------
// Romaji → Hiragana conversion table
// Entries are processed longest-first for greedy matching.
// ---------------------------------------------------------------------------
const ROMAJI_TABLE = [
  // 3-character sequences (must come before 2-char)
  ['sha', 'しゃ'], ['shi', 'し'], ['shu', 'しゅ'], ['she', 'しぇ'], ['sho', 'しょ'],
  ['chi', 'ち'],   ['cha', 'ちゃ'], ['chu', 'ちゅ'], ['che', 'ちぇ'], ['cho', 'ちょ'],
  ['tsu', 'つ'],
  ['tya', 'ちゃ'], ['tyi', 'ちぃ'], ['tyu', 'ちゅ'], ['tye', 'ちぇ'], ['tyo', 'ちょ'],
  ['sya', 'しゃ'], ['syi', 'しぃ'], ['syu', 'しゅ'], ['sye', 'しぇ'], ['syo', 'しょ'],
  ['zya', 'じゃ'], ['zyi', 'じぃ'], ['zyu', 'じゅ'], ['zye', 'じぇ'], ['zyo', 'じょ'],
  ['dya', 'ぢゃ'], ['dyi', 'ぢぃ'], ['dyu', 'ぢゅ'], ['dye', 'ぢぇ'], ['dyo', 'ぢょ'],
  ['dzu', 'づ'],   ['dzi', 'ぢ'],
  ['kya', 'きゃ'], ['kyi', 'きぃ'], ['kyu', 'きゅ'], ['kye', 'きぇ'], ['kyo', 'きょ'],
  ['gya', 'ぎゃ'], ['gyi', 'ぎぃ'], ['gyu', 'ぎゅ'], ['gye', 'ぎぇ'], ['gyo', 'ぎょ'],
  ['nya', 'にゃ'], ['nyi', 'にぃ'], ['nyu', 'にゅ'], ['nye', 'にぇ'], ['nyo', 'にょ'],
  ['hya', 'ひゃ'], ['hyi', 'ひぃ'], ['hyu', 'ひゅ'], ['hye', 'ひぇ'], ['hyo', 'ひょ'],
  ['mya', 'みゃ'], ['myi', 'みぃ'], ['myu', 'みゅ'], ['mye', 'みぇ'], ['myo', 'みょ'],
  ['rya', 'りゃ'], ['ryi', 'りぃ'], ['ryu', 'りゅ'], ['rye', 'りぇ'], ['ryo', 'りょ'],
  ['bya', 'びゃ'], ['byi', 'びぃ'], ['byu', 'びゅ'], ['bye', 'びぇ'], ['byo', 'びょ'],
  ['pya', 'ぴゃ'], ['pyi', 'ぴぃ'], ['pyu', 'ぴゅ'], ['pye', 'ぴぇ'], ['pyo', 'ぴょ'],
  ['whi', 'うぃ'], ['whe', 'うぇ'],
  ['tsi', 'つぃ'],

  // x-method / l-method: small kana (4-char must come before 3-char)
  // 4-char
  ['xtsu', 'っ'], ['ltsu', 'っ'],
  // 3-char: explicit っ
  ['xtu', 'っ'], ['ltu', 'っ'],
  // 3-char: small contracted kana (ゃゅょ)
  ['xya', 'ゃ'], ['xyu', 'ゅ'], ['xyo', 'ょ'],
  ['lya', 'ゃ'], ['lyu', 'ゅ'], ['lyo', 'ょ'],
  // 3-char: small ゎ
  ['xwa', 'ゎ'], ['lwa', 'ゎ'],

  // 2-character sequences
  ['ka', 'か'], ['ki', 'き'], ['ku', 'く'], ['ke', 'け'], ['ko', 'こ'],
  ['ga', 'が'], ['gi', 'ぎ'], ['gu', 'ぐ'], ['ge', 'げ'], ['go', 'ご'],
  ['sa', 'さ'], ['si', 'し'], ['su', 'す'], ['se', 'せ'], ['so', 'そ'],
  ['za', 'ざ'], ['zi', 'じ'], ['zu', 'ず'], ['ze', 'ぜ'], ['zo', 'ぞ'],
  ['ta', 'た'], ['ti', 'ち'], ['tu', 'つ'], ['te', 'て'], ['to', 'と'],
  ['da', 'だ'], ['di', 'ぢ'], ['du', 'づ'], ['de', 'で'], ['do', 'ど'],
  ['na', 'な'], ['ni', 'に'], ['nu', 'ぬ'], ['ne', 'ね'], ['no', 'の'],
  ['ha', 'は'], ['hi', 'ひ'], ['fu', 'ふ'], ['hu', 'ふ'], ['he', 'へ'], ['ho', 'ほ'],
  ['ba', 'ば'], ['bi', 'び'], ['bu', 'ぶ'], ['be', 'べ'], ['bo', 'ぼ'],
  ['pa', 'ぱ'], ['pi', 'ぴ'], ['pu', 'ぷ'], ['pe', 'ぺ'], ['po', 'ぽ'],
  ['ma', 'ま'], ['mi', 'み'], ['mu', 'む'], ['me', 'め'], ['mo', 'も'],
  ['ya', 'や'], ['yu', 'ゆ'], ['yo', 'よ'],
  ['ra', 'ら'], ['ri', 'り'], ['ru', 'る'], ['re', 'れ'], ['ro', 'ろ'],
  ['wa', 'わ'], ['wi', 'ゐ'], ['we', 'ゑ'], ['wo', 'を'],
  ['ja', 'じゃ'], ['ji', 'じ'], ['ju', 'じゅ'], ['je', 'じぇ'], ['jo', 'じょ'],
  ['fa', 'ふぁ'], ['fi', 'ふぃ'], ['fe', 'ふぇ'], ['fo', 'ふぉ'],
  ['va', 'ゔぁ'], ['vi', 'ゔぃ'], ['vu', 'ゔ'], ['ve', 'ゔぇ'], ['vo', 'ゔぉ'],
  ['nn', 'ん'],
  ['xn', 'ん'], ['ln', 'ん'],
  // x/l: small vowels (ぁぃぅぇぉ)
  ['xa', 'ぁ'], ['xi', 'ぃ'], ['xu', 'ぅ'], ['xe', 'ぇ'], ['xo', 'ぉ'],
  ['la', 'ぁ'], ['li', 'ぃ'], ['lu', 'ぅ'], ['le', 'ぇ'], ['lo', 'ぉ'],

  // 1-character vowels (last resort)
  ['a', 'あ'], ['i', 'い'], ['u', 'う'], ['e', 'え'], ['o', 'お'],

  // Hyphen as long-vowel mark (so "ma-" → "まー", "ke-ki" → "けーき")
  ['-', 'ー'],
];

// Build lookup Map (processed longest-first during conversion via explicit length loop)
const R2H = new Map(ROMAJI_TABLE);

// Consonants that can be doubled to produce っ (e.g. kk→っk, tt→っt).
// 'x' and 'l' are excluded: they are small-kana prefixes (xtu→っ, la→ぁ…),
// not geminate-consonant starters, so "xx"/"ll" should not generate っ.
const DOUBLING_CONSONANTS = new Set('bcdfghjkmnpqrstvwyz'.split(''));

// ---------------------------------------------------------------------------
// Hiragana → Romaji conversion tables
// ---------------------------------------------------------------------------

// Digraph (2-kana compound) → romaji, checked before single-kana
const COMPOUND_H2R = new Map([
  ['きゃ', 'kya'], ['きぃ', 'kyi'], ['きゅ', 'kyu'], ['きぇ', 'kye'], ['きょ', 'kyo'],
  ['ぎゃ', 'gya'], ['ぎぃ', 'gyi'], ['ぎゅ', 'gyu'], ['ぎぇ', 'gye'], ['ぎょ', 'gyo'],
  ['しゃ', 'sha'], ['しぃ', 'shi'], ['しゅ', 'shu'], ['しぇ', 'she'], ['しょ', 'sho'],
  ['じゃ', 'ja'],  ['じぃ', 'ji'],  ['じゅ', 'ju'],  ['じぇ', 'je'],  ['じょ', 'jo'],
  ['ちゃ', 'cha'], ['ちぃ', 'chi'], ['ちゅ', 'chu'], ['ちぇ', 'che'], ['ちょ', 'cho'],
  ['ぢゃ', 'ja'],  ['ぢぃ', 'ji'],  ['ぢゅ', 'ju'],  ['ぢぇ', 'je'],  ['ぢょ', 'jo'],
  ['にゃ', 'nya'], ['にぃ', 'nyi'], ['にゅ', 'nyu'], ['にぇ', 'nye'], ['にょ', 'nyo'],
  ['ひゃ', 'hya'], ['ひぃ', 'hyi'], ['ひゅ', 'hyu'], ['ひぇ', 'hye'], ['ひょ', 'hyo'],
  ['みゃ', 'mya'], ['みぃ', 'myi'], ['みゅ', 'myu'], ['みぇ', 'mye'], ['みょ', 'myo'],
  ['りゃ', 'rya'], ['りぃ', 'ryi'], ['りゅ', 'ryu'], ['りぇ', 'rye'], ['りょ', 'ryo'],
  ['びゃ', 'bya'], ['びぃ', 'byi'], ['びゅ', 'byu'], ['びぇ', 'bye'], ['びょ', 'byo'],
  ['ぴゃ', 'pya'], ['ぴぃ', 'pyi'], ['ぴゅ', 'pyu'], ['ぴぇ', 'pye'], ['ぴょ', 'pyo'],
  ['つぁ', 'tsa'], ['つぃ', 'tsi'], ['つぇ', 'tse'], ['つぉ', 'tso'],
  ['ふぁ', 'fa'],  ['ふぃ', 'fi'],  ['ふぇ', 'fe'],  ['ふぉ', 'fo'],
]);

// Single kana → romaji
const SINGLE_H2R = new Map([
  ['あ', 'a'],  ['い', 'i'],  ['う', 'u'],  ['え', 'e'],  ['お', 'o'],
  ['か', 'ka'], ['き', 'ki'], ['く', 'ku'], ['け', 'ke'], ['こ', 'ko'],
  ['が', 'ga'], ['ぎ', 'gi'], ['ぐ', 'gu'], ['げ', 'ge'], ['ご', 'go'],
  ['さ', 'sa'], ['し', 'shi'],['す', 'su'], ['せ', 'se'], ['そ', 'so'],
  ['ざ', 'za'], ['じ', 'ji'], ['ず', 'zu'], ['ぜ', 'ze'], ['ぞ', 'zo'],
  ['た', 'ta'], ['ち', 'chi'],['つ', 'tsu'],['て', 'te'], ['と', 'to'],
  ['だ', 'da'], ['ぢ', 'ji'], ['づ', 'zu'], ['で', 'de'], ['ど', 'do'],
  ['な', 'na'], ['に', 'ni'], ['ぬ', 'nu'], ['ね', 'ne'], ['の', 'no'],
  ['は', 'ha'], ['ひ', 'hi'], ['ふ', 'fu'], ['へ', 'he'], ['ほ', 'ho'],
  ['ば', 'ba'], ['び', 'bi'], ['ぶ', 'bu'], ['べ', 'be'], ['ぼ', 'bo'],
  ['ぱ', 'pa'], ['ぴ', 'pi'], ['ぷ', 'pu'], ['ぺ', 'pe'], ['ぽ', 'po'],
  ['ま', 'ma'], ['み', 'mi'], ['む', 'mu'], ['め', 'me'], ['も', 'mo'],
  ['や', 'ya'], ['ゆ', 'yu'], ['よ', 'yo'],
  ['ら', 'ra'], ['り', 'ri'], ['る', 'ru'], ['れ', 're'], ['ろ', 'ro'],
  ['わ', 'wa'], ['ゐ', 'i'],  ['ゑ', 'e'],  ['を', 'o'],
  ['ん', 'n'],
  ['っ', ''],   // handled specially
  ['ー', ''],   // long vowel mark (ignored in simplified form)
  // Small kana (standalone)
  ['ぁ', 'a'],  ['ぃ', 'i'],  ['ぅ', 'u'],  ['ぇ', 'e'],  ['ぉ', 'o'],
  ['ゃ', 'ya'], ['ゅ', 'yu'], ['ょ', 'yo'],
  // Voiced iteration marks etc.
  ['ゔ', 'vu'],
]);

// ---------------------------------------------------------------------------
// Kana normalization helper
// ---------------------------------------------------------------------------

/**
 * Convert katakana (U+30A1–U+30F6) to hiragana in-place.
 * Used to make kana comparisons script-agnostic.
 * @param {string} str
 * @returns {string}
 */
function toHiragana(str) {
  return str.replace(/[\u30A1-\u30F6]/g, ch =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

// Precompute: hiragana → its terminal vowel kana (あ/い/う/え/お).
// Used by resolveChoonpu to expand ー into the correct repeated vowel.
const _VOWEL_OF = (() => {
  const rv2h = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' };
  const m = new Map();
  for (const [h, r] of SINGLE_H2R) {
    if (!r) continue;
    const tv = [...r].reverse().find(c => 'aeiou'.includes(c));
    if (tv) m.set(h, rv2h[tv]);
  }
  return m;
})();

/**
 * Expand long-vowel marks (ー) into the appropriate repeated vowel kana.
 * e.g. "まーけ" → "まあけ", "けーき" → "けえき".
 * @param {string} kana - Hiragana/katakana string (katakana should be
 *   pre-normalised to hiragana via toHiragana before calling).
 * @returns {string}
 */
function resolveChoonpu(kana) {
  let lastVowel = 'う'; // reasonable fallback
  return [...kana].map(ch => {
    if (ch === 'ー') return lastVowel;
    const v = _VOWEL_OF.get(ch);
    if (v) lastVowel = v;
    return ch;
  }).join('');
}

/**
 * Full kana normalisation for comparison: katakana → hiragana, then ー → vowel.
 * @param {string} str
 * @returns {string}
 */
function normalizeKana(str) {
  return resolveChoonpu(toHiragana(str));
}

/**
 * Normalize a string for text matching:
 * - Full-width ASCII (！..～, U+FF01–U+FF5E) → half-width equivalent
 * - Remove all whitespace (space, tab, ideographic space U+3000, etc.)
 * - Lowercase
 *
 * Applied to both query and label/reading before comparison so that:
 *   - "田中 太郎" matches "田中太郎" (spaces ignored)
 *   - "ＡＢＣ" matches "ABC" (full-width alphanumerics normalized)
 *   - "（株）" matches "(株)" (full-width symbols normalized)
 *
 * @param {string} str
 * @returns {string}
 */
function normalizeForMatch(str) {
  return str
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[\s\u3000]+/g, '')
    .toLowerCase();
}

// Small kana set (used to detect digraphs)
const SMALL_KANA = new Set([
  'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'ゃ', 'ゅ', 'ょ',
  'ァ', 'ィ', 'ゥ', 'ェ', 'ォ', 'ャ', 'ュ', 'ョ',
]);

// ---------------------------------------------------------------------------
// Core conversion functions
// ---------------------------------------------------------------------------

/**
 * Convert a romaji string to hiragana.
 *
 * - Greedy: tries longest match first (3 → 2 → 1 char)
 * - Double consonants (kk, ss, tt …) → っ + consonant
 * - 'n' before a consonant (not n/y) or at non-word-boundary → ん
 * - Partial / unconvertible suffix is returned as-is (latin chars preserved)
 *
 * @param {string} romaji
 * @param {Object} [opts]
 * @param {boolean} [opts.partial=false]
 *   When true, a trailing 'n' that would normally become ん is left as the
 *   ASCII letter 'n' so callers can treat it as an incomplete romaji prefix.
 * @returns {string}
 */
function romajiToHiragana(romaji, { partial = false } = {}) {
  if (!romaji) return '';
  // Normalize full-width ASCII letters (ａ-ｚ / Ａ-Ｚ, U+FF01–U+FF5E) to
  // their half-width equivalents before any further processing.  This handles
  // Japanese IME behaviour where unconverted romaji keystrokes are shown as
  // full-width characters (e.g. "ほっｋ" while the user is mid-syllable).
  const s = romaji
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .toLowerCase();
  let result = '';
  let i = 0;

  while (i < s.length) {
    // ── double-consonant → っ ──────────────────────────────────────────────
    if (
      i + 1 < s.length &&
      s[i] === s[i + 1] &&
      DOUBLING_CONSONANTS.has(s[i]) &&
      s[i] !== 'n'
    ) {
      result += 'っ';
      i++; // consume one of the doubled chars; next iteration handles the rest
      continue;
    }

    // ── 'n' → ん ──────────────────────────────────────────────────────────
    if (s[i] === 'n') {
      const next = s[i + 1];
      // ん when: end of string (unless partial mode), or before a
      // non-vowel/non-n/non-y consonant
      if (
        next === undefined ||
        (next !== 'a' && next !== 'i' && next !== 'u' && next !== 'e' &&
         next !== 'o' && next !== 'n' && next !== 'y')
      ) {
        if (next === undefined && partial) {
          // In partial mode keep trailing 'n' as ASCII so it can be expanded
          // into na/ni/nu/ne/no/… candidates by queryToKanaCandidates.
          result += 'n';
        } else {
          result += 'ん';
        }
        i++;
        continue;
      }
    }

    // ── greedy kana match (4 → 3 → 2 → 1) ───────────────────────────────
    // 4-char needed for xtsu / ltsu → っ
    let matched = false;
    for (const len of [4, 3, 2, 1]) {
      const chunk = s.slice(i, i + len);
      if (chunk.length === len && R2H.has(chunk)) {
        result += R2H.get(chunk);
        i += len;
        matched = true;
        break;
      }
    }

    if (!matched) {
      result += s[i]; // keep unconvertible chars as-is
      i++;
    }
  }

  return result;
}

/**
 * Return every kana string that can be produced by completing `prefix` as a
 * full romaji entry.  E.g. "n" → ["な","に","ぬ","ね","の","にゃ",…,"ん"],
 * "ky" → ["きゃ","きぃ","きゅ","きぇ","きょ"].
 *
 * @param {string} prefix - Partial romaji (lower-case ASCII)
 * @returns {string[]}
 */
function expandRomajiPrefix(prefix) {
  const seen = new Set();
  for (const [rom, kana] of ROMAJI_TABLE) {
    if (rom.startsWith(prefix) && !seen.has(kana)) {
      seen.add(kana);
    }
  }
  return [...seen];
}

/**
 * Convert a query that may contain a mix of kana and romaji into an array of
 * candidate hiragana strings to test against a kana reading.
 *
 * Handles three patterns:
 *   1. Pure kana  ("かな")         → ["かな"]
 *   2. Pure romaji ("kan")          → ["かな","かに",…]  (trailing 'n' expanded)
 *   3. Mixed      ("かn", "かna")   → ["かな","かに",…] / ["かな"]
 *
 * Non-terminal romaji segments (e.g. the "ka" in "kana") are fully converted.
 * Only the *trailing* incomplete part is expanded into candidates.
 *
 * @param {string} query
 * @returns {string[]}
 */
function queryToKanaCandidates(query) {
  if (!query) return [''];

  const q = query.toLowerCase();

  // Run romajiToHiragana in partial mode so trailing 'n' stays as ASCII 'n'.
  const converted = romajiToHiragana(q, { partial: true });

  // Find any trailing run of ASCII letters left unconverted.
  const trailingMatch = converted.match(/[a-z]+$/);
  if (!trailingMatch) {
    // Fully converted — single candidate.
    return [converted];
  }

  const trailingRomaji = trailingMatch[0];
  const kanaPrefix     = converted.slice(0, converted.length - trailingRomaji.length);
  const completions    = expandRomajiPrefix(trailingRomaji);

  if (completions.length === 0) {
    // No known completions — use as-is (will likely not match, but don't drop).
    return [converted];
  }

  const candidates = completions.map(c => kanaPrefix + c);

  // 促音 (っ) expansion ─────────────────────────────────────────────────────
  // A single trailing consonant (e.g. "t" in "とt") could be the *first* letter
  // of a doubled pair (tt → っ+t).  Add っ-prefixed variants so that, e.g.,
  // "とt" also produces "とっと…" and matches 鳥取 alongside 栃木.
  //
  // Skip this when kanaPrefix already ends with っ: that means the doubling was
  // already applied during conversion ("とtt" → "とっt") and a second っ would
  // be wrong.
  if (
    trailingRomaji.length === 1 &&
    trailingRomaji !== 'n' &&
    DOUBLING_CONSONANTS.has(trailingRomaji) &&
    kanaPrefix.slice(-1) !== 'っ'
  ) {
    for (const c of completions) {
      candidates.push(kanaPrefix + 'っ' + c);
    }
  }

  return candidates;
}

/**
 * Convert a hiragana/katakana string to simplified romaji.
 *
 * "Simplified" means long-vowel sequences are contracted
 * (ou → o, oo → o, uu → u) to match common internet romanization
 * such as "tokyo" for 東京 (とうきょう).
 *
 * @param {string} kana
 * @returns {string}
 */
function kanaToRomaji(kana) {
  if (!kana) return '';

  // Normalize full-width katakana → hiragana
  const hira = kana.replace(/[\u30A1-\u30F6]/g, ch =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );

  const chars = [...hira]; // spread for correct Unicode iteration
  let result = '';
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i];

    // ── っ → double next consonant ──────────────────────────────────────
    if (ch === 'っ') {
      if (i + 1 < chars.length) {
        // peek at next kana's romaji to get the consonant to double
        const nextCh = chars[i + 1];
        const nextCompound =
          i + 2 < chars.length && SMALL_KANA.has(chars[i + 2])
            ? nextCh + chars[i + 2]
            : null;
        const nextRomaji =
          (nextCompound && COMPOUND_H2R.get(nextCompound)) ||
          SINGLE_H2R.get(nextCh) ||
          '';
        if (nextRomaji && nextRomaji[0] && !'aeiou'.includes(nextRomaji[0])) {
          result += nextRomaji[0]; // doubled consonant prefix
        }
      }
      i++;
      continue;
    }

    // ── compound digraph (e.g. きょ) ────────────────────────────────────
    if (i + 1 < chars.length && SMALL_KANA.has(chars[i + 1])) {
      const compound = ch + chars[i + 1];
      const r = COMPOUND_H2R.get(compound);
      if (r !== undefined) {
        result += r;
        i += 2;
        continue;
      }
    }

    // ── single kana ─────────────────────────────────────────────────────
    const r = SINGLE_H2R.get(ch);
    if (r !== undefined) {
      result += r;
    } else {
      result += ch; // unknown — keep as-is
    }
    i++;
  }

  // Contract long vowels to match common romanization (e.g., toukyou → tokyo)
  result = result
    .replace(/ou/g, 'o')
    .replace(/oo/g, 'o')
    .replace(/uu/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/ii/g, 'i')
    .replace(/ee/g, 'e');

  return result;
}

// ---------------------------------------------------------------------------
// YomiFilter class
// ---------------------------------------------------------------------------

/**
 * @typedef {Object} MatchResult
 * @property {boolean} matched - Whether the item matches
 * @property {'label'|'reading'|'kana_query'|'romaji_reading'|null} matchType
 *   - 'label'         : direct substring match in label
 *   - 'reading'       : direct substring match in kana reading
 *   - 'kana_query'    : romaji input was converted to kana and matched reading
 *   - 'romaji_reading': kana reading was converted to romaji and matched query
 */

class YomiFilter {
  /**
   * Test whether a single item matches the query.
   * Returns a MatchResult with the match type for optional highlighting.
   *
   * @param {string} label   - Display string (e.g. "東京都")
   * @param {string} reading - Kana reading  (e.g. "とうきょうと")
   * @param {string} query   - User query    (romaji or Japanese)
   * @returns {MatchResult}
   */
  matchDetail(label, reading, query) {
    if (!query) return { matched: true, matchType: null };

    // Quoted query ("...") → literal mode: only direct label match (path 1).
    // Skips reading lookup and all romaji↔kana conversion paths so that e.g.
    // `"AI"` does not match 愛/開/大 via kana conversion.
    const quoted = query.startsWith('"') && query.endsWith('"') && query.length > 2;
    const rawQuery = quoted ? query.slice(1, -1) : query;
    if (quoted && !rawQuery) return { matched: true, matchType: null };

    const q  = normalizeForMatch(rawQuery); // full-width→half-width, spaces stripped, lowercase
    const qH = toHiragana(q);              // katakana in query → hiragana
    const qN = normalizeKana(q);           // + ー resolved (e.g. "まー" → "まあ")

    const labelL  = normalizeForMatch(label);    // full-width→half-width, spaces stripped
    const labelN  = normalizeKana(labelL);        // katakana→hiragana + ー resolved
    const readingL  = normalizeForMatch(reading); // full-width→half-width, spaces stripped
    const readingN  = normalizeKana(readingL);    // ー in stored reading resolved

    // 1. Direct substring in label (works for kanji / kana / romaji labels).
    //    labelN / qN comparison handles: katakana↔hiragana AND long-vowel marks
    //    (e.g. "カナガワ" or "まーけ" queries find katakana/long-vowel labels).
    if (labelL.includes(q) || labelN.includes(qN)) {
      return { matched: true, matchType: 'label' };
    }

    // Quoted mode stops here — no reading lookup or conversion-based paths.
    if (quoted) return { matched: false, matchType: null };

    // 2. Direct substring in kana reading.
    //    readingN has ー expanded, qN has long-vowel marks expanded, so
    //    e.g. query "ma-" → qN "まあ" matches reading "まあけてぃんぐ".
    if (readingL.includes(q) || readingN.includes(qN)) {
      return { matched: true, matchType: 'reading' };
    }

    // Pre-compute kana candidates once; used by paths 3 and 4.
    // queryToKanaCandidates handles romaji→kana conversion (including "ma-"→"まー"),
    // and normalizeKana then resolves ー (e.g. "まー"→"まあ") for comparison.
    const kanaCandidates = queryToKanaCandidates(qH);

    // 3. Romaji/kana query → kana candidates → match against label.
    //    Catches e.g. "ma-" matching "マーケティング" appearing in sub text that
    //    was merged into the label string by the caller's accessor.
    for (const kanaQuery of kanaCandidates) {
      const kanaQueryN = normalizeKana(kanaQuery);
      if (kanaQueryN && labelN.includes(kanaQueryN)) {
        return { matched: true, matchType: 'label' };
      }
    }

    // 4. Romaji/kana query → kana candidates → match against reading.
    //    Each candidate is normalised (resolveChoonpu) before matching so
    //    that "ma-" → candidate "まー" → resolved "まあ" → matches reading.
    for (const kanaQuery of kanaCandidates) {
      const kanaQueryN = normalizeKana(kanaQuery);
      if (kanaQueryN && readingN.includes(kanaQueryN)) {
        return { matched: true, matchType: 'kana_query', kanaQuery };
      }
    }

    // 4. Convert kana reading → simplified romaji → match query against it
    const romajiReading = kanaToRomaji(reading);
    if (romajiReading.includes(q)) {
      return { matched: true, matchType: 'romaji_reading', romajiReading };
    }

    return { matched: false, matchType: null };
  }

  /**
   * Convenience boolean matcher.
   *
   * @param {string} label
   * @param {string} reading
   * @param {string} query
   * @returns {boolean}
   */
  match(label, reading, query) {
    return this.matchDetail(label, reading, query).matched;
  }

  /**
   * Filter an array of items.
   *
   * @param {Array}    items    - Source array
   * @param {string}   query    - User query
   * @param {Function} accessor - `(item) => { label, reading }` extractor
   *                              Defaults to treating item as a plain string.
   * @returns {Array} Filtered items (same references, original order preserved)
   */
  filter(items, query, accessor = item => ({ label: String(item), reading: '' })) {
    if (!query) return items;
    return items.filter(item => {
      const { label = '', reading = '' } = accessor(item);
      return this.match(label, reading, query);
    });
  }

  /**
   * Filter with match metadata attached to each result.
   *
   * @param {Array}    items
   * @param {string}   query
   * @param {Function} accessor
   * @returns {{ item: any, result: MatchResult }[]}
   */
  filterWithDetail(items, query, accessor = item => ({ label: String(item), reading: '' })) {
    if (!query) {
      return items.map(item => ({ item, result: { matched: true, matchType: null } }));
    }
    return items
      .map(item => {
        const { label = '', reading = '' } = accessor(item);
        const result = this.matchDetail(label, reading, query);
        return { item, result };
      })
      .filter(({ result }) => result.matched);
  }

  // ---------------------------------------------------------------------------
  // DOM mode
  // ---------------------------------------------------------------------------

  /**
   * Create an accessor function that extracts label/reading from a DOM Element.
   * Useful for passing to filter() / filterWithDetail() when items are Elements.
   *
   * @param {object} [options]
   * @param {string} [options.labelSelector]         - Child selector for label text.
   *                                                   Default: full el.textContent.
   * @param {string} [options.readingSelector]       - Child selector for reading text.
   * @param {string} [options.readingAttr='data-reading'] - Attribute name on the item
   *                                                         element for inline reading.
   * @returns {(el: Element) => { label: string, reading: string }}
   */
  static domAccessor({
    labelSelector   = null,
    readingSelector = null,
    readingAttr     = 'data-reading',
  } = {}) {
    return el => {
      const label = labelSelector
        ? (el.querySelector(labelSelector)?.textContent.trim() ?? el.textContent.trim())
        : el.textContent.trim();

      let reading = '';
      if (readingSelector) reading = el.querySelector(readingSelector)?.textContent.trim() ?? '';
      if (!reading && readingAttr) reading = el.getAttribute(readingAttr)?.trim() ?? '';
      return { label, reading };
    };
  }

  /**
   * Connect a search <input> to an existing DOM list/table so that items are
   * shown or hidden live as the user types. Readings missing from the markup are
   * fetched asynchronously via the optional `fetchReading` callback.
   *
   * @param {HTMLElement|string} inputEl      - Search input element or CSS selector.
   * @param {HTMLElement|string} container    - Container element or CSS selector.
   * @param {string}             itemSelector - CSS selector for individual items
   *                                           (evaluated relative to container).
   * @param {object}  [options]
   * @param {string}  [options.labelSelector]       - Child selector for label text.
   *                                                  Default: full item textContent.
   * @param {string}  [options.readingSelector]      - Child selector for reading.
   * @param {string}  [options.readingAttr='data-reading'] - Attribute name for inline
   *                                                          reading.
   * @param {Function}[options.fetchReading]         - async (labelText) => string|null
   *                                                  Called for items with no reading.
   * @param {Function}[options.onVisibilityChange]   - (el, visible, result) => void
   *                                                  Default: toggles el.hidden.
   * @param {Function}[options.onFilter]             - (visibleCount, totalCount) => void
   *                                                  Called after each filter pass.
   * @returns {{ disconnect(), refresh(), filter(query) }}
   */
  connectDOM(inputEl, container, itemSelector, {
    labelSelector        = null,
    readingSelector      = null,
    readingAttr          = 'data-reading',
    fetchReading         = null,
    onVisibilityChange   = (el, visible) => { el.hidden = !visible; },
    onFilter             = null,
  } = {}) {
    const resolve = x => typeof x === 'string' ? document.querySelector(x) : x;

    const inputElem     = resolve(inputEl);
    const containerElem = resolve(container);
    const getItems      = () => [...containerElem.querySelectorAll(itemSelector)];

    const getLabel = el => labelSelector
      ? (el.querySelector(labelSelector)?.textContent.trim() ?? el.textContent.trim())
      : el.textContent.trim();

    const getReading = el => {
      if (readingSelector) {
        const t = el.querySelector(readingSelector)?.textContent.trim();
        if (t) return t;
      }
      if (readingAttr) {
        const a = el.getAttribute(readingAttr)?.trim();
        if (a) return a;
      }
      return null;
    };

    // Per-controller reading cache so multiple connectDOM instances don't clash.
    const readingCache = new Map();

    const applyFilter = () => {
      const query = inputElem.value.trim();
      const items = getItems();
      let visibleCount = 0;
      for (const el of items) {
        const label   = getLabel(el);
        const reading = getReading(el) ?? readingCache.get(label) ?? '';
        const result  = this.matchDetail(label, reading, query);
        onVisibilityChange(el, result.matched, result);
        if (result.matched) visibleCount++;
      }
      onFilter?.(visibleCount, items.length);
    };

    const prefetch = async () => {
      if (!fetchReading) return;
      const missing = getItems().filter(
        el => !getReading(el) && !readingCache.has(getLabel(el)),
      );
      if (!missing.length) return;
      await Promise.allSettled(missing.map(async el => {
        const label = getLabel(el);
        try {
          const r = await fetchReading(label);
          if (r) readingCache.set(label, r);
        } catch (e) {
          console.warn('[YomiFilter] 読み取得失敗:', label, e);
        }
        applyFilter();   // re-filter as each reading arrives
      }));
    };

    inputElem.addEventListener('input', applyFilter);
    applyFilter();   // initial pass
    prefetch();      // kick off async reading fetch

    return {
      /** Remove the input event listener and tear down this connection. */
      disconnect() { inputElem.removeEventListener('input', applyFilter); },
      /** Re-scan the container for new/removed items and re-fetch missing readings. */
      refresh()    { applyFilter(); prefetch(); },
      /** Programmatically set the query and re-filter. */
      filter(q)    { inputElem.value = q; applyFilter(); },
    };
  }

  // ---------------------------------------------------------------------------
  // Reading fetch
  // ---------------------------------------------------------------------------

  /**
   * Fetch the hiragana reading of a Japanese text string.
   *
   * Uses a third-party romanization endpoint to obtain Hepburn romaji, then
   * converts the result to hiragana via romajiToHiragana().
   *
   * Because ō is ambiguous (おう in 東京 vs おお in 大阪) two variants are
   * generated when the romanization contains ō, joined by a space. The space
   * acts as a safe separator — hiragana readings never contain spaces — so
   * YomiFilter's matching logic treats both variants as valid candidates.
   *
   * @param {string} text - Japanese text to look up (e.g. "東京都")
   * @returns {Promise<string|null>} Hiragana reading, or null on failure
   */
  static async fetchYomigana(text) {
    const url = new URL('https://translate.googleapis.com/translate_a/single');
    url.searchParams.set('client', 'gtx');
    url.searchParams.set('sl',     'ja');
    url.searchParams.set('tl',     'en');
    url.searchParams.set('dt',     'rm');
    url.searchParams.set('q',      text);

    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const romaji = data?.[0]?.[0]?.[3];
    if (!romaji || typeof romaji !== 'string') return null;

    // Normalise macrons — ō handled separately due to おう/おお ambiguity
    const base = romaji.toLowerCase().replace(/[-\s]/g, '')
      .replace(/ā/g, 'aa').replace(/ī/g, 'ii')
      .replace(/ū/g, 'uu').replace(/ē/g, 'ee');

    const r1 = romajiToHiragana(base.replace(/ō/g, 'ou')) || '';
    const r2 = romajiToHiragana(base.replace(/ō/g, 'oo')) || '';
    return (r1 === r2 ? r1 : `${r1} ${r2}`) || null;
  }
}

// ---------------------------------------------------------------------------
// Export — works in both browser (file://) and CommonJS environments
// ---------------------------------------------------------------------------
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { YomiFilter, romajiToHiragana, kanaToRomaji };
} else {
  globalThis.YomiFilter      = YomiFilter;
  globalThis.romajiToHiragana  = romajiToHiragana;
  globalThis.kanaToRomaji      = kanaToRomaji;
}
