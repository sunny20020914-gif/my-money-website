import { NextResponse } from "next/server"
import { fetchAllUniqueCompanies } from "@/lib/sheets"
import { splitSearchTerms, type SearchEntry } from "@/lib/company-search"
import { REVALIDATE_FRESH } from "@/lib/config"

/**
 * 社名検索用の軽量データ。
 * ヘッダーの検索窓が初めて使われたときに1回だけ取りに来る。
 * 全ページのHTMLに埋め込むとページが重くなるため、APIとして分けている。
 * ランキングと同じ周期で作り直し、CDNにキャッシュさせる（Sheets APIを毎回叩かない）。
 */
export const revalidate = REVALIDATE_FRESH

export async function GET() {
  try {
    const all = await fetchAllUniqueCompanies()
    const entries: SearchEntry[] = all
      .filter((c) => c.id && c.company)
      .map((c) => ({
        id: c.id,
        name: c.company,
        industry: (c.industry || "").split("/")[0]?.trim() || "",
        monthly: typeof c.baseMonthly === "number" && c.baseMonthly > 0 ? c.baseMonthly : null,
        logo: c.logo,
        domain: c.domain,
        terms: splitSearchTerms(c.searchTerms),
      }))
    // 同じ社名の行（Accentureの戦略職・非戦略職など）は候補に1社だけ出す。
    // 初任給の高いコースの行を代表にする（企業ページ側でコースの違いが分かる）。
    const byName = new Map<string, SearchEntry>()
    for (const e of entries) {
      const prev = byName.get(e.name)
      if (!prev) {
        byName.set(e.name, e)
      } else {
        const keep = (e.monthly ?? 0) > (prev.monthly ?? 0) ? e : prev
        byName.set(e.name, { ...keep, terms: Array.from(new Set([...prev.terms, ...e.terms])) })
      }
    }
    return NextResponse.json(Array.from(byName.values()))
  } catch (error) {
    console.error("[API] 検索データの取得に失敗:", error)
    return NextResponse.json([], { status: 500 })
  }
}
