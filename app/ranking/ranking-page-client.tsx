"use client"

import React, { useState, useMemo, useEffect, CSSProperties } from "react"
import Link from "next/link"
import Image from "next/image"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search, RefreshCw, AlertCircle, ArrowRightIcon, ChevronDown, ChevronRight, TrendingUpIcon } from "lucide-react"
import { AdBanner } from "@/components/ad-banner"
import { useRankingData } from "@/hooks/use-sheets-data"
import type { CompanyData } from "@/lib/sheets"
import { CompanyLogo } from "@/components/company-logo"
import { buildAllListDefinitions } from "@/lib/list-definitions"
import { buildCardFinancialMetrics, LISTED_COMPANY_NOTE } from "@/lib/financials"
import { buildRankingFaq, type RankingSummary } from "@/lib/ranking-summary"
import { MARKET_BENCHMARK, buildMarketComparison, buildRankingLead, type LeadBlock } from "@/lib/market-benchmark"
import { FISCAL_YEAR, TARGET_GRAD_LABEL, TARGET_GRAD_YEAR_SHORT } from "@/lib/config"
import { NO_DATA, isBlankValue, formatWithUnit, formatYear } from "@/lib/format"
// 【バンドル削減】集計ロジックを含む lib/metric-rankings は import しない。
// ここで必要なのはパスとラベルだけなので、軽量な定義ファイルだけを読む。
import { METRIC_RANKING_LINKS } from "@/lib/metric-ranking-links"

type RankingType = "annual" | "monthly" | "base"

const rankingTypes: { id: RankingType; label: string; description: string }[] = [
  {
    id: "monthly",
    label: "初任給",
    description:
      "月々の給与額面（固定残業代や手当を含む）に基づくランキングです。毎月の生活に直結する金額で、手取りの目安を知りたい方向け。住宅手当などの固定手当を含む場合があります。",
  },
  {
    id: "annual",
    label: "想定年収",
    description:
      "賞与（ボーナス）や残業代まで含めた、新卒入社1年目の想定年収ランキングです。月額が同水準でも賞与で年収差が大きく開くため、初任給ランキングとは順位が入れ替わります。理論値のため実際の支給額とは異なる場合があります。",
  },
  { id: "base", label: "基本給", description: "各種手当を含まない、基本給の高さに基づいたランキングです。企業の安定性や給与体系の基礎を知る上での参考になります。" },
]

/**
 * リード文の中の数値（金額・％・社数）を強調表示に変換する。
 *
 * 【意図】競合の上位サイトはいずれも本文中の重要な数字を色や太字で立たせている。
 * 自動生成の文章をそのまま流すと数字が地の文に埋もれ、
 * データサイトとしての説得力が出ないため、描画時にハイライトする。
 *
 * dangerouslySetInnerHTML は使わず、Reactノードの配列を返す（XSS耐性）。
 */
const highlightNumbers = (text: string): React.ReactNode[] => {
  // 「262,300円」「+5.6%」「157社」「約1.4倍」などにマッチ
  const SPLIT = /([+＋]?[\d,]+(?:\.\d+)?(?:円|%|社|倍))/g
  // 【注意】判定用は g フラグを付けない。
  // g付き正規表現の .test() は lastIndex を保持するため、
  // 同じインスタンスを繰り返し使うと結果が交互にずれる。
  const IS_NUMBER = /^[+＋]?[\d,]+(?:\.\d+)?(?:円|%|社|倍)$/
  return text.split(SPLIT).map((part, i) =>
    IS_NUMBER.test(part) ? (
      <strong key={i} className="font-bold text-foreground">
        {part}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  )
}

/**
 * リード文（小見出し＋本文）をまとめて描画する。
 *
 * ランキング一覧の前と後ろの2か所で同じ体裁を使うため、
 * 部品として切り出している。片方だけ手を入れて
 * 見た目がずれることを防ぐ目的。
 */
const LeadBlocks = ({
  blocks,
  variant = "lead",
}: {
  blocks: LeadBlock[]
  /**
   * lead    … ページ冒頭。記事の書き出しとして控えめな見出し
   * section … 一覧の下の解説セクション。周囲のh2と同じ大きさに揃える
   */
  variant?: "lead" | "section"
}) => (
  <div className={variant === "lead" ? "space-y-6 text-left" : "space-y-3"}>
    {blocks.map((block, i) => (
      <div key={i}>
        {/* 小見出しに結論を書き、本文は補足に徹する。
            文章だけを並べると長さに圧倒されて読まれないため、
            読み飛ばしても要点が拾える構成にしている。 */}
        {/* jp-heading: スマホでは端まで詰めて折り返す。
            h2の既定（text-wrap: balance）のままだと1行の文字数が
            削られ、鉤括弧の途中で割れて読みにくくなる。 */}
        <h2
          className={
            variant === "lead"
              ? "jp-heading text-[17px] md:text-lg font-bold text-foreground mb-2 leading-snug"
              : // 【mb-3】以前は下余白が無く、見出しのすぐ下に本文が貼り付いていた。
                // 同じ解説エリアの小見出し（「同じ大卒でも、企業規模で…」など）は
                // space-y-3 で見出しと本文の間を12px空けているので、それに揃える。
                "jp-heading text-xl md:text-2xl font-bold text-primary leading-snug mb-3"
          }
        >
          {highlightNumbers(block.heading)}
        </h2>
        {variant === "lead" ? (
          <LeadBody body={block.body} />
        ) : (
          <p className="text-[15px] md:text-base leading-relaxed text-muted-foreground">
            {highlightNumbers(block.body)}
          </p>
        )}
      </div>
    ))}
  </div>
)

/**
 * ページ冒頭のリード文の本文。
 *
 * 【スマホは2行で止める】全文だと7行あり、ランキング本体を押し下げていた。
 * line-clamp で見た目だけ2行に切り、「続きを読む」で開く。
 * 文章は最初からHTMLに全文入っているので、検索エンジンには従来どおり読まれる。
 * PC（md以上）は幅があるので常に全文を出し、ボタンも出さない。
 */
function LeadBody({ body }: { body: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <p
        className={`text-[16px] md:text-base leading-[2.05] text-muted-foreground md:line-clamp-none ${
          open ? "" : "line-clamp-2"
        }`}
      >
        {highlightNumbers(body)}
      </p>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="md:hidden mt-0.5 text-[14px] font-semibold text-primary"
        >
          続きを読む
        </button>
      )}
    </div>
  )
}

/**
 * 日本語の見出しを、指定した文節の区切りで折り返す。
 *
 * 【なぜ必要か】
 * word-break: auto-phrase（文節で自動的に折る）はChrome系だけの機能で、
 * WebKitは非対応。iOSはブラウザの種類を問わず全てWebKitで描画されるため、
 * iPhoneでは意味の切れ目を無視して「引き上／げ」のように割れてしまう。
 *
 * 自動判定に任せず、折ってよい位置を <wbr> で明示する。
 * <wbr> は全ブラウザが対応しているので、iOSでも意図どおりに折れる。
 * 併せて見出しに .jp-phrase（keep-all）を付けて、
 * ここで示した位置以外では折れないようにする。
 *
 * 使い方: <JpPhrases parts={["なぜ今、", "初任給の引き上げが", "相次いでいるのか"]} />
 * 区切りは「読点のあと」「助詞のあと」など、声に出して切れる位置にする。
 */
const JpPhrases = ({ parts }: { parts: string[] }) => (
  <>
    {parts.map((part, i) => (
      <React.Fragment key={i}>
        {i > 0 && <wbr />}
        {part}
      </React.Fragment>
    ))}
  </>
)

const calculateDescriptionPosition = (index: number, total: number) => {
  // 常に中央に配置するため、固定値50を返す。0に近いほど右、100に近いほど左に寄る。
  return 12.3;
}

interface CompanyCardProps {
  company: CompanyData;
  index: number;
  selectedRanking: RankingType;
}

const CompanyCard = ({
  company,
  index,
  selectedRanking,
}: CompanyCardProps) => {

  // 財務指標。カードには onCard: true の3項目（売上高・営業利益率・一人当たり営業利益）だけを出す。
  // スプシに列が無い企業では空配列になり、下段の財務エリアごと非表示になる。
  const financials = buildCardFinancialMetrics(company);

  const descriptionPosition = calculateDescriptionPosition(index, 0)
  const salaryValue =
    selectedRanking === "annual"
      ? company.annualSalary
      : company.baseMonthly ?? company.monthlySalary ?? company.baseSalary

  const unit = selectedRanking === "annual" ? "年" : "月"

  const isNumberValue = typeof salaryValue === 'number' && Number.isFinite(salaryValue) && salaryValue > 0;
  // スプシの賃金セルが空欄のとき parseSalaryValue は null を返す。
  // 従来はそれをそのまま描画していたため、ラベルだけ残って値が消え、
  // salaryUrl がある企業では「中身が空のリンク」になっていた。
  const isSalaryBlank = isBlankValue(salaryValue);

  /**
   * 【もう一方の金額も添える】初任給ランキングでは想定年収を、想定年収ランキングでは初任給を
   * 小さく並べる。月額だけ・年額だけでは賞与の差が見えず、2つのランキングを行き来しないと
   * 比べられなかったため。主役（並べ替えの基準）は従来どおり大きな青い数字のまま。
   */
  const mainLabel = rankingTypes.find((r) => r.id === selectedRanking)?.label
  const otherLabel = selectedRanking === "annual" ? "初任給" : "想定年収"
  const otherUnit = selectedRanking === "annual" ? "月" : "年"
  const otherValue =
    selectedRanking === "annual"
      ? company.baseMonthly ?? company.monthlySalary ?? company.baseSalary
      : company.annualSalary
  const otherIsNumber = typeof otherValue === "number" && Number.isFinite(otherValue) && otherValue > 0
  const otherDisplay = otherIsNumber
    ? `¥${(otherValue as number).toLocaleString()}`
    : isBlankValue(otherValue)
      ? NO_DATA
      : String(otherValue)

  const SalaryDisplay = ({ isMobile = false }: { isMobile?: boolean }) => {
    // データ無しは "-" を控えめな色で置く。単位（/月・/年）も呼び出し側で抑止する。
    if (isSalaryBlank) {
      return (
        <span
          className={
            (isMobile ? "text-[16px]" : "text-[22px] leading-tight") + " font-bold text-muted-foreground"
          }
        >
          {NO_DATA}
        </span>
      );
    }

    const valueComponent = (
      <span className={
        isNumberValue
          ? (isMobile ? "text-[16px]" : "text-[22px] leading-tight") + " font-bold text-primary"
          : (isMobile ? "text-sm" : "text-base") + " font-semibold text-primary"
      }>
        {isNumberValue ? `¥${(salaryValue as number).toLocaleString()}` : salaryValue}
      </span>
    );

    // 【出典リンクを置かない理由】
    // 以前はここで salaryUrl へのリンクを描画していたが、2つの問題があった。
    //
    // ① 条件が `!isNumberValue` だったため、初任給が数値で入っている
    //    ほとんどの企業では、そもそもリンクが出ていなかった。
    // ② スマホのカードは全面が詳細ページへのリンク（absolute inset-0）
    //    になっている。その下にリンクを置いても上の層に覆われて押せない。
    //    見えるのに押せないリンクは、無いより悪い。
    //
    // 一覧は50社を見比べる場所で、1社あたり40pxの出典ボタンを足すと
    // カード全体で2,000px伸びる。せっかく230px→98pxまで詰めた意味が無くなる。
    //
    // 出典は企業詳細ページの「この金額の出典」ボタンに一本化する。
    // 出典を確認したい人は、その企業を詳しく見ようとしている人なので、
    // 詳細ページまで来る。
    return valueComponent;
  };

  // 【Cardの上下余白】Cardの既定は py-6（上下24pxずつ）。
  // スマホではこの48pxがまるごと空白として乗り、カードが
  // 実測230pxまで膨らんで「スカスカ」に見える原因になっていた。
  // スマホは各レイアウト側で余白を持つため py-0 にし、
  // PCは従来どおり py-6 を維持する。
  return (
    // 【スマホは罫線で区切った行】枠・角丸・影を外し、下罫線だけで区切る。
    // 外側の枠は一覧のラッパー側が持つ。PC（lg以上）は従来どおりカード。
    <Card className="py-0 gap-0 max-lg:gap-0 max-lg:rounded-none max-lg:border-0 max-lg:border-b max-lg:bg-transparent max-lg:shadow-none max-lg:hover:shadow-none max-lg:hover:transform-none">
      {/* PC (lg以上) 用のレイアウト */}
      <div className="hidden lg:block">
        {/*【PCカードを縮めた】1社に約200pxを使い、一度に3〜4社しか見えなかった。
            構成（順位・ロゴ・社名・タグ・金額・従業員数・ボタン・下段の業績）はそのままに、
            文字・順位の丸・ロゴ・余白を小さくして約125pxにする。
              社名 20→16px / 金額 30→22px / 業績の数字 14→13px / ラベル類 12px
              順位の丸・ロゴ 64→44px / ボタン 36→32px / 上下の余白 各14px
            12pxより小さい文字は使わない。金額と社名は太字のままにして先に目に入るようにする。
            スマホは別レイアウト（下）で、サイズは変えていない。 */}
        <CardContent className="px-5 py-[14px] flex flex-col">
          {/* --- 上段エリア --- */}
          <div className="flex flex-grow flex-col md:flex-row md:items-center md:justify-between gap-0">
            {/* 左側: 企業情報 */}
            <div className="flex items-center gap-3.5">
              {/* 【順位バッジ】全順位を同じ塗りの青丸にすると生成UIのダミー感が出るため、
                  メダル圏（1〜3位）だけ塗り、4位以下は白地＋枠線で番号を落ち着かせる */}
              <div className={`flex items-center justify-center w-11 h-11 rounded-full font-bold text-lg shrink-0 ${(company.rank || index + 1) <= 3 ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"}`}>
                {company.rank || index + 1}
              </div>
              <CompanyLogo
                logo={company.logo}
                domain={company.domain}
                company={company.company}
                size={44}
                className="w-11 h-11 rounded-lg object-contain"
              />
              <div>
                <h3 className="text-base font-bold text-foreground leading-snug">{company.company}</h3>
                <div className="flex flex-wrap gap-1 mt-1">
                  {company.industry.split('/').map((industry: string, i: number) => (
                    <Badge key={i} variant="secondary" className="text-xs">{industry}</Badge>
                  ))}
                </div>
              </div>
            </div>
            {/* 右側: 給与・従業員数・ボタン */}
            <div className="flex-shrink-0 flex flex-wrap justify-start md:justify-end items-center gap-x-1 gap-y-4">
              {/*【PC：2つの金額を横に並べる】主役の金額の左に、もう一方を一回り小さく置く。
                  カードの高さは変えない。 */}
              {/* 2つを隙間なく続けて置き、まとまりごと右寄せにする（主役の金額の右端は全カードでそろう） */}
              <div className="flex items-end justify-end gap-5 w-[20rem]">
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">{otherLabel}</p>
                  <p className="text-[15px] font-semibold text-foreground tabular leading-tight whitespace-nowrap">
                    {otherDisplay}
                    {otherIsNumber && <span className="text-xs font-normal text-muted-foreground">/{otherUnit}</span>}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">{mainLabel}</p>
                  <div className="flex items-baseline justify-start md:justify-end">
                    <SalaryDisplay />
                    {isNumberValue && <span className="ml-0 text-xs font-normal text-muted-foreground">/{unit}</span>}
                  </div>
                </div>
              </div>
              {/* 従業員数・設立。ボタン列との間に余白を作るため pr-4 を入れる
                  （以前は gap-x-1 のみで「詳しく見る」と接触して窮屈だった） */}
              <div className="text-left md:text-right w-28 pr-4">
                <p className="text-xs text-muted-foreground">従業員数</p>
                {/* 【空欄の扱い】スプシが空だと従業員数は "?"、設立年は 0 になる。
                    そのまま出すと「?人」「設立: 0年」という誤情報に見えるため、
                    lib/format.ts で単位ごと "-" に置き換える。 */}
                <p className="text-[13px] font-semibold text-foreground">{formatWithUnit(company.employees, "人")}</p>
                <p className="text-xs text-muted-foreground">設立: {formatYear(company.founded)}</p>
              </div>
              {/* 詳細ページへの導線。
                  【保存ボタンを外した理由】一覧は「どの企業が高いか」を
                  見比べる場所であって、各社を吟味する場所ではない。
                  保存したくなるのは詳細ページを読んだあとなので、
                  操作はそちらに移した（components/favorite-company-button.tsx）。 */}
              <div className="w-32">
                {company.id && (
                  <Button asChild size="sm" className="w-full h-8 text-[13px] font-semibold">
                    <Link href={`/companies/${company.id}`}>
                      詳しく見る
                      <ArrowRightIcon className="ml-1 h-3.5 w-3.5" />
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          </div>
          {/* --- 下段エリア: 業績データと説明文を横一列に並べる ---
              【重要】指標側を nowrap + 自然幅にしておくこと。
              以前は各指標に max-w-[13rem] を付けていたため3項目で約700pxを占有し、
              説明文が入りきらずに下の行へ折り返っていた。
              指標は内容ぴったりの幅（w-fit）にし、余った幅を説明文に渡す。
              pl-[58px] は「順位バッジ(w-11=44px) + gap-3.5(14px)」でロゴ左端と揃う位置。 */}
          {(financials.length > 0 || company.description) && (
            /* pr-[148px] で、説明文の右端を上段の「従業員数・設立」の文字の右端にそろえる。
               内訳：ボタン列 w-32(128px) ＋ 列の間 gap-x-1(4px) ＋ 従業員数欄の pr-4(16px) ＝ 148px。
               ボタン・従業員数欄の幅や間隔を変えたときは、この値も直すこと。 */
            <div className="mt-2.5 pt-2.5 border-t pl-[58px] pr-[148px] flex items-center justify-between gap-8">
              {/* 左: 業績データ。折り返さず自然幅に収める */}
              {financials.length > 0 && (
                <div className="flex items-start gap-x-7 shrink-0">
                  {financials.map((m) => (
                    <div key={m.key} className="whitespace-nowrap">
                      <p className="text-xs text-muted-foreground">{m.label}</p>
                      <p className="text-[13px] font-semibold text-foreground">{m.value}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* 右: 説明文。残り幅に収まるよう flex-1 + min-w-0 で制御する */}
              {company.description && (
                <p className="flex-1 min-w-0 text-xs text-muted-foreground leading-relaxed text-right">
                  {company.description}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </div>
      {/* スマホ・タブレット (lg未満) 用のレイアウト
          ------------------------------------------------------------------
          【カード全体をタップ領域にする】
          以前は「詳しく見る」と「保存」の2つを全幅ボタンとして縦に積んでいた。
          実測するとボタン領域がカード高の49%を占め、情報領域48%を上回っていた。
          ランキングなのに1画面に2〜3社しか入らず、順位を比較しづらい。

          ボタンを廃止し、カードのどこを押しても詳細ページへ行くようにする。

          【実装上の注意】
          <a> の中に <button>（保存）を入れるのはHTMLとして不正で、
          キーボード操作と読み上げが壊れる。
          そこでリンクは absolute inset-0 の透明な面として本文の上に敷き、
          保存ボタンだけ z-index をさらに上げて重ねる。
          こうすればリンクと保存ボタンは入れ子にならず兄弟の関係になる。
          カードあたりのリンクも1本のままなのでクロール上も増えない。 */}
      {/* 【上下の余白】下だけ少し厚くする（上16px / 下20px）。
          カード同士の隙間を6pxまで詰めたぶん、区切りは
          カード内側の余白で作る。下がわずかに広いほうが
          1枚のまとまりとして見え、次のカードとの境目もはっきりする。 */}
      {/* 上下13px。詰めすぎると行どうしが窮屈に見えるため、10pxから少し戻した */}
      {/* 金額が2つになって行が詰まるため、上下を13px→15pxに広げた */}
      <div className="relative px-3 py-[15px] md:px-6 md:py-4 lg:hidden">
        {/* 透明なリンク面。見た目は持たず、タップ領域と読み上げのためだけに置く。
            aria-label が無いと中身が空のリンクとして読み上げられてしまう。 */}
        {company.id && (
          <Link
            href={`/companies/${company.id}`}
            aria-label={`${company.company}の初任給・年収の詳細を見る`}
            className="absolute inset-0 z-[1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          />
        )}

        {/* 【1行に詰めた構成】順位・ロゴの右に、社名と金額を2段で積む。
            以前は金額を独立した下段に置いていたため1社あたりの高さが大きく、
            1画面に入る社数が少なかった。金額を社名の右下に寄せて約3割短くする。
            順位の丸とロゴも少し小さくし、詰めた行の中で目立ちすぎないようにしている。 */}
        <div className="flex items-center gap-2.5">
          <div className={`flex items-center justify-center w-[30px] h-[30px] rounded-full font-bold text-[13px] flex-shrink-0 ${(company.rank || index + 1) <= 3 ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"}`}>
            {company.rank || index + 1}
          </div>
          <CompanyLogo
            logo={company.logo}
            domain={company.domain}
            company={company.company}
            size={34}
            className="w-[34px] h-[34px] rounded-lg object-contain flex-shrink-0"
          />
          {/* ml-1：ロゴと社名の間を10px→14pxに広げる */}
          <div className="min-w-0 flex-1 text-left ml-1">
            <h3 className="text-[15px] font-bold text-foreground leading-snug text-balance">{company.company}</h3>
            {/*【スマホ：2つを続けて左揃え】主役の金額のすぐ右に、もう一方を続けて置く（PCと同じ並び）。
                ラベルは数字の上。矢印だけ右端に寄せる。 */}
            <div className="mt-0.5 flex items-end gap-4">
              <div className="min-w-0">
                <div className="text-[11px] leading-tight text-muted-foreground">{mainLabel}</div>
                <SalaryDisplay isMobile />
              </div>
              <div>
                <div className="text-[11px] leading-tight text-muted-foreground">{otherLabel}</div>
                <div className="text-[14px] font-semibold text-foreground tabular whitespace-nowrap">{otherDisplay}</div>
              </div>
              {/* 行全体が押せることを示す目印（リンクは上の透明な面が担う） */}
              {company.id && (
                <ChevronRight className="ml-auto h-4 w-4 mb-0.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
              )}
            </div>
          </div>
        </div>

        {/*【説明文】H列に文章があるときだけ。2行で打ち切り、行の高さを揃える。
            左端は社名の列（順位30px＋間隔10px＋ロゴ34px＋間隔14px＝88px）に揃える。 */}
        {/* 説明文は11px。text-xs はスマホで13pxに底上げされるため実寸で指定する */}
        {company.description && (
          <p className="mt-1 pl-[88px] text-[11px] leading-relaxed text-muted-foreground line-clamp-2">
            {company.description}
          </p>
        )}
      </div>
    </Card>
  );
};

export function RankingPageClient({
  initialData,
  initialError,
  industryList,
  summary,
  updatedLabel,
  rankingType,
}: {
  initialData: CompanyData[];
  initialError: string | null;
  industryList: string[];
  summary: RankingSummary | null;
  updatedLabel: string;
  /**
   * 【SEO・テーマ分散の解消】
   * 以前は1つのURLでタブ切り替えしていたため、検索エンジンから見て
   * 「初任給のページなのか年収のページなのか」が曖昧になっていた。
   * ランキング種別をURL（ルート）ごとに固定し、
   *   /ranking        … 初任給ランキング
   *   /ranking/annual … 想定年収ランキング
   * と独立させることで、それぞれが個別に検索評価を受けられるようにする。
   */
  rankingType: RankingType;
}) {
  const [searchTerm, setSearchTerm] = useState("")
  // 種別はURLで決まるため状態として持たない
  const selectedRanking = rankingType
  const [selectedIndustry, setSelectedIndustry] = useState<string | null>(null)
  const [isIndustryFilterOpen, setIsIndustryFilterOpen] = useState(false)
  const { data: companies, loading, error, refreshData } = useRankingData(selectedRanking, {
    // 種別はURLごとに固定（selectedRanking === rankingType が常に成立）なので、
    // SSRで埋め込んだ初期データをそのままSWRの初期値にする。
    // 以前の「monthlyのみfallback」はタブ切り替え時代の名残で、
    // /ranking/annual だけ毎回クライアントが全件を取り直す無駄が残っていた。
    fallbackData: initialData,
  })
  
  const sortedAndFilteredCompanies = useMemo(() => {
    return [...companies]
      .filter(
        (company) => {
          const matchesSearch = 
          company.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
          company.industry.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (company.description && company.description.toLowerCase().includes(searchTerm.toLowerCase()));
          const matchesIndustry = !selectedIndustry || company.industry.split('/').includes(selectedIndustry);
          return matchesSearch && matchesIndustry;
        }
      )
      .sort((a, b) => a.rank - b.rank)
  }, [companies, searchTerm, selectedIndustry]);

  /**
   * 【表示件数の制限】
   *
   * 以前は絞り込み結果を全件そのまま描画していた。1社あたりのカードは
   * PC用33要素＋モバイル用34要素の計67要素あり、157社では約10,500要素になる。
   * Lighthouseが「過大なDOM」と判定する閾値は1,400要素なので7倍以上の状態だった。
   *
   * さらに6枚ごとに広告を挟んでいるため、157社では26枚のAdBannerが同時に
   * マウントされ、1回の表示で26回 adsbygoogle.push() が走っていた。
   * 外部スクリプトの実行は静的なDOMより遥かに重く、速度への影響が大きい。
   *
   * 初期表示を50社に絞り、続きはボタンで読み込む方式にする。
   * ・初期DOM      約10,500要素 → 約3,350要素
   * ・初期の広告枠  26枚 → 8枚
   *
   * 【SEOへの影響】51位以降がHTMLから消えるが、
   * 全社への内部リンクは /companies（掲載企業一覧）が担っており、
   * 各社は sitemap にも個別に載っているためクロール経路は失われない。
   * また「初任給が高い企業ランキング」という検索意図は上位50社で満たせる。
   */
  const INITIAL_VISIBLE = 50
  const LOAD_MORE_STEP = 50
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE)

  // 検索語・業界フィルタが変わったら表示件数を初期値に戻す。
  // これをしないと「絞り込んだのに前回の展開状態が残る」挙動になる。
  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE)
  }, [searchTerm, selectedIndustry, selectedRanking])

  const displayedCompanies = useMemo(
    () => sortedAndFilteredCompanies.slice(0, visibleCount),
    [sortedAndFilteredCompanies, visibleCount],
  )
  const remainingCount = sortedAndFilteredCompanies.length - displayedCompanies.length

  // クロス条件ページへのリンク（該当数の多い順に上位12件）
  const listLinks = useMemo(() => buildAllListDefinitions(initialData).slice(0, 12), [initialData])

  // FAQ。サーバー側のFAQPage構造化データと同じ関数・同じ入力で生成するため内容が一致する
  const rankingFaq = useMemo(
    () => (summary ? buildRankingFaq(summary, FISCAL_YEAR) : []),
    [summary],
  )

  // 公的統計（厚労省）との比較文。掲載企業が高給側に偏っている事実を明示する
  const marketComparison = useMemo(
    () => (summary ? buildMarketComparison(summary.avgMonthly, summary.withMonthly) : null),
    [summary],
  )

  // 【SEO】記事型のリード文。検索上位の就活メディアはいずれも表の前に
  // 「相場 → このページのデータ → 高い企業の特徴 → 注意点」の導入を置いている。
  // 初任給ランキング（月額）でのみ表示し、年収ランキングでは文脈が変わるため出さない。
  const leadBlocks = useMemo(
    () =>
      summary && selectedRanking === "monthly"
        ? buildRankingLead({
            listedCount: summary.withMonthly,
            avgMonthly: summary.avgMonthly,
            medianMonthly: summary.medianMonthly,
            topCompany: summary.topCompany,
            topMonthly: summary.topMonthly,
            over30: summary.over30,
            over40: summary.over40,
            topIndustries: summary.industryAverages.slice(0, 3),
            fiscalYear: FISCAL_YEAR,
            gradLabel: TARGET_GRAD_LABEL,
          })
        : [],
    [summary, selectedRanking],
  )

  // 【配置】リード文を一覧の前後に振り分ける。
  // 全文を冒頭に置くとスマホで約830pxを占め、1位が見えるまで
  // 2.3画面ぶんスクロールが必要だった。ランキングを見に来た人にとって
  // これは邪魔でしかない。
  // 相場の話（＝検索意図への回答）だけ前に残し、
  // 業界の傾向や読み方の注意は一覧を見たあとに読んでもらう。
  const leadBefore = useMemo(() => leadBlocks.filter((b) => b.placement === "before"), [leadBlocks])
  const leadAfter = useMemo(() => leadBlocks.filter((b) => b.placement === "after"), [leadBlocks])

  const currentError = initialError || error

  // 初期表示時にサーバーサイドでエラーが発生した場合
  if (initialError && initialData.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="py-8">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <Card>
              <CardContent className="p-12 text-center text-destructive">
                <h3 className="text-lg font-semibold text-foreground mb-2">データの取得に失敗しました</h3>
                <p className="text-muted-foreground mb-4">{initialError}</p>
                <Button onClick={() => window.location.reload()} variant="outline">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  ページを再読み込み
                </Button>
              </CardContent>
            </Card>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pb-8 md:pb-12">
        {/* 【ヒーロー】タイトル領域に背景を敷いて本文と明確に切り分ける。
            以前は白地に文字が並ぶだけで、上位サイトと比べて視覚的な起点が無かった。
            全幅の淡いグラデーション＋下端の罫線で「ここまでが導入」と伝わるようにする。 */}
        <div className="bg-gradient-to-b from-primary/[0.07] via-primary/[0.03] to-transparent border-b border-border/60">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
            <div className="max-w-5xl mx-auto text-center">
              {/*【バッジを外した理由】
                  「2026年最新データ・27卒・28卒向け」と書いていたが、
                  2026はすぐ下のH1に、卒業年度はH1の副題にそのまま出てくる。
                  つまりこのバッジ独自の情報は無く、装飾のためだけに
                  1行と余白を消費していた。

                  冒頭では同じ事実を1回だけ書く方針に揃える:
                    年号     … H1
                    卒業年度 … H1の副題
                    掲載社数 … H1の副題
                    更新日・出典 … 下の帯 */}

              {/* 【SEO】検索クエリは「初任給ランキング 2026」。
                  従来のH1は「初任給・年収ランキング」で年号が無く、
                  「初任給ランキング」も中黒で分断されていた。
                  クエリと同じ語順・表記をH1に含める。 */}
              {/* 【SEO】H1は「初任給が高い企業」という明確な検索意図に寄せる。
                  当サイトは高待遇企業に特化したデータセットなので、
                  一般的な「初任給ランキング」より競合が薄く、意図も一致する。 */}
              {selectedRanking === "annual" ? (
                <h1 className="text-2xl md:text-5xl font-bold text-balance mb-3 leading-tight text-primary">
                  新卒の想定年収が高い企業ランキング {FISCAL_YEAR}
                  <span className="block text-base md:text-2xl mt-1.5 font-bold text-foreground">
                    賞与を含めた1年目の年収で比較
                  </span>
                </h1>
              ) : (
                /*【文字サイズ】「初任給ランキング 2026」は全角8文字＋半角4文字。
                   24pxでは小さく見えるが、大きくしすぎると折り返す。
                   画面幅から逆算すると
                     375px端末（内容幅343px）… 28pxで約294px。収まる
                     320px端末（内容幅288px）… 28pxでは溢れるため26px
                   なので 375px を境に切り替える。
                   text-balance は付けない（2行に割る前提の指定のため）。 */
                <h1 className="text-[26px] min-[375px]:text-[28px] md:text-5xl font-bold mb-3 leading-tight text-primary">
                  初任給ランキング {FISCAL_YEAR}
                  {/* 【年号】実測で年号付きクエリは10位前後、年号なしは45位。
                      就活生は自分の卒業年度で検索するため、西暦も併記して
                      「初任給ランキング 2027」のようなクエリを直接狙う。 */}
                  <span className="block text-base md:text-2xl mt-1.5 font-bold text-foreground">
                    {TARGET_GRAD_YEAR_SHORT}向け・月30万円超の企業
                  </span>
                </h1>
              )}
              {/*【短縮】以前は
                   「27卒・28卒向けに、初任給の高い企業を厳選して掲載。
                     手取りや入社後の年収の伸びまで確認できます。」
                 と2文あったが、前半はバッジとH1副題で計3回書いていた内容だった。
                 このページにしか書けない後半（額面の先まで載せている点）だけ残す。 */}
              {/*【スマホだけ短くする】画面が狭いぶん、同じ文でも行数を食う。
                  「額面だけでなく、〜できます。」を体言止めに詰めて1行に収める。
                  PCは横幅に余裕があるので、読み心地のよい元の文のまま。
                  どちらもHTMLには入るが、表示されるのは常に片方だけ。 */}
              {/*【スマホでは出さない】H1の副題で「月30万円超の159社」と伝えており、
                  何のランキングかは既に分かる。狭い画面では、この一文を読ませるより
                  ランキング本体を早く見せるほうが役に立つ。
                  PCは縦に余裕があるので従来どおり表示する。 */}
              <p className="hidden md:block jp-lead text-[15px] md:text-lg text-muted-foreground leading-[1.8] max-w-3xl mx-auto">
                額面だけでなく、手取りと入社後の年収の伸びまで確認できます。
              </p>

              {/* 【E-E-A-T】更新日・出典・掲載社数を横並びで明示する。
                  上位サイト（GBase等）はいずれもタイトル直下にこの帯を置いており、
                  「誰がいつ何を根拠に作ったか」が一目で伝わる。
                  YMYL領域では信頼性の提示が検索評価にも直結する。 */}
              {/*【掲載社数を外した】この帯にも「掲載◯社」を出していたが、
                  H1の副題と、下の集計カードにも同じ数字が出ており計3回だった。
                  ここは更新日と出典（＝他で書いていない情報）に絞る。 */}
              {/*【スマホでは出さない】更新日と出典はE-E-A-Tの観点で価値があるが、
                  ランキングを見に来た人が最初に読む情報ではない。
                  スマホでは本体を優先し、PCでは従来どおり示す。
                  出典はページ下部の解説セクションと集計カードにも書いてある。 */}
              <div className="mt-4 hidden md:flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5" />
                  最終更新: {updatedLabel}
                </span>
                <span className="text-border">|</span>
                <span>出典: 各社採用情報・有価証券報告書</span>
              </div>
            </div>
          </div>
        </div>

        {/* --- ここから本文 --- */}
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-8 md:pt-10">
          <div className="max-w-5xl mx-auto">

            {/* 【SEO・最重要】記事型のリード文。
                データの表だけのページは「文章量が少ない」と判定され順位が伸びない。
                検索上位の就活メディアと同じく、表の前に
                「相場 → このページのデータ → 高い企業の特徴 → 注意点」を置く。
                全てスプシの集計値から自動生成しているため、企業が増減しても数字が追従する。

                【デザイン】以前はタイトル直下に段落をベタ書きしていて壁のように見えた。
                見出し付きのカードに入れ、最初の段落だけ大きくし、
                本文中の数値をハイライトすることで読み進められる形にしている。 */}
            {/* 【見出しなし】タイトル直下の文章は読者にとって自明に導入なので、
                「このページの要点」のようなラベルは置かない。
                記事型の競合（日本人材ニュース・WhiteCareer）も同様にリードは無題。
                h2 を消費せず、下部の解説セクションの見出しと競合しない利点もある。
                左のアクセント罫だけで導入部であることを視覚的に示す。 */}
            {/* 【可読性】スマホでの読みやすさを優先し、本文を17px・行間2.1に設定。
                text-[17px] のような任意値は globals.css のスマホ用底上げ（text-base等）の
                対象外になるため、ここで直接指定している。
                段落間の余白（space-y-5）も広めに取り、文章の塊が見分けやすいようにする。 */}
            {/* 【囲みを外した理由】枠線・背景・左のアクセント罫で囲むと、
                ページ冒頭に「装飾された箱」が並ぶ見た目になり、
                機械が組み立てた画面という印象が強くなっていた。
                リード文は記事の導入なので、背景そのままに文章として置く。
                読み手には普通の記事の書き出しに見えるほうが自然。 */}
            {/* 【冒頭に置くのは相場の話だけ】
                「初任給の相場はいくらか」は検索意図そのものなので冒頭で答える。
                業界の傾向と読み方の注意は一覧のあと（下部の解説セクション）に回し、
                ランキング本体が早く現れるようにしている。 */}
            {leadBefore.length > 0 && (
              <section className="mb-4 md:mb-6">
                <LeadBlocks blocks={leadBefore} />
              </section>
            )}

            {/* 【SEO】集計サマリー: 結論の1文は常時表示、業種別表は折りたたみ
                （details内のコンテンツも初期HTMLに含まれクローラーに読まれる） */}
            {summary && summary.avgMonthly !== null && (
              /* 【スマホは文字も余白も詰める】この集計と下の切り替えだけで
                 スマホの1画面を埋めていたため、数字22→18px・ラベル13→11pxに下げ、
                 余白も詰めて、ランキング本体を早く出す。PCは従来どおり。 */
              <div className="mb-3 md:mb-4 rounded-xl border bg-card p-3 md:p-4">
                {/*【何のデータかを直前に書く】
                    すぐ上のリード文が「大卒の平均初任給は262,300円（厚労省）」という
                    公的統計の話なので、続けて371,217円という数字が出ると、
                    同じ統計の続きだと誤解される。実際は母集団がまったく違う。

                    カードの直前に出典と母集団を置いて、read順に沿って誤解を断つ。
                    「全国平均ではない」と明示しないと、当サイトの平均が
                    日本の相場だと受け取られかねない（YMYL領域では致命的）。 */}
                <div className="mb-2 pb-1.5 md:mb-2.5 md:pb-2 border-b">
                  {/*【補足文を削除】以前はこの下に
                       「上の全国平均とは別のデータです。初任給の高い企業を中心に
                         収録しているため、世間の相場より高くなります。」
                     という2行があった。

                     見出しを「掲載」から「厳選」に変えたことで、
                     母集団が選別されたものだという性格は見出し自体が伝える。
                     2行を読ませなくても誤読は避けられる。 */}
                  <p className="text-[13px] md:text-sm font-bold text-foreground">
                    {/* 社数は書かない。企業を足すたびに数字が変わり、すぐ下の「掲載企業数」とも重複するため */}
                    当サイト厳選企業の集計
                  </p>
                </div>
                {/* 主要指標をカード化して一目で掴めるようにする。
                    文章だけだと数字が埋もれ、データサイトとしての説得力が出ない。 */}
                {/* 【スマホでの見え方】数字が18pxだとカードの余白ばかり目立っていた。
                    22pxまで上げ、ラベルとの間隔を詰めて数字を主役にする。
                    ¥368,230 のような8文字でも2列グリッドに収まる大きさ。 */}
                <div className="grid grid-cols-3 gap-1.5 md:gap-2.5 mb-1.5 md:mb-2.5">
                  <div className="rounded-lg bg-muted px-2 py-1.5 md:py-2 text-center">
                    <div className="text-[11px] md:text-xs text-muted-foreground mb-0.5">平均初任給</div>
                    <div className="text-[15px] min-[400px]:text-base md:text-2xl font-bold text-primary leading-tight">
                      ¥{summary.avgMonthly.toLocaleString()}
                    </div>
                  </div>
                  {summary.medianMonthly !== null && (
                    <div className="rounded-lg bg-muted px-2 py-1.5 md:py-2 text-center">
                      <div className="text-[11px] md:text-xs text-muted-foreground mb-0.5">中央値</div>
                      <div className="text-[15px] min-[400px]:text-base md:text-2xl font-bold text-foreground leading-tight">
                        ¥{summary.medianMonthly.toLocaleString()}
                      </div>
                    </div>
                  )}
                  {/*【掲載企業数の欄を外した】社数は企業を足すたびに変わり、
                      「厳選企業」という見出しの性格とも合わないため載せない。 */}
                  <div className="rounded-lg bg-muted px-2 py-1.5 md:py-2 text-center">
                    <div className="text-[11px] md:text-xs text-muted-foreground mb-0.5">40万円以上</div>
                    <div className="text-[15px] min-[400px]:text-base md:text-2xl font-bold text-foreground leading-tight">
                      {summary.over40}
                      <span className="text-[11px] md:text-sm font-normal text-muted-foreground">社</span>
                    </div>
                  </div>
                </div>

                {/*【削除済み】ここに
                     「【2026年度】掲載159社の平均初任給は月額371,217円（中央値360,000円）。
                       最高は霞ヶ関キャピタルの1,000,000円。35万円以上95社・30万円以上138社。」
                   という一文があった。

                   数値カードで既に見せている平均・中央値・掲載社数を、
                   すぐ下で文章として繰り返しているだけだった。
                   同じ数字を2回読ませることになり、機械が並べた画面に見えてしまう。

                   AI検索に引用させる目的で置いていたが、その役割は
                   ページ冒頭のリード文と、この下の解説セクションが担っている。 */}
                {summary.industryAverages.length > 0 && (
                  <details className="mt-1.5 md:mt-2">
                    <summary className="cursor-pointer text-[13px] md:text-[15px] font-semibold text-primary hover:underline">
                      業種別の平均初任給・調査概要を見る
                    </summary>
                    <div className="overflow-x-auto mt-3">
                      <table className="w-full text-sm">
                        <caption className="sr-only">業種別平均初任給（{FISCAL_YEAR}年度・当サイト調べ）</caption>
                        <thead>
                          <tr className="border-b text-muted-foreground">
                            <th scope="col" className="py-2 pr-4 text-left font-medium">業界</th>
                            <th scope="col" className="py-2 pr-4 text-right font-medium">掲載社数</th>
                            <th scope="col" className="py-2 text-right font-medium">平均初任給（月額）</th>
                          </tr>
                        </thead>
                        <tbody>
                          {summary.industryAverages.slice(0, 10).map((row) => (
                            <tr key={row.industry} className="border-b last:border-b-0">
                              <th scope="row" className="py-2 pr-4 text-left font-normal">
                                <Link href={`/industries/${encodeURIComponent(row.industry)}`} className="text-primary hover:underline">
                                  {row.industry}
                                </Link>
                              </th>
                              <td className="py-2 pr-4 text-right">{row.count}社</td>
                              <td className="py-2 text-right font-semibold">¥{row.avgMonthly.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
                      出典: 各社の新卒採用情報をもとに当サイト編集部が集計（{FISCAL_YEAR}年度・掲載3社以上の業界のみ表示）。
                      金額は固定残業代や諸手当を含む場合があります。初任給は多くの企業で前年同水準か引き上げ傾向のため、{TARGET_GRAD_LABEL}の企業選びの目安としてご活用ください。
                      最終更新: {updatedLabel}（データは自動更新）
                    </p>
                  </details>
                )}
              </div>
            )}

            {/* 検索・絞り込み（コンパクト化: ランキング1位がファーストビューに入るように） */}
            {/* 【スマホは詰める】Card既定の上下24pxずつ（py-6）が内側の余白に重なり、
                上に40px近い空白ができていた。スマホは py-0 にして内側だけで余白を持ち、
                文字・ボタン・検索欄も1段小さくする。PCは従来どおり。 */}
            <Card className="mb-4 py-0 gap-0">
              <CardContent className="px-3 py-3 md:px-5 md:py-4">
                <div className="flex flex-col gap-2 md:gap-2.5">
                  {/* 【意図】以前は小さなボタンが並ぶだけで「切り替えられる」ことに気づかれず、
                      初期表示の初任給しか見られていなかった。
                      枠で囲ったセグメント型トグルにし、見出しを添えて切り替えを明示する。 */}
                  <div>
                    <p className="text-[13px] md:text-sm font-semibold text-foreground mb-1.5 md:mb-2">
                      ランキングの種類を切り替え
                      {/* 補足はスマホでは出さない。トグル自体を見れば
                          切り替えられることは分かるため。 */}
                      <span className="ml-2 hidden md:inline font-normal text-muted-foreground">
                        （2種類を比べると企業選びの精度が上がります）
                      </span>
                    </p>
                    {/* 【SEO】状態切り替えではなく実際のページ遷移にする。
                        別URLの独立ページなので、検索エンジンにそれぞれ別テーマとして
                        認識され、内部リンクとしても機能する。 */}
                    {/* 【独立したボタンにした理由】
                        以前は外側の枠の中に2つを並べたセグメント型トグルで、
                        未選択側は枠も背景も持たない「ただのテキスト」だった。
                        そのため右の「想定年収」が押せる要素だと気づかれず、
                        もう一方のランキングへ移動してもらえていなかった。

                        外枠をやめ、2つとも自前の枠と背景を持つボタンにする。
                        選択で色が反転する（塗り ⇄ 薄い色）ので、
                        「2つあって、今はこちらが選ばれている」が一目で分かる。 */}
                    <div
                      aria-label="ランキングの種類"
                      className="grid grid-cols-2 gap-2 sm:inline-flex sm:gap-3"
                    >
                      {rankingTypes
                        .filter((type) => type.id !== "base")
                        .map((type) => {
                          const isSelected = selectedRanking === type.id
                          const href = type.id === "annual" ? "/ranking/annual" : "/ranking"
                          const cls = `sm:px-12 px-4 py-2 md:py-3 rounded-xl border-2 text-[15px] md:text-lg font-bold transition-all text-center ${
                            isSelected
                              // 選択中: 塗りつぶし。今どちらを見ているかを明示する
                              ? "bg-primary border-primary text-primary-foreground shadow-sm"
                              // 未選択: 薄く色を敷き、枠と文字も主色にする。
                              // これで「押せるボタン」に見え、押すと上の塗りと入れ替わる
                              : "bg-primary/5 border-primary/40 text-primary hover:bg-primary/10 hover:border-primary"
                          }`
                          // 選択中の項目はリンクにしない（自ページへの無意味なリンクを作らない）
                          return isSelected ? (
                            <span key={type.id} aria-current="page" className={cls}>
                              {type.label}
                            </span>
                          ) : (
                            <Link key={type.id} href={href} className={cls}>
                              {type.label}
                            </Link>
                          )
                        })}
                    </div>
                  </div>
                  {/* 種別の説明はスマホでは出さない。3〜4行を占めるわりに、
                      選んだタブのラベル（初任給／想定年収）で用は足りている。
                      固定残業代や手当の扱いは、下の解説セクションで詳しく書いている。 */}
                  <p className="hidden md:block text-[15px] leading-relaxed text-muted-foreground">
                    {rankingTypes.find((type) => type.id === selectedRanking)?.description}
                  </p>

                  {/*【削除】以前ここに「賞与を含めた『想定年収ランキング』も見る →」
                      （想定年収ページでは「初任給ランキング」も見る →）があった。
                      すぐ上の切り替えボタンと行き先が同じで、同じ機能が2つ並んでいた。 */}
                  <div className="relative">
                    <Search className="absolute left-3.5 md:left-4 top-1/2 -translate-y-1/2 h-4 w-4 md:h-5 md:w-5 text-muted-foreground" />
                    {/* text-base(16px)はスマホでも維持する。16px未満にすると
                        iPhoneが入力時に画面を自動で拡大してしまうため。高さだけ詰める。 */}
                    <Input
                      placeholder="企業名、業界などで検索..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 md:pl-12 h-10 md:h-11 text-base placeholder:text-xs md:placeholder:text-sm"
                    />
                  </div>
                  {industryList.length > 0 && (
                    <div className="border-t border-border pt-2 md:pt-3 space-y-2 md:space-y-3">
                      <Button
                        variant="outline"
                        size="lg"
                        onClick={() => setIsIndustryFilterOpen(prev => !prev)}
                        className="w-full md:w-auto h-9 md:h-10 font-semibold text-[14px] md:text-base"
                      >
                        業界で絞り込む
                        <ChevronDown className={`ml-2 h-4 w-4 md:h-5 md:w-5 transition-transform ${isIndustryFilterOpen ? 'rotate-180' : ''}`} />
                      </Button>
                      {isIndustryFilterOpen && (
                        <div className="flex flex-wrap gap-2">
                          {industryList.map((industry) => (
                            <Button
                              key={industry}
                              variant={selectedIndustry === industry ? "default" : "outline"}
                              size="sm"
                              onClick={() => setSelectedIndustry(prev => prev === industry ? null : industry)}
                            >
                              {industry}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 【導線】給与額以外の切り口で並べたランキングへ。
                      初任給と平均年収の順位はほとんど連動しないため、
                      「額面の順位」だけ見て離脱する読者をここで拾いたい。

                      【位置と折りたたみ】以前は検索バーより上に置いていたが、
                      4つのボタンが常に開いた状態でランキング本体を押し下げていた。
                      ここは「他の見方もある」と伝える補助の導線であって、
                      このページを開いた人が最初に用があるものではない。

                      業界で絞り込むの下に移し、既定では閉じておく。
                      <details> なので中身はHTMLに含まれ、検索エンジンからは
                      従来どおりリンクとして読まれる（クロール導線は維持される）。 */}
                  <details className="border-t pt-2 md:pt-3">
                    <summary className="cursor-pointer list-none">
                      <span className="inline-flex items-center gap-1.5 text-[13px] md:text-[15px] font-semibold text-foreground">
                        金額以外の切り口で並べる
                        <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform [details[open]_&]:rotate-180" />
                      </span>
                    </summary>
                    <p className="hidden md:block mt-1 text-sm text-muted-foreground">
                      初任給の順位と、入社後の年収の順位はほとんど一致しません。
                    </p>
                    <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                      {METRIC_RANKING_LINKS.map((link) => (
                        <Link
                          key={link.slug}
                          href={link.path}
                          className="group flex h-10 items-center justify-between gap-1 rounded-lg border bg-card px-3 text-[13px] font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                        >
                          {link.shortLabel}
                          <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>
                      ))}
                    </div>
                  </details>
                </div>
              </CardContent>
            </Card>

            {loading && companies.length === 0 ? (
              <div className="text-center py-12">
                <RefreshCw className="animate-spin h-8 w-8 text-primary mx-auto mb-4" />
                <p className="text-muted-foreground">データを読み込み中...</p>
              </div>
            ) : (
              /* 【カード間の隙間】6pxまで詰める。
                 隙間で区切りを作るのではなく、カード自身の枠線と
                 下側の余白で区切りを感じさせるほうが一覧が締まって見える。 */
              /* 【スマホは1枚の枠に罫線で並べる】カード同士の隙間をなくし、
                 外枠だけをここで持つ。PCは従来どおり6px間隔のカード。 */
              <div className="lg:space-y-1.5 max-lg:rounded-xl max-lg:border max-lg:bg-card max-lg:overflow-hidden">
                {displayedCompanies.map((company, index) => (
                  <React.Fragment key={`${selectedRanking}-${company.company}-${index}`}>
                    <CompanyCard
                      company={company}
                      index={index}
                      selectedRanking={selectedRanking}
                    />
                    {/* 【広告の間隔】6枚ごと（157社で26枚）→ 12枚ごと と絞りすぎたため
                        収益が落ちた。8枚ごとに戻す。
                        初期表示は50社なので広告は6枚。全件展開しても20枚で、
                        26枚だった頃より軽い。「もっと見る」で追加された分にも
                        同じ間隔で入るので、読み進めた読者ほど広告に触れる。 */}
                    {(index + 1) % 8 === 0 && <AdBanner />}
                  </React.Fragment>
                ))}

                {/* 【もっと見る】初期表示を50社に絞ってDOMと広告リクエストを削減する。
                    ボタンを押すと50社ずつ追加される。 */}
                {remainingCount > 0 && (
                  <div className="pt-6 text-center">
                    <Button
                      size="lg"
                      variant="outline"
                      className="bg-transparent px-8 font-semibold"
                      onClick={() => setVisibleCount((n) => n + LOAD_MORE_STEP)}
                    >
                      さらに{Math.min(remainingCount, LOAD_MORE_STEP)}社を表示
                      <ChevronDown className="ml-2 h-4 w-4" />
                    </Button>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {displayedCompanies.length}社 / 全{sortedAndFilteredCompanies.length}社を表示中
                    </p>
                  </div>
                )}

                {/* 全件表示しきったときは、次の行き先を示して離脱を防ぐ */}
                {remainingCount === 0 && sortedAndFilteredCompanies.length > INITIAL_VISIBLE && (
                  <div className="pt-6 text-center">
                    <p className="text-sm text-muted-foreground">
                      全{sortedAndFilteredCompanies.length}社を表示しました。
                      <Link href="/companies" className="ml-1 underline hover:text-foreground transition-colors">
                        企業名から探す
                      </Link>
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* 【SEO】クロス条件一覧への内部リンク（リスト下・クロール導線 + 回遊性向上） */}
            {listLinks.length > 0 && !loading && (
              <div className="mt-10 border-t pt-6">
                <p className="text-sm font-semibold text-muted-foreground mb-2">条件から探す</p>
                <div className="flex flex-wrap gap-2">
                  {listLinks.map((def) => (
                    <Button key={def.slug} asChild variant="outline" size="sm" className="bg-transparent">
                      <Link href={`/lists/${encodeURIComponent(def.slug)}`}>{def.shortName}</Link>
                    </Button>
                  ))}
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/lists">すべての条件 →</Link>
                  </Button>
                </div>
              </div>
            )}

            {/* 【SEO・最重要】解説テキストコンテンツ。
                データの一覧（ツール）だけではクローラーに「文章量の少ないページ」と
                判定されるため、検索意図に答える解説を厚く置く。
                見出し（h2/h3）で構造化し、読者の疑問に順番に答える構成にしている。 */}
            {!loading && companies.length > 0 && (
              /*【余白の設計】文章が続く区間は、塊と塊の間隔を
                 塊の中の行間よりはっきり広く取る。そうしないと
                 どこで話題が変わったのか分からず、文字の壁に見える。
                   見出しと本文  … 12px
                   段落どうし    … 12px
                   話題どうし    … 40px（space-y-10）
                 見出しには左の罫を添えて、話題の始まりを目立たせる。 */
              <section className="mt-12 border-t pt-8 text-left space-y-10">

                {/* 【冒頭から移動】「どの業界の初任給が高いか」の話。
                    以前はページ冒頭に置いていたが、リード文全体でスマホ約830pxを占め、
                    ランキング本体が2.3画面ぶん下に押し下げられていた。
                    この内容は一覧を見たあとに読むほうが自然なため、ここに移した。
                    すぐ下の「<JpPhrases parts={["初任給が高い＝", "生涯賃金が高い、", "ではない"]} />」への
                    導入にもなっている。 */}
                {leadAfter.length > 0 && <LeadBlocks blocks={leadAfter} variant="section" />}

                {/* ① 企業規模による格差。
                    冒頭のリード文では「全国平均」（＝世間相場）を扱っているため、
                    ここでは重複を避けて「規模による差」という別の切り口に踏み込む。 */}
                <div className="space-y-3">
                  <h2 className="jp-phrase text-lg md:text-xl font-bold text-primary leading-snug border-l-4 border-primary/40 pl-3">
                    <JpPhrases parts={["同じ大卒でも、", "企業規模で", "初任給は", "3万円変わる"]} />
                  </h2>
                  <div className="space-y-3 text-[15px] md:text-base leading-[1.9] text-muted-foreground">
                    <p>
                      初任給は「大卒だからいくら」と一律に決まるものではありません。
                      {MARKET_BENCHMARK.surveyName}を企業規模別に見ると、従業員1,000人以上では
                      <strong className="text-foreground">{MARKET_BENCHMARK.largeCompany.toLocaleString()}円</strong>、
                      10〜99人では
                      <strong className="text-foreground">{MARKET_BENCHMARK.smallCompany.toLocaleString()}円</strong>で、
                      その差は月額
                      <strong className="text-foreground">
                        {(MARKET_BENCHMARK.largeCompany - MARKET_BENCHMARK.smallCompany).toLocaleString()}円
                      </strong>
                      です。年間では約
                      {Math.round(((MARKET_BENCHMARK.largeCompany - MARKET_BENCHMARK.smallCompany) * 12) / 10000)}
                      万円の開きになります。
                    </p>
                    <p>
                      ただし規模が大きいほど得とは限りません。大企業は給与テーブルが整備されているぶん
                      初任給は安定していますが、同期入社の人数が多く、若手のうちは横並びになりやすい構造です。
                      一方で中小・ベンチャーは初任給の幅が大きく、下は全国平均を下回る企業から、
                      上は当ランキング上位のように月40万円を超える企業まで分かれます。
                      <strong className="text-foreground">規模で決まるのではなく、その企業がどれだけ利益を上げているかで決まる</strong>
                      と考えるほうが実態に近いといえます。
                    </p>
                    <p>
                      なお学歴による差もあります。多くの企業で修士了（院卒）は学部卒より月2〜4万円高く設定されており、
                      理系職を中心に初任給の起点そのものが変わります。募集要項では学部卒の金額だけが
                      大きく表示されていることもあるため、自分に当てはまる区分の金額を確認してください。
                    </p>
                  </div>
                </div>

                {/* ② 引き上げが続く背景 */}
                <div className="space-y-3">
                  <h2 className="jp-phrase text-lg md:text-xl font-bold text-primary leading-snug border-l-4 border-primary/40 pl-3">
                    <JpPhrases parts={["なぜ今、", "初任給の引き上げが", "相次いでいるのか"]} />
                  </h2>
                  <div className="space-y-3 text-[15px] md:text-base leading-[1.9] text-muted-foreground">
                    <p>
                      大学卒の平均初任給は{MARKET_BENCHMARK.yearLabel}に前年比+{MARKET_BENCHMARK.universityGraduateYoY}%と大きく伸び、
                      初めて26万円台に到達しました。背景には主に3つの要因があります。
                    </p>
                    <p>
                      <strong className="text-foreground">1つ目は人手不足です。</strong>
                      少子化により新卒の母数そのものが減り続けており、採用競争が激化しています。
                      初任給は求職者が最初に目にする条件のため、他社より見劣りすると応募数に直結します。
                    </p>
                    <p>
                      <strong className="text-foreground">2つ目は物価上昇です。</strong>
                      生活コストが上がるなかで従来の水準を維持すると、実質的な待遇引き下げになってしまいます。
                    </p>
                    <p>
                      <strong className="text-foreground">3つ目は初任給の「発信効果」です。</strong>
                      初任給の引き上げは報道されやすく、採用広報として費用対効果が高いという側面があります。
                      一方で、初任給だけを引き上げて中堅層の給与が据え置かれるケースもあるため、
                      入社後の伸びまで確認することが重要です。
                    </p>
                  </div>
                </div>

                {/* ③ 業界別の傾向。実データから生成 */}
                {summary && summary.industryAverages.length >= 3 && (
                  <div className="space-y-3">
                    {/* 【独自コンテンツ】すぐ上のブロックで「どの業界が高いか」を
                        扱っているため、ここでは「初任給の高さと生涯賃金は一致しない」という、
                        有報データを持つ当サイトだけが書ける踏み込んだ話にする。 */}
                    <h2 className="jp-phrase text-lg md:text-xl font-bold text-primary leading-snug border-l-4 border-primary/40 pl-3">
                      初任給が高い＝生涯賃金が高い、ではない
                    </h2>
                    <div className="space-y-3 text-[15px] md:text-base leading-[1.9] text-muted-foreground">
                      <p>
                        当サイトでは有価証券報告書をもとに、掲載企業の
                        <strong className="text-foreground">全社員の平均年収</strong>もあわせて収録しています。
                        そこで初任給と平均年収の関係を集計したところ、
                        両者の順位にはほとんど相関がありませんでした。
                        <strong className="text-foreground">初任給が高い企業ほど生涯賃金も高い、とは言えない</strong>のが実態です。
                      </p>
                      <p>
                        分かれ目は「入社後の伸び方」です。初任給ベースの年収から全社員の平均年収までの倍率を見ると、
                        掲載企業の中央値はおよそ<strong className="text-foreground">2.2倍</strong>。
                        しかし企業ごとの差は大きく、初任給を抑えるかわりに入社後6倍以上まで伸びる企業がある一方、
                        初任給の時点で既に高く、平均年収との差が1.2倍程度にとどまる企業もあります。
                      </p>
                      <p>
                        前者は年功や成果に応じて段階的に上げていく設計、後者は最初から高い水準を提示して
                        人材を集める設計です。どちらが良いかは、
                        <strong className="text-foreground">若いうちに稼ぎたいのか、長く働いて積み上げたいのか</strong>
                        という自分の優先順位によって変わります。
                        各企業の詳細ページでは、この伸び倍率と掲載企業内での順位を掲載しているので、
                        気になる企業がどちらのタイプかを確認できます。
                      </p>
                    </div>
                  </div>
                )}

                {/* ④ 注意点。ここが最も検索意図に応える部分 */}
                <div className="space-y-4">
                  <h2 className="jp-phrase text-lg md:text-xl font-bold text-primary leading-snug border-l-4 border-primary/40 pl-3">
                    <JpPhrases parts={["求人票の初任給を", "正しく読み解く", "3つのポイント"]} />
                  </h2>
                  <p className="text-[15px] md:text-base leading-relaxed text-muted-foreground">
                    同じ「月30万円」でも、内訳次第で実際に手元に入る額も働き方も変わります。
                    企業ごとの求人票を見るときに確認すべき箇所を、具体例で説明します。
                  </p>

                  <div className="space-y-2">
                    <h3 className="jp-phrase text-base font-bold text-foreground leading-snug">
                      <JpPhrases parts={["① 固定残業代を除いた", "「基本給」は", "いくらか"]} />
                    </h3>
                    <p className="text-[15px] md:text-base leading-relaxed text-muted-foreground">
                      月給30万円のうち5万円が「40時間分の固定残業代」だとすると、基本給は25万円です。
                      このとき時給換算は、残業なしの企業（月160時間）が1,875円なのに対し、
                      40時間残業して30万円の企業は<strong className="text-foreground">1,500円</strong>となり、2割ほど低くなります。
                      さらに基本給は賞与や退職金の算定基礎になることが多いため、
                      <strong className="text-foreground">基本給が低いと年収ベースでは差がさらに開きます</strong>。
                      求人票では「固定残業代◯時間分を含む」の記載と、その時間数を必ず確認してください。
                    </p>
                  </div>

                  <div className="space-y-2">
                    <h3 className="jp-phrase text-base font-bold text-foreground leading-snug">
                      <JpPhrases parts={["② 自分にも", "支給される手当か", "どうか"]} />
                    </h3>
                    <p className="text-[15px] md:text-base leading-relaxed text-muted-foreground">
                      住宅手当や地域手当を含めた金額を初任給として提示している企業もあります。
                      たとえば家賃補助が月10万円含まれている場合、実家から通う人には支給されず、
                      提示額から10万円下がることになります。
                      東京勤務を前提とした地域手当も、配属先によっては対象外です。
                      <strong className="text-foreground">「全員が受け取れる金額」と「条件付きの金額」を分けて考える</strong>
                      ことが重要です。
                    </p>
                  </div>

                  <div className="space-y-2">
                    <h3 className="jp-phrase text-base font-bold text-foreground leading-snug">
                      <JpPhrases parts={["③ 額面ではなく", "手取りで生活を", "想像できているか"]} />
                    </h3>
                    <p className="text-[15px] md:text-base leading-relaxed text-muted-foreground">
                      額面から社会保険料と所得税が引かれるため、手取りはおおむね額面の8割前後になります。
                      月30万円なら手取りは25万円前後が目安です（1年目）。
                      さらに<strong className="text-foreground">2年目からは住民税が加わる</strong>点に注意が必要です。
                      1年目は前年の所得がないため住民税がかかりませんが、2年目に月1〜2万円ほど引かれ、
                      額面が変わらなくても手取りが減ったように感じます。
                      当サイトの
                      <Link href="/simulator" className="text-primary hover:underline mx-1">手取り計算シミュレーター</Link>
                      では、1年目と2年目以降の両方を確認できます。
                    </p>
                  </div>
                </div>

                {/* ⑤ 実務的な使い方と内部リンク */}
                <div className="space-y-3">
                  <h2 className="jp-phrase text-lg md:text-xl font-bold text-primary leading-snug border-l-4 border-primary/40 pl-3">
                    <JpPhrases parts={["新卒の企業選びで", "ランキングを", "活用するには"]} />
                  </h2>
                  <div className="space-y-3 text-[15px] md:text-base leading-[1.9] text-muted-foreground">
                    <p>
                      月額の初任給だけを見ていると、<strong className="text-foreground">賞与の差を見落とします</strong>。
                      同じ初任給30万円でも、年間賞与が4か月分の企業と2か月分の企業では、
                      年収にして60万円の開きが出ます。月額の順位と年収の順位が入れ替わるのはこのためです。
                      <Link href="/ranking/annual" className="text-primary hover:underline font-semibold mx-1">
                        想定年収ランキング
                      </Link>
                      と見比べて、両方で上位に入る企業を探すのが効率的です。
                    </p>
                    <p>
                      次に、志望業界の中での位置を確認します。全体で20位でも、
                      その業界の中では1位ということがあります。逆に全体で上位でも、
                      その業界では平均的という場合もあります。
                      応募先を絞る段階では全体順位より
                      <Link href="/industries" className="text-primary hover:underline mx-1">業界内での順位</Link>
                      のほうが判断材料になります。
                    </p>
                    <p>
                      最後に、気になる企業が数社に絞れたら詳細ページで
                      収益性と平均年収まで確認してください。
                      面接で給与について聞かれた際も、
                      業績の裏付けを持って話せると志望度の高さが伝わります。
                      企業研究の進め方は
                      <Link href="/articles" className="text-primary hover:underline mx-1">就活記事</Link>
                      でも解説しています。
                    </p>
                  </div>
                </div>

                {/* 【母集団の明示】カード内に平均年収を出しているため、
                    その数値がどの範囲の企業のものかをこのページでも明記する。
                    有報の提出義務は原則上場企業にあり、書かないと
                    日本企業全体の相場だと誤解される。 */}
                <p className="mt-6 pt-4 border-t text-xs text-muted-foreground leading-relaxed">
                  ※{LISTED_COMPANY_NOTE}
                </p>
              </section>
            )}

            {/* 【SEO】よくある質問。FAQPage構造化データ（app/ranking/page.tsx）と
                完全に同一の内容にすること。lib/ranking-summary.ts の同じ関数から
                同じ入力で生成しているため自動的に一致する。 */}
            {!loading && rankingFaq.length > 0 && (
              <section className="mt-10 border-t pt-6 text-left space-y-4">
                <h2 className="text-lg md:text-xl font-bold text-primary">
                  初任給ランキングに関するよくある質問
                </h2>
                <dl className="space-y-5">
                  {rankingFaq.map((item, i) => (
                    <div key={i} className="space-y-1.5">
                      <dt className="font-bold text-[15px] md:text-base">Q. {item.question}</dt>
                      <dd className="text-sm md:text-[15px] leading-relaxed text-muted-foreground">
                        A. {item.answer}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {sortedAndFilteredCompanies.length === 0 && !loading && (
              <Card className="mt-8">
                {currentError ? (
                  <CardContent className="p-12 text-center">
                    <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">データの取得に失敗しました</h3>
                    <p className="text-muted-foreground mb-4">{currentError}</p>
                    <Button onClick={() => refreshData()} variant="outline">
                      <RefreshCw className="mr-2 h-4 w-4" />
                      再試行
                    </Button>
                  </CardContent>
                ) : (
                  <CardContent className="p-12 text-center">
                    <h3 className="text-lg font-semibold text-foreground mb-2">検索結果が見つかりません</h3>
                    <p className="text-muted-foreground">検索条件を変更して再度お試しください。</p>
                  </CardContent>
                )}
              </Card>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
