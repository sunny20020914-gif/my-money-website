import { fetchAllUniqueCompanies } from "@/lib/sheets"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { CompanySearch } from "@/components/company-search"
import { CompanyDirectory, type DirectoryEntry } from "@/components/company-directory"
import { splitSearchTerms, kanaReading, kanaRowOf } from "@/lib/company-search"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { AdBanner } from "@/components/ad-banner"
import { SITE_URL, FISCAL_YEAR, REVALIDATE_STABLE } from "@/lib/config"
import type { Metadata } from "next"

export const revalidate = REVALIDATE_STABLE

/**
 * 【クロール対策】掲載企業の一覧ハブ。
 *
 * これまで /companies は存在せず404だった（/companies/[id] のみ）。
 * その結果、企業詳細ページへの内部リンクはランキング・業界・条件一覧に
 * 分散しており、クローラーから見て「全企業を一望できる入口」が無かった。
 *
 * 全企業へのリンクを1ページに集約することで、
 * ・どの企業ページもトップから2クリックで到達できる
 * ・Googlebotが未クロールの企業を発見しやすくなる
 * ようにする。ユーザーにとっても社名から直接探せる導線になる。
 */
export const metadata: Metadata = {
  title: `掲載企業一覧｜初任給・平均年収を調べる【${FISCAL_YEAR}年最新】`,
  description: `当サイトに掲載している企業の一覧です。社名から各企業の初任給・手取り・平均年収・業績データのページに移動できます。${FISCAL_YEAR}年最新データ。`,
  alternates: { canonical: `${SITE_URL}/companies` },
}

export default async function CompaniesIndexPage() {
  const all = await fetchAllUniqueCompanies()

  // 初任給の高い順。データが無い企業は末尾に回す（構造化データの並び順にも使う）
  const num = (v: number | string | null | undefined) =>
    typeof v === "number" && v > 0 ? v : null
  const companies = [...all].sort(
    (a, b) => (num(b.baseMonthly) ?? -1) - (num(a.baseMonthly) ?? -1),
  )

  /**
   * 【同じ会社を1社にまとめる】Accenture の戦略職・非戦略職のように、
   * 同じ社名でコース別の行がある企業は1社にまとめ、中でコース別に見せる。
   * コース名は H列（説明文）の最初の一文を使う（例「戦略コンサルタント」）。
   */
  const byName = new Map<string, DirectoryEntry>()
  for (const c of companies) {
    if (!c.id || !c.company) continue
    const label = (c.description || "").split(/[。.]/)[0]?.trim() || "コース"
    const course = { id: c.id, label, monthly: num(c.baseMonthly) }
    const prev = byName.get(c.company)
    if (prev) {
      prev.courses.push(course)
      if ((course.monthly ?? -1) > (prev.maxMonthly ?? -1)) prev.maxMonthly = course.monthly
      continue
    }
    const terms = splitSearchTerms(c.searchTerms)
    const reading = kanaReading(c.company, terms)
    byName.set(c.company, {
      name: c.company,
      kanaRow: kanaRowOf(reading),
      sortKey: reading ?? c.company,
      industry: (c.industry || "").split("/")[0]?.trim() || "",
      logo: c.logo,
      domain: c.domain,
      maxMonthly: course.monthly,
      courses: [course],
    })
  }
  const entries = Array.from(byName.values())

  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `掲載企業一覧 ${FISCAL_YEAR}`,
    numberOfItems: companies.length,
    itemListElement: companies.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.company,
      url: `${SITE_URL}/companies/${c.id}`,
    })),
  }

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ホーム", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "掲載企業一覧", item: `${SITE_URL}/companies` },
    ],
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <div className="min-h-screen bg-background">
        <Header />
        <main className="py-8 md:py-12">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">

            <nav className="flex items-center gap-1 text-sm text-muted-foreground mb-6">
              <Link href="/" className="hover:text-primary transition-colors">ホーム</Link>
              <span>/</span>
              <span className="text-foreground font-medium">掲載企業一覧</span>
            </nav>

            <div className="mb-8">
              <h1 className="text-2xl md:text-4xl font-bold text-primary mb-3">
                掲載企業一覧【{FISCAL_YEAR}年最新】
              </h1>
              <p className="text-[15px] md:text-base leading-relaxed text-muted-foreground">
                当サイトに掲載している{entries.length}社の一覧です。
                社名をクリックすると、その企業の初任給・手取りの目安・全社員の平均年収・
                業績データをまとめたページに移動します。
              </p>
            </div>

            {/* 上に検索窓。社名が決まっている人は、一覧を見ずにここから直接飛べる */}
            <div className="max-w-xl mb-5">
              <CompanySearch placeholder="企業名で検索（例：アクセンチュア）" />
            </div>

            <CompanyDirectory entries={entries} />

            <div className="mt-8">
              <AdBanner />
            </div>

            <div className="mt-10 flex flex-wrap gap-3">
              <Button asChild variant="outline" className="bg-transparent">
                <Link href="/ranking">初任給ランキングを見る</Link>
              </Button>
              <Button asChild variant="outline" className="bg-transparent">
                <Link href="/industries">業界別に探す</Link>
              </Button>
              <Button asChild variant="outline" className="bg-transparent">
                <Link href="/lists">条件で絞り込む</Link>
              </Button>
            </div>

          </div>
        </main>
        <Footer />
      </div>
    </>
  )
}
