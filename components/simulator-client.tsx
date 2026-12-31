"use client"

import { Suspense, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import Link from "next/link"
import { estimateNetSalary, roundNet } from "@/lib/net-salary"
import { nearestTakeHomeAmount, manLabel } from "@/lib/take-home"

// 【初期値の30万円を含めている理由】
// プリセットに初期値が無いと、ページを開いた瞬間どのボタンも
// 選択状態にならず「何も選ばれていない」ように見える。
// flex-wrap なのでボタンが6つになっても折り返して収まる。
const PRESETS = [220_000, 250_000, 280_000, 300_000, 320_000, 400_000]

const yen = (n: number) => `¥${n.toLocaleString()}`

/**
 * 近い額面の企業を出すための最小限のデータ。
 *
 * 【なぜ軽量な型にするか】
 * ここはクライアントコンポーネントなので、渡したデータは全部
 * HTMLに埋め込まれてブラウザに送られる。CompanyData をそのまま渡すと
 * 財務指標・ロゴURL・説明文まで164社分が転送され、
 * 使わないデータでページが重くなる。表示に要る4つだけに絞る。
 */
export interface SimulatorCompany {
  id: string
  name: string
  monthly: number
  industry: string
}

function SimulatorForm({ companies }: { companies: SimulatorCompany[] }) {
  const params = useSearchParams()
  const presetMonthly = Number(params.get("monthly"))
  const presetName = params.get("name") || ""

  // 【初期値】30万円。
  // 当サイトの掲載企業は初任給の高い企業が中心で、中央値は36.3万円。
  // 25万円だと掲載企業の大半が範囲外になり、
  // 下に出す「近い額面の企業」が1社も出ない状態で画面が始まっていた。
  // 30万円なら該当企業が必ず複数出る。
  // ※企業ページから ?monthly= 付きで来た場合はその値を優先する。
  const [monthly, setMonthly] = useState<number>(
    Number.isFinite(presetMonthly) && presetMonthly > 0 ? presetMonthly : 300_000,
  )
  const [bonus, setBonus] = useState<number>(0)
  const [dependents, setDependents] = useState<number>(0)

  const est = useMemo(() => estimateNetSalary(monthly, { dependents }), [monthly, dependents])

  /**
   * 入力された額面に近い初任給の企業を5社。
   *
   * 【なぜ出すか】手取りを調べた人の次の関心は
   * 「その額面をくれる会社はどこか」に移る。
   * 計算結果だけ見て離脱していたところに、実在する企業への導線を置く。
   * 1人あたり1.24ページという回遊の薄さに対する施策でもある。
   *
   * 範囲は±2万円。これより広げると「近い」と言えない額が混ざり、
   * 狭めると該当0社になる額面帯が増える（/take-home/[amount] と同じ基準）。
   */
  const nearby = useMemo(() => {
    if (!Number.isFinite(monthly) || monthly <= 0) return []
    return companies
      .filter((c) => Math.abs(c.monthly - monthly) <= 20_000)
      .sort((a, b) => Math.abs(a.monthly - monthly) - Math.abs(b.monthly - monthly))
      .slice(0, 5)
  }, [companies, monthly])

  // 入力額に対応する額面別ページがあるか（±5,000円以内のときだけ存在する）
  const nearestPage = useMemo(() => nearestTakeHomeAmount(monthly), [monthly])

  // 年収ベースの概算（賞与にも同率の社会保険・税がかかる前提の簡易計算）
  const annual = useMemo(() => {
    if (!est) return null
    const grossAnnual = monthly * 12 + bonus
    const ratio1 = est.netMonthlyFirstYear / monthly
    const ratio2 = est.netMonthlySecondYear / monthly
    return {
      grossAnnual,
      netAnnualFirstYear: Math.round(grossAnnual * ratio1),
      netAnnualSecondYear: Math.round(grossAnnual * ratio2),
    }
  }, [est, monthly, bonus])

  return (
    <div className="space-y-6">
      {presetName && (
        <p className="text-sm text-muted-foreground">
          {presetName}の初任給（月額{monthly.toLocaleString()}円）を初期値にしています。自由に変更できます。
        </p>
      )}

      {/* --- 入力 --- */}
      <Card className="py-0 gap-0">
        <CardContent className="p-4 md:p-6 space-y-5">
          <div className="space-y-2">
            <label htmlFor="sim-monthly" className="text-sm font-semibold">初任給（月額・額面）</label>
            <Input
              id="sim-monthly"
              type="number"
              inputMode="numeric"
              min={0}
              step={1000}
              value={monthly || ""}
              onChange={(e) => setMonthly(Number(e.target.value) || 0)}
              className="max-w-[220px] text-lg font-semibold"
            />
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <Button
                  key={p}
                  variant={monthly === p ? "default" : "outline"}
                  size="sm"
                  className={monthly === p ? "" : "bg-transparent"}
                  onClick={() => setMonthly(p)}
                >
                  {p / 10_000}万円
                </Button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="sim-bonus" className="text-sm font-semibold">賞与（年間・任意）</label>
              <Input
                id="sim-bonus"
                type="number"
                inputMode="numeric"
                min={0}
                step={10000}
                value={bonus || ""}
                placeholder="0"
                onChange={(e) => setBonus(Number(e.target.value) || 0)}
                className="max-w-[220px]"
              />
            </div>
            <div className="space-y-2">
              <span className="text-sm font-semibold block">扶養人数</span>
              <div className="flex gap-2">
                {[0, 1, 2, 3].map((d) => (
                  <Button
                    key={d}
                    variant={dependents === d ? "default" : "outline"}
                    size="sm"
                    className={dependents === d ? "" : "bg-transparent"}
                    onClick={() => setDependents(d)}
                  >
                    {d}人
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* --- 結果 --- */}
      {est ? (
        <Card className="py-0 gap-0 border-[oklch(var(--primary)/0.4)]">
          <CardContent className="p-4 md:p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg bg-[oklch(var(--primary)/0.1)] p-4 text-center">
                <p className="text-sm text-muted-foreground">手取り（1年目・住民税なし）</p>
                <p className="text-2xl md:text-3xl font-bold text-primary">
                  約{yen(roundNet(est.netMonthlyFirstYear))}<span className="text-sm font-normal">/月</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">額面の{Math.round((est.netMonthlyFirstYear / est.grossMonthly) * 100)}%</p>
              </div>
              <div className="rounded-lg bg-muted p-4 text-center">
                <p className="text-sm text-muted-foreground">手取り（2年目以降・住民税あり）</p>
                <p className="text-2xl md:text-3xl font-bold">
                  約{yen(roundNet(est.netMonthlySecondYear))}<span className="text-sm font-normal">/月</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">額面の{Math.round((est.netMonthlySecondYear / est.grossMonthly) * 100)}%</p>
              </div>
            </div>

            <div>
              <h2 className="text-sm md:text-base font-bold mb-2">控除の内訳（月額）</h2>
              {/* 【PCだけ1段大きく】max-w-3xl（768px）の全幅に14pxの行が
                     左右に張り付くため、項目名と金額の間が空きすぎて
                     どの行とどの金額が対応するのか追いにくかった。
                     スマホは幅が狭く今のままで詰まって見えるのでmd以上のみ。 */}
              <dl className="text-sm md:text-base divide-y">
                <div className="flex justify-between py-1.5"><dt className="text-muted-foreground">健康保険料（子育て支援金を含む）</dt><dd>{yen(est.healthInsurance)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-muted-foreground">厚生年金保険料</dt><dd>{yen(est.pension)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-muted-foreground">雇用保険料</dt><dd>{yen(est.employmentInsurance)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-muted-foreground">所得税（源泉徴収）</dt><dd>{yen(est.incomeTaxMonthly)}</dd></div>
                <div className="flex justify-between py-1.5"><dt className="text-muted-foreground">住民税（2年目以降）</dt><dd>{yen(est.residentTaxMonthly)}</dd></div>
              </dl>
            </div>

            {annual && (
              <div>
                <h2 className="text-sm md:text-base font-bold mb-2">年収ベースの概算{bonus > 0 && "（賞与込み）"}</h2>
                {/* 【PCだけ1段大きく】max-w-3xl（768px）の全幅に14pxの行が
                     左右に張り付くため、項目名と金額の間が空きすぎて
                     どの行とどの金額が対応するのか追いにくかった。
                     スマホは幅が狭く今のままで詰まって見えるのでmd以上のみ。 */}
              <dl className="text-sm md:text-base divide-y">
                  <div className="flex justify-between py-1.5"><dt className="text-muted-foreground">額面年収</dt><dd>{yen(annual.grossAnnual)}</dd></div>
                  <div className="flex justify-between py-1.5"><dt className="text-muted-foreground">手取り年収（1年目）</dt><dd className="font-semibold">約{yen(roundNet(annual.netAnnualFirstYear))}</dd></div>
                  <div className="flex justify-between py-1.5"><dt className="text-muted-foreground">手取り年収（2年目以降）</dt><dd>約{yen(roundNet(annual.netAnnualSecondYear))}</dd></div>
                </dl>
              </div>
            )}

            <p className="text-xs text-muted-foreground leading-relaxed">
              ※健康保険料率10%＋子ども・子育て支援金0.23%（いずれも労使折半）・厚生年金18.3%（労使折半）・雇用保険0.5%・所得税（復興特別所得税込み、2026・2027年分の基礎控除）で計算した概算です。
              賞与分は月給と同率で控除される前提の簡易計算です。実際の手取りは勤務地の保険料率や手当・控除により変わります。
            </p>
          </CardContent>
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">月額を入力すると手取りが表示されます。</p>
      )}

      {/* 【独立したカードにした理由】
          以前は計算結果カードの中に入れていたが、
          「自分の手取りを計算する」話と「その額面の会社を探す」話は
          目的が別で、同じ枠に入れると計算結果の付録のように見えていた。

          カードを分ければ、計算を終えた人の目に次の行動として入る。
          枠線は既定のまま（計算結果カードは border-primary/40）にして、
          どちらが主役かを取り違えないようにしている。

          【該当0社でもカードごと出す】
          以前は nearby.length > 0 でカード全体を隠していたため、
          該当企業がいない額面（60万円超など）を入れた人には
          回遊リンクが1本も出ず、計算結果だけ見て行き止まりになっていた。
          0社のときは一言そう書いて、リンクは常に見せる。 */}
      {est && (
        <Card className="py-0 gap-0">
          <CardContent className="p-4 md:p-6">
            <h2 className="text-base md:text-lg font-bold mb-1">
              初任給が{yen(monthly)}前後の企業
            </h2>
            {nearby.length > 0 ? (
              <>
                <p className="text-xs md:text-sm text-muted-foreground mb-3">
                  当サイト掲載企業のうち、入力した額面に近い初任給の会社です。
                </p>
                <ul className="space-y-1.5">
                  {nearby.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/companies/${c.id}`}
                        className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3.5 py-3 transition-colors hover:bg-accent"
                      >
                        <span className="min-w-0 flex-1">
                          {/* 社名・業界・金額をまとめてPCだけ1段上げる。
                              控除の内訳と同じ理由で、768pxの行幅に対して
                              社名14px・金額14pxでは左右が離れすぎていた。 */}
                          <span className="block truncate text-sm md:text-base font-bold text-foreground">
                            {c.name}
                          </span>
                          <span className="block truncate text-xs md:text-sm text-muted-foreground">
                            {c.industry.split("/")[0]}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm md:text-base font-bold text-primary tabular">
                          {yen(c.monthly)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-xs md:text-sm text-muted-foreground">
                この額面に近い初任給の企業は、現在のところ掲載がありません。
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {/* 【早見表への導線】シミュレーターは1度に1つの額面しか出せない。
                  「30万ならこうだが、32万ならどうなるのか」を確かめたい人の
                  行き先が無く、入力し直させるしかなかった。
                  20万〜60万を一覧できる早見表へ送る。 */}
              <Button asChild size="sm" variant="outline" className="bg-transparent">
                <Link href="/take-home">手取り早見表で一覧を見る</Link>
              </Button>
              {/* 額面別ページは1万円刻みでしか存在しない（20万〜60万）。
                  丸めた値で機械的にリンクを作ると、範囲外や半端な額で
                  404になる。nearestTakeHomeAmount は±5,000円以内に
                  該当ページがあるときだけ値を返すので、
                  存在が保証されたときだけボタンを出す。 */}
              {nearestPage !== null && (
                <Button asChild size="sm" variant="outline" className="bg-transparent">
                  <Link href={`/take-home/${nearestPage}`}>
                    額面{manLabel(nearestPage)}の手取り詳細
                  </Link>
                </Button>
              )}
              <Button asChild size="sm" variant="outline" className="bg-transparent">
                <Link href="/ranking">初任給ランキングを見る</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export function SimulatorClient({ companies = [] }: { companies?: SimulatorCompany[] }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">読み込み中...</p>}>
      <SimulatorForm companies={companies} />
    </Suspense>
  )
}
