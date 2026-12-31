import { fetchRankingDataServer } from "@/lib/sheets"
import {
  buildIndustryAnalyses,
  buildOverallStats,
  buildHubSummary,
  rankableIndustries,
} from "@/lib/industry-stats"
import { SITE_URL, FISCAL_YEAR, REVALIDATE_STABLE } from "@/lib/config"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ComparisonBars } from "@/components/comparison-bars"
import { ArrowRight, TrendingUp, Trophy } from "lucide-react"
import { AdBanner } from "@/components/ad-banner"

export const revalidate = REVALIDATE_STABLE

export const metadata = {
  title: `業界別 初任給ランキング・分析 ${FISCAL_YEAR} | 平均初任給を全業界で比較`,
  description:
    "IT・金融・製造・商社など主要業界の初任給を自動集計。各業界の平均初任給・中央値・初任給レンジ・トップ企業を横断比較し、業界選択の参考になるデータを提供します。",
  alternates: {
    canonical: `${SITE_URL}/industries`,
  },
}

export default async function IndustriesPage() {
  const allCompanies = await fetchRankingDataServer("monthly")

  const analyses = buildIndustryAnalyses(allCompanies, 3)
  const overall = buildOverallStats(allCompanies, analyses)
  const ranked = rankableIndustries(analyses)
  const summary = buildHubSummary(analyses, overall, FISCAL_YEAR)

  // 業界ハブ用FAQ（データ由来・下部のJSON-LDと同一内容）
  const hubFaq: { question: string; answer: string }[] = []
  if (overall.avgMonthly !== null) {
    hubFaq.push({
      question: "掲載企業全体の平均初任給はいくらですか？",
      answer:
        `当サイト掲載${overall.withMonthly}社の平均初任給は月額¥${overall.avgMonthly.toLocaleString()}です` +
        (overall.medianMonthly !== null ? `（中央値¥${overall.medianMonthly.toLocaleString()}・${FISCAL_YEAR}年度・当サイト調べ）。` : `（${FISCAL_YEAR}年度・当サイト調べ）。`),
    })
  }
  if (ranked.length >= 1 && ranked[0].avgMonthly !== null) {
    const top = ranked.slice(0, 3).filter((a) => a.avgMonthly !== null)
    hubFaq.push({
      question: "平均初任給が最も高い業界はどこですか？",
      answer: `平均初任給が最も高い業界は${ranked[0].industry}（月額¥${(ranked[0].avgMonthly as number).toLocaleString()}）です。` +
        (top.length > 1
          ? `次いで${top.slice(1).map((a) => `${a.industry}（月額¥${(a.avgMonthly as number).toLocaleString()}）`).join("、")}が続きます。`
          : ""),
    })
  }

  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `業界別 初任給ランキング ${FISCAL_YEAR}`,
    numberOfItems: ranked.length,
    itemListElement: ranked.map((a, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${a.industry}業界`,
      url: `${SITE_URL}/industries/${encodeURIComponent(a.industry)}`,
    })),
  }

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ホーム", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "業界別分析", item: `${SITE_URL}/industries` },
    ],
  }

  const faqLd = hubFaq.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: hubFaq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  } : null

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      {faqLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />}
      <div className="min-h-screen bg-background">
        <Header />
        <main className="py-8 md:py-12">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">

            {/* パンくず */}
            <nav className="flex items-center gap-1 text-sm text-muted-foreground mb-6">
              <Link href="/" className="hover:text-primary transition-colors">ホーム</Link>
              <span>/</span>
              <span className="text-foreground font-medium">業界別分析</span>
            </nav>

            {/* ヘッダー */}
            <div className="mb-5 text-center">
              {/*【Safariでの折り返し対策】
                  以前は見出し全体を1つのテキストにしていたため、Safariでは
                  「業界別 初任給ラン／キング・分析 2026」のように
                  単語の途中で改行されていた。
                  Chromeは word-break: auto-phrase を解釈して文節で折るが、
                  Safariは非対応で日本語をどこでも改行してしまうため。

                  企業詳細ページの社名と同じ対処をとる。
                  意味のまとまりを .jp-nobreak で囲み、その中では改行させない。
                  極端に幅が狭いときだけ overflow-wrap: anywhere で折り返す
                  （.jp-nobreak の定義は app/globals.css）。 */}
              {/*【改行位置を固定】「業界別」で改行し、2行目を「初任給ランキング分析 2027」にする。
                  2行目は .jp-nobreak で囲み、途中で割らせない（375px幅で約295px＝1行に収まる）。 */}
              <h1 className="text-2xl md:text-4xl font-bold text-primary mb-2 leading-snug">
                <span className="jp-nobreak">業界別</span>
                <br />
                <span className="jp-nobreak">初任給ランキング分析 {FISCAL_YEAR}</span>
              </h1>
              {/*【冒頭は1行だけ】以前はここに長い要約文を置いていたが、
                  表を見る前に文章を読ませる形になっていた。要約文は消さずに下の横棒の後ろへ移した。 */}
              <p className="text-sm md:text-base text-muted-foreground">
                {overall.industryCount}業界・{overall.withMonthly}社の平均初任給を比較
              </p>
            </div>

            {/* 全体サマリー指標 */}
            {/*【小さく・低く】下の横棒を早く見せるため、文字と余白を詰めた（1枚あたり約110px→約55px） */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-6">
              <div className="rounded-xl border bg-card px-2 py-2 text-center">
                <div className="text-[11px] md:text-xs text-muted-foreground">掲載業界数</div>
                <div className="text-lg md:text-xl font-bold leading-tight text-foreground">{overall.industryCount}<span className="text-xs font-normal text-muted-foreground">業界</span></div>
              </div>
              <div className="rounded-xl border bg-card px-2 py-2 text-center">
                <div className="text-[11px] md:text-xs text-muted-foreground">掲載企業数</div>
                <div className="text-lg md:text-xl font-bold leading-tight text-foreground">{overall.withMonthly}<span className="text-xs font-normal text-muted-foreground">社</span></div>
              </div>
              {overall.avgMonthly !== null && (
                <div className="rounded-xl border bg-card px-2 py-2 text-center">
                  <div className="text-[11px] md:text-xs text-muted-foreground">全体平均初任給</div>
                  <div className="text-lg md:text-xl font-bold leading-tight text-primary">¥{overall.avgMonthly.toLocaleString()}</div>
                </div>
              )}
              {overall.medianMonthly !== null && (
                <div className="rounded-xl border bg-card px-2 py-2 text-center">
                  <div className="text-[11px] md:text-xs text-muted-foreground">全体中央値</div>
                  <div className="text-lg md:text-xl font-bold leading-tight text-foreground">¥{overall.medianMonthly.toLocaleString()}</div>
                </div>
              )}
            </div>

            {/* 業界別 平均初任給ランキング比較（横棒） */}
            {ranked.length > 0 && (
              <section className="mb-10">
                <h2 className="text-lg md:text-xl font-bold text-foreground mb-4 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  業界別 平均初任給ランキング
                </h2>
                {/*【「1位比 90%」を横棒に】比率の数字より、0円から描いた棒を並べたほうが
                    業界ごとの差が感覚で分かる。掲載5社未満の業界は1社で平均が大きく動くため「参考値」と付ける。 */}
                <div className="rounded-xl border bg-card p-4 md:p-5">
                  <ComparisonBars
                    rows={ranked.map((a) => ({
                      label: a.industry,
                      value: a.avgMonthly as number,
                      href: `/industries/${encodeURIComponent(a.industry)}`,
                      meta: `${a.count}社`,
                      reference: a.count < 5,
                    }))}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  ※棒は0円から描いています。各業界に掲載されている企業の初任給（月額）の平均値で、数値は{FISCAL_YEAR}年度・当サイト調べ。
                  「参考値」は掲載5社未満の業界です。
                </p>
                {/* 冒頭から移した要約文（AI検索に引用されやすい自己完結型の要約） */}
                {summary && (
                  <p className="mt-4 text-sm md:text-base text-muted-foreground leading-relaxed">{summary}</p>
                )}
              </section>
            )}

            <AdBanner />

            {/* 業界別カード（詳細ランキングへの導線） */}
            <section className="mt-8">
              <h2 className="text-lg md:text-xl font-bold text-foreground mb-4 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-primary" />
                業界別 詳細ランキング
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {analyses.map((a) => {
                  const diff =
                    a.avgMonthly !== null && overall.avgMonthly !== null
                      ? a.avgMonthly - overall.avgMonthly
                      : null
                  return (
                    <Card key={a.industry} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between mb-3">
                          <h3 className="text-lg font-bold text-foreground leading-tight">{a.industry}</h3>
                          <span className="text-xs text-muted-foreground shrink-0 ml-2 mt-0.5">
                            {a.count}社
                            {a.count < 5 && (
                              <span className="ml-1 rounded border px-1 py-px text-[11px]">参考値</span>
                            )}
                          </span>
                        </div>

                        {a.avgMonthly !== null && (
                          <div className="mb-1">
                            <div className="text-xs text-muted-foreground">平均初任給</div>
                            <div className="text-xl font-bold text-primary">
                              ¥{a.avgMonthly.toLocaleString()}
                              <span className="text-xs font-normal text-muted-foreground">/月</span>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground mb-3">
                          {a.medianMonthly !== null && <span>中央値 ¥{a.medianMonthly.toLocaleString()}</span>}
                          {a.avgAnnual !== null && <span>平均年収 ¥{a.avgAnnual.toLocaleString()}</span>}
                          {diff !== null && diff !== 0 && (
                            <span className={diff > 0 ? "text-green-600 dark:text-green-500" : "text-red-600 dark:text-red-500"}>
                              全体平均比 {diff > 0 ? "+" : "-"}¥{Math.abs(diff).toLocaleString()}
                            </span>
                          )}
                        </div>

                        <div className="space-y-1 mb-4">
                          {a.topCompanies.map((c, i) => (
                            <div key={c.id || c.company} className="flex items-center gap-2 text-sm">
                              <span className="text-muted-foreground w-4 shrink-0">{i + 1}.</span>
                              <span className="text-foreground truncate flex-1">{c.company}</span>
                              {typeof c.baseMonthly === "number" && (
                                <span className="text-xs text-muted-foreground shrink-0">¥{c.baseMonthly.toLocaleString()}</span>
                              )}
                            </div>
                          ))}
                        </div>

                        <Button asChild variant="outline" size="sm" className="w-full bg-transparent">
                          <Link href={`/industries/${encodeURIComponent(a.industry)}`}>
                            {a.industry}の詳細分析
                            <ArrowRight className="ml-2 h-3 w-3" />
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </section>

            {/* FAQ */}
            {hubFaq.length > 0 && (
              <section className="mt-12 space-y-4">
                <h2 className="text-xl md:text-2xl font-bold text-primary border-b-2 border-primary/50 pb-2">
                  業界別分析に関するよくある質問
                </h2>
                <dl className="space-y-5">
                  {hubFaq.map((item, i) => (
                    <div key={i} className="space-y-1.5">
                      <dt className="font-bold text-[16px] md:text-lg">Q. {item.question}</dt>
                      <dd className="text-[15px] md:text-base leading-relaxed text-muted-foreground">A. {item.answer}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

          </div>
        </main>
        <Footer />
      </div>
    </>
  )
}
