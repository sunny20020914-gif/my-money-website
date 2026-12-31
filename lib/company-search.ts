// ------------------------------------------------------------------
// 社名検索（ヘッダー・トップ・企業一覧で共通）。
//
// 就活生は気になる社名を持ってサイトに来る。以前はランキングを開くか、
// 一覧を目で探すしかなかったため、どのページからでも社名で直接飛べるようにする。
//
// 【表記ゆれ】「アクセンチュア」でも「Accenture」でも出るようにする。
//   ・全角半角、大文字小文字、カタカナとひらがなの違いは normalize で吸収する
//   ・英字の社名をカタカナで探せるのは、スプシZ列（読み・別名）に書いた企業だけ。
//     カタカナ⇔英字の読みは機械的に決められないため、データとして持つ。
// ------------------------------------------------------------------

/** 検索窓に渡す最小限のデータ。全ページに読み込むので項目を絞る */
export interface SearchEntry {
  id: string
  name: string
  industry: string
  monthly: number | null
  logo?: string
  domain?: string
  /** Z列の読み・別名を分割したもの */
  terms: string[]
}

/** 比較用に文字を揃える。全角→半角、英大文字→小文字、カタカナ→ひらがな、空白・記号を除去 */
export function normalizeForSearch(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s・\-ー‐_.,、。&＆()（）「」'"’]/g, "")
}

/** Z列の文字列を読み・別名の配列にする */
export function splitSearchTerms(raw: string | undefined | null): string[] {
  if (!raw) return []
  return raw
    .split(/[,，、/／\n]/)
    .map((t) => t.trim())
    .filter(Boolean)
}

/**
 * 候補を最大 limit 件返す。
 * 並び順：社名（または読み）が入力で始まる企業 → 含む企業 → 業界名だけ一致。
 * 同じ段の中では初任給の高い順。
 */
export function searchCompanies(entries: SearchEntry[], query: string, limit = 8): SearchEntry[] {
  const q = normalizeForSearch(query)
  if (!q) return []
  const scored: { e: SearchEntry; score: number }[] = []
  for (const e of entries) {
    const names = [e.name, ...e.terms].map(normalizeForSearch)
    let score = -1
    if (names.some((n) => n.startsWith(q))) score = 3
    else if (names.some((n) => n.includes(q))) score = 2
    else if (normalizeForSearch(e.industry).includes(q)) score = 1
    if (score > 0) scored.push({ e, score })
  }
  scored.sort((a, b) => b.score - a.score || (b.e.monthly ?? 0) - (a.e.monthly ?? 0))
  return scored.slice(0, limit).map((x) => x.e)
}

// ------------------------------------------------------------------
// 企業一覧の五十音分け
// ------------------------------------------------------------------

const toHiragana = (s: string) =>
  s.normalize("NFKC").replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))

/**
 * 社名の読み（ひらがな）を返す。分からなければ null。
 *   1. Z列の先頭がかな書きなら、それを読みとして使う（「あくせんちゅあ」など）
 *   2. 社名そのものがかなで始まる場合は、社名をひらがなにしたもの
 *      （「株式会社」などの前置きは外す）
 * 漢字や英字で始まる社名は、Z列に読みが入るまで判定できない。
 */
export function kanaReading(name: string, terms: string[]): string | null {
  const first = terms[0] ? toHiragana(terms[0]).replace(/\s/g, "") : ""
  if (/^[\u3041-\u3096ー]/.test(first)) return first
  const stripped = toHiragana(name.replace(/^(株式会社|有限会社|合同会社)\s*/, ""))
  if (/^[\u3041-\u3096]/.test(stripped)) return stripped
  return null
}

const ROW_TABLE: [string, string][] = [
  ["あ", "ぁあぃいぅうゔぇえぉお"],
  ["か", "かがきぎくぐけげこご"],
  ["さ", "さざしじすずせぜそぞ"],
  ["た", "ただちぢっつづてでとど"],
  ["な", "なにぬねの"],
  ["は", "はばぱひびぴふぶぷへべぺほぼぽ"],
  ["ま", "まみむめも"],
  ["や", "ゃやゅゆょよ"],
  ["ら", "らりるれろ"],
  ["わ", "ゎわゐゑをん"],
]

/** 読みの1文字目から五十音の行（"あ"〜"わ"）を返す */
export function kanaRowOf(reading: string | null): string | null {
  if (!reading) return null
  const c = reading.charAt(0)
  for (const [row, chars] of ROW_TABLE) if (chars.includes(c)) return row
  return null
}
