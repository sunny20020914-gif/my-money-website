import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FISCAL_YEAR } from "@/lib/config"
import { Button } from "@/components/ui/button"
import { TrendingUpIcon, Building2Icon, ArrowRightIcon } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { fetchRankingDataServer } from "@/lib/sheets"
import { CompanyLogo } from "@/components/company-logo"
// ランキングカードと同じ「空欄は - で表示する」ルールを共有する
import { formatWithUnit, formatYear, formatYen } from "@/lib/format"

async function getTopCompanies() {
  try {
    const data = await fetchRankingDataServer("monthly")
    return data.slice(0, 5) // 上位5社のみ取得
  } catch (error) {
    console.error("[v0] ランキングプレビューデータの取得に失敗:", error)
    return []
  }
}

export async function RankingPreview() {
  const topCompanies = await getTopCompanies()

  if (topCompanies.length === 0) return null

  return (
    <section className="pt-8 pb-12 md:pb-16">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-6 md:mb-8">
          <div className="inline-flex items-center px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
            <TrendingUpIcon className="w-4 h-4 mr-2" />
            最新ランキング
          </div>
          {/* 【カニバリゼーション対策】この見出しを「初任給ランキング」にすると
              /ranking のh1と同じ主要語がトップページ内に立ってしまう。
              あくまで抜粋であることが伝わる文言にして、本体は /ranking に譲る。 */}
          <h2 className="text-xl md:text-3xl font-bold text-balance mb-4">
            いま初任給が高い5社
          </h2>
          <p className="text-[15px] md:text-lg text-muted-foreground text-balance max-w-2xl mx-auto">
            {FISCAL_YEAR}年度データの上位5社を抜粋しています。全社の順位と手取り額は各ランキングページで確認できます。
          </p>
          {/* 数字の根拠をすぐ確かめられるよう、下部の「このサイトのデータについて」へ飛ばす */}
          <p className="mt-2 text-sm">
            <Link href="/#data-policy" className="text-primary hover:underline">出典と集計方法</Link>
          </p>
        </div>

        <div className="max-w-4xl mx-auto">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2Icon className="h-5 w-5 text-primary" />
                初任給・年収ランキング TOP 5
              </CardTitle>
            </CardHeader>
            <CardContent className="p-1">
              <div className="divide-y divide-border">
                {/* 同額は同順位になったため、順位は key に使えない（重複する）。id を使う */}
                {topCompanies.map((company: any) => (
                  <div key={company.id || company.company} className="hover:bg-muted/30 transition-colors">
                    {/* PC (lg以上) 用のレイアウト
                        【ランキングページのカードと同じ大きさ】以前は1社に約200pxを使っていた。
                        順位の丸・ロゴ44px、社名16px、金額22px、従業員数13px、ボタン32pxに揃える。 */}
                    <div className="hidden lg:flex items-center justify-between gap-4 px-5 py-[14px]">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className={`flex items-center justify-center w-11 h-11 rounded-full font-bold text-lg shrink-0 ${company.rank <= 3 ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"}`}>
                          {company.rank}
                        </div>
                        <CompanyLogo
                          logo={company.logo}
                          domain={company.domain}
                          company={company.company}
                          size={44}
                          className="w-11 h-11 rounded-lg object-contain shrink-0"
                        />
                        <div className="min-w-0">
                          {/* 【クロール導線】社名を企業詳細ページへのリンクにする（トップから企業ページへの導線）。
                              idが無い企業（スプシのL列が空）ではリンクにしない。 */}
                          <h3 className="text-base font-bold text-foreground leading-snug">
                            {company.id ? (
                              <Link href={`/companies/${company.id}`} className="hover:text-primary hover:underline transition-colors">
                                {company.company}
                              </Link>
                            ) : (
                              company.company
                            )}
                          </h3>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {company.industry.split('/').map((industry: string, i: number) => (
                              <Badge key={i} variant="secondary" className="text-xs">{industry}</Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-5 shrink-0">
                        <div className="text-right">
                          <div className="text-xs text-muted-foreground">初任給（月額）</div>
                          <div className="text-[22px] leading-tight font-bold text-primary tabular">
                            {formatYen(company.baseMonthly)}
                          </div>
                        </div>
                        <div className="text-right w-24">
                          <div className="text-xs text-muted-foreground">想定年収</div>
                          <div className="text-[13px] font-semibold text-foreground tabular">{formatYen(company.annualSalary)}</div>
                        </div>
                        <div className="text-right w-24">
                          <div className="text-xs text-muted-foreground">従業員数</div>
                          <div className="text-[13px] font-semibold text-foreground">{formatWithUnit(company.employees, "人")}</div>
                        </div>
                        {company.id && (
                          <Button asChild size="sm" className="h-8 text-[13px] font-semibold">
                            <Link href={`/companies/${company.id}`}>
                              詳しく見る
                              <ArrowRightIcon className="ml-1 h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* スマホ・タブレット (lg未満) 用のレイアウト */}
                    <div className="p-4 md:p-6 lg:hidden">
                      <div className="flex flex-col gap-4 py-2">
                        {/* 上段：企業情報 */}
                        {/* 社名を1行に収めるため、間隔を gap-4 → gap-3 に詰めている */}
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-9 h-9 rounded-full bg-primary text-primary-foreground font-bold text-sm flex-shrink-0">
                            {company.rank}
                          </div>
                          {company.logo || company.domain ? (
                            <Image
                              src={company.logo || (company.domain ? `https://logo.clearbit.com/${company.domain}` : "/placeholder.svg")}
                              alt={`${company.company}のロゴ`}
                              className="w-10 h-10 rounded-lg object-contain"
                              width={40}
                              height={40}
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-muted/50" />
                          )}
                          {/* 【社名は改行させない】「GMOインターネットグループ」が2行に割れていた。
                              1行に固定し、画面に収まらない極端に長い社名だけ末尾を「…」で省略する。
                              min-w-0 が無いと truncate が効かず、カードからはみ出す。 */}
                          <div className="min-w-0 flex-1">
                            <h3 className="text-[15px] font-bold text-foreground leading-tight whitespace-nowrap truncate">
                              {company.id ? (
                                <Link href={`/companies/${company.id}`} className="hover:text-primary hover:underline transition-colors">
                                  {company.company}
                                </Link>
                              ) : (
                                company.company
                              )}
                            </h3>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {company.industry.split('/').map((industry: string, i: number) => (
                                <Badge key={i} variant="secondary" className="text-[11px] px-1.5">{industry}</Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                        {/* 下段：詳細情報 */}
                        <div className="flex-1">
                          {/* 列の間は gap-x-6。gap-x-12 だとiPhoneのヒラギノで「¥1,000,000」が列幅ぎりぎりになる */}
                          <div className="grid grid-cols-2 gap-x-6 gap-y-3 items-start pl-[52px]">
                            <div>
                              <div className="text-sm text-muted-foreground">初任給（月額）</div>
                              <div className="text-xl font-bold text-primary">
                                {formatYen(company.baseMonthly)}
                              </div>
                              <div className="mt-4">
                                <div className="text-xs text-muted-foreground">想定年収</div>
                                <div className="text-xs font-semibold text-foreground">
                                  {formatYen(company.annualSalary)}
                                </div>
                              </div>
                            </div>
                            {/* 従業員数と設立年をそれぞれ1行に（以前は従業員数がラベルと値で2行使っていた）。
                                空欄時の内部値は従業員数が "?"、設立年が 0。
                                そのままだと「?」「設立: 0年」になるので "-" に寄せる */}
                            <div className="text-xs leading-relaxed whitespace-nowrap">
                              <div>
                                <span className="text-muted-foreground">従業員数: </span>
                                <span className="font-semibold text-foreground">{formatWithUnit(company.employees, "人")}</span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">設立: </span>
                                <span className="font-semibold text-foreground">{formatYear(company.founded)}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0 leading-relaxed pl-[52px]">{company.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* 【導線】初任給と想定年収は順位が入れ替わるため、
              入口の段階で2種類あることを示して両方見てもらう */}
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild size="lg">
              <Link href="/ranking">
                初任給ランキングを見る
                <ArrowRightIcon className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-transparent">
              <Link href="/ranking/annual">
                想定年収ランキングを見る
                <ArrowRightIcon className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <p className="text-center text-sm text-muted-foreground mt-3">
            賞与を含めるかどうかで順位は大きく変わります。両方見比べるのがおすすめです。
          </p>
        </div>
      </div>
    </section>
  )
}
