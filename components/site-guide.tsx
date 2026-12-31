import Link from "next/link"
import { FISCAL_YEAR, GRAD_PAGE_GRADS } from "@/lib/config"
import { MARKET_BENCHMARK } from "@/lib/market-benchmark"
import { LISTED_COMPANY_NOTE } from "@/lib/financials"

/**
 * 【トップページ＝ポータル】目的別の入口一覧。
 *
 * 役割は2つある。
 *
 * ① 検索意図の分離
 *    トップが「ランキングを見せるページ」だと /ranking と食い合う。
 *    「サイトの案内図」に徹することで、トップは
 *    ブランド検索と回遊クエリだけを受け止めるようになる。
 *
 * ② クロール導線
 *    Googlebotはトップページを最も高い頻度で訪れる。
 *    そこから主要な一覧ページ全てへ1クリックで到達できるようにしておくと、
 *    その先の企業詳細ページまでの深さが浅くなり発見されやすくなる。
 *    （フッターにもリンクはあるが、本文中のリンクの方が強く評価される）
 */

/**
 * 【カードをやめて3列のリンク集に】
 * 以前は15枚のカード（アイコン＋説明文）を並べていたが、行き先を選ぶ場所としては
 * 一覧性が低く、画面を何度もスクロールさせていた。
 * 「ランキング」「手取り・貯金」「企業を探す」の3つに分け、文字のリンクだけを並べる。
 * リンク自体はすべて残しているので、トップから各ページへのクロール導線は変わらない。
 */
const GROUPS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "ランキング",
    links: [
      { href: "/ranking", label: "初任給" },
      { href: "/ranking/annual", label: "想定年収" },
      { href: "/ranking/average", label: "平均年収" },
      { href: "/ranking/growth", label: "伸び率" },
      { href: "/ranking/balanced", label: "初任給×平均年収" },
    ],
  },
  {
    title: "手取り・貯金",
    links: [
      { href: "/simulator", label: "手取りシミュレーター" },
      { href: "/take-home", label: "手取り早見表" },
      { href: "/take-home/annual", label: "年収別の手取り" },
      { href: "/savings", label: "貯金の目安" },
    ],
  },
  {
    title: "企業を探す",
    links: [
      { href: "/companies", label: "企業一覧" },
      { href: "/industries", label: "業界別" },
      { href: "/lists", label: "条件別" },
      ...GRAD_PAGE_GRADS.map((g) => ({ href: `/grad/${g}`, label: `${String(g).padStart(2, "0")}卒向けまとめ` })),
    ],
  },
]

export function SiteGuide() {
  return (
    <section className="py-10 md:py-14 border-t">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-xl md:text-2xl font-bold mb-5 md:mb-6">目的から探す</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 md:gap-8">
            {GROUPS.map((g) => (
              <div key={g.title}>
                <h3 className="text-sm font-bold text-foreground pb-2 mb-1 border-b">{g.title}</h3>
                <ul>
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="block py-1.5 text-[15px] text-primary hover:underline">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * 【E-E-A-T】データの出どころと算出方法の説明。
 *
 * 給与情報はYMYL（お金に関わる領域）に近く、
 * 「誰がどの一次情報を使って作ったか」が評価に直結する。
 * この説明はトップページ固有の文章であり、
 * ランキングページのリード文とは切り口が重ならないようにしている
 * （あちらは「相場と傾向の解説」、こちらは「データの素性の開示」）。
 */
export function DataPolicy() {
  return (
    <section id="data-policy" className="py-14 md:py-20 border-t scroll-mt-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-xl md:text-3xl font-bold mb-6 text-center">
            このサイトのデータについて
          </h2>

          <div className="space-y-6">
            <div>
              <h3 className="font-bold text-foreground mb-2 text-[16px] md:text-lg">
                初任給データの出どころ
              </h3>
              <p className="text-[16px] md:text-base text-muted-foreground leading-[1.95]">
                各企業が公開している採用ページ・募集要項に記載された金額を、
                職種ごとに個別に収集しています。同じ企業でも職種によって初任給が異なる場合は、
                それぞれ別の行として掲載しています。{FISCAL_YEAR}年度の募集内容に基づき、
                1時間ごとに最新のデータへ更新されます。
              </p>
            </div>

            <div>
              <h3 className="font-bold text-foreground mb-2 text-[16px] md:text-lg">
                平均年収・業績データの出どころ
              </h3>
              <p className="text-[16px] md:text-base text-muted-foreground leading-[1.95]">
                平均年収・売上高・営業利益・従業員数は、金融庁のEDINETで公開されている
                有価証券報告書から取得しています。
                {/* 有報の提出義務は原則として上場企業にあるため、
                    この数値は上場企業の水準である。母集団を書かないと
                    日本企業全体の相場だと誤解される。 */}
                {LISTED_COMPANY_NOTE}
                一人あたりの売上高などの指標は連結従業員数を
                もとに算出しているため、持株会社のように単体と連結で人数が大きく異なる企業では
                実態とずれることがあります。その場合は各企業のページで注意書きを表示しています。
              </p>
            </div>

            <div>
              <h3 className="font-bold text-foreground mb-2 text-[16px] md:text-lg">
                掲載企業の偏りについて
              </h3>
              <p className="text-[16px] md:text-base text-muted-foreground leading-[1.95]">
                当サイトは初任給の高い企業を中心に収録しているため、掲載企業の平均は
                日本全体の相場より高く出ます。世間一般の水準は
                {MARKET_BENCHMARK.surveyName}が示すとおり、
                大学卒で月額{MARKET_BENCHMARK.universityGraduate.toLocaleString()}円
                （{MARKET_BENCHMARK.yearLabel}）です。
                相場を知りたい場合はこの数値を、高待遇の企業を探したい場合は
                当サイトのランキングを基準にしてください。
              </p>
            </div>

            <div>
              <h3 className="font-bold text-foreground mb-2 text-[16px] md:text-lg">
                手取り額の計算方法
              </h3>
              <p className="text-[16px] md:text-base text-muted-foreground leading-[1.95]">
                健康保険・厚生年金・雇用保険・所得税・住民税を額面から差し引いて算出した
                概算値です。扶養の有無や自治体、企業独自の控除によって実際の金額は前後します。
                目安としてご利用ください。
              </p>
            </div>
          </div>

          <p className="mt-8 text-center text-sm text-muted-foreground">
            <Link href="/about" className="underline hover:text-foreground transition-colors">
              サイトの運営方針について詳しく見る
            </Link>
          </p>
        </div>
      </div>
    </section>
  )
}
