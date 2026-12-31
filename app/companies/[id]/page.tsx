import { fetchAllUniqueCompanies, fetchCompanyById } from "@/lib/sheets"
import { notFound } from "next/navigation"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import {
  DollarSign,
  TrendingUp,
  Sparkles,
  Info,
  ExternalLink,
  ArrowRightIcon,
  TrendingUpIcon,
  WalletIcon,
  CoinsIcon,
  PercentIcon,
  PiggyBankIcon,
} from "lucide-react"
import { Metadata } from "next"
import dynamic from "next/dynamic"
import { Remarkable } from "remarkable"
import { FavoriteCompanyButton } from "@/components/favorite-company-button"
import { buildPageMeta } from "@/lib/metadata"
import { SectionNav, type SectionNavItem } from "@/components/section-nav"
import { CommentSection } from "@/components/comment-section"
import { RecentlyViewed } from "@/components/recently-viewed"
import { CompanyLogo } from "@/components/company-logo"
import { ShareButtons } from "@/components/share-buttons"
import { ComparisonBars } from "@/components/comparison-bars"
import Link from "next/link"
import { computeCompanyStats, buildLeadSummary, buildRankBadges, buildFaq, rankedIndustries, getRankNeighbors, getCompareCandidates, industryLabel } from "@/lib/company-stats"
import { pairSlug } from "@/lib/compare"
import { buildAllListDefinitions } from "@/lib/list-definitions"
import { estimateNetSalary, roundNet } from "@/lib/net-salary"
import {
  buildFinancialMetrics,
  buildSourceLabel,
  buildPerEmployeeNote,
  LISTED_COMPANY_NOTE,
} from "@/lib/financials"
import { buildSalaryGrowth } from "@/lib/salary-growth"
import { buildFinancialInsight, buildBusinessModelInsight } from "@/lib/financial-insight"
import { SITE_URL, FISCAL_YEAR, REVALIDATE_STABLE } from "@/lib/config"
import { updatedAt } from "@/lib/updated-at"
import { formatWithUnit, formatYear, isBlankValue } from "@/lib/format"
import { nearestTakeHomeAmount, manLabel } from "@/lib/take-home"
import { nearestSavingsAmount } from "@/lib/savings-page"
import {
  estimateSavings,
  buildSavingsSummary,
  buildLivingScenarios,
  buildGoalAt30,
  SAVINGS_BENCHMARK,
} from "@/lib/savings"

// AdBannerをクライアントサイドでのみ動的に読み込む
const DynamicAdBanner = dynamic(() => import('@/components/ad-banner').then(mod => mod.AdBanner), { ssr: false });
type Props = {
  params: { id: string }
}

export const revalidate = REVALIDATE_STABLE

// 各企業のメタデータを動的に生成
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const company = await fetchCompanyById(params.id)

  if (!company) {
    return {
      title: "企業情報が見つかりません",
    }
  }

  const fmtSalary = (v: number | string | null | undefined) =>
    typeof v === "number" ? `¥${v.toLocaleString()}` : v ?? "要確認"

  const monthly = company.baseMonthly ?? company.monthlySalary ?? company.baseSalary
  const netForMeta = estimateNetSalary(monthly)
  const parts = [
    `初任給${fmtSalary(monthly)}/月`,
    ...(netForMeta ? [`手取り目安¥${roundNet(netForMeta.netMonthlyFirstYear).toLocaleString()}`] : []),
    `想定年収${fmtSalary(company.annualSalary)}/年`,
    // 【メタ説明文】従業員数が空欄だと内部値は "?" になる。
    // 画面上は "-" で良いが、検索結果に出る説明文に「従業員数-人」と書くのは
    // 不自然なので、データが無い場合はこの項目ごと省く。
    ...(isBlankValue(company.employees)
      ? []
      : [`従業員数${formatWithUnit(company.employees, "人")}`]),
  ]
  // 【SEO】有報由来の平均年収があれば説明文の先頭付近に入れる。
  // 「企業名 平均年収」は検索需要が非常に大きく、有報の実額なので精度でも勝負できる。
  const avgSalaryMan =
    typeof company.averageAnnualSalary === "number" && company.averageAnnualSalary > 0
      ? Math.round(company.averageAnnualSalary)
      : null

  const description = avgSalaryMan
    ? `${company.company}の${parts.join("、")}。平均年収${avgSalaryMan.toLocaleString()}万円（全社員平均・有価証券報告書）。初任給からの伸びや業績データまで、企業研究に必要な情報をまとめています。`
    : `${company.company}の${parts.join("、")}。業界：${company.industry.split("/")[0]}。事業内容・強み・将来性を解説し、企業研究に役立つ情報をまとめています。`

  return {
    // 【SEO】「企業名 初任給 手取り」は実測でCTR50%・6.5位を取れている勝ち筋。
    // そこに検索需要の大きい「平均年収」を重ねる。有報の実額を持っているため、
    // 推定値しか出せない競合サイトに対して精度で優位に立てる。
    // 【年度表記の注意】「${FISCAL_YEAR}年新卒」と書くと26卒向けサイトだと誤読される。
    // FISCAL_YEARはデータの年度なので「年最新」と組み合わせ、卒業年度と切り離す。
    // 「企業名 企業研究」も就活生の検索需要が大きいため、タイトル末尾で拾う。
    title: avgSalaryMan
      ? `${company.company}の初任給・平均年収・手取り｜企業研究【${FISCAL_YEAR}年最新】`
      : netForMeta
        ? `${company.company}の初任給と手取り｜企業研究【${FISCAL_YEAR}年最新】`
        : `${company.company}の初任給・年収｜企業研究【${FISCAL_YEAR}年最新】`,
    description,
    // 【OGP】canonical・openGraph・twitter をまとめて組み立てる。
    //
    // 以前はここで openGraph だけを定義していたため、
    // og:url / og:site_name / og:locale / og:type が欠落し、
    // twitter は layout の汎用文言（「初任給ランキング 2026」）のまま残っていた。
    // 企業ページをXで共有しても見出しが企業名にならない状態だった。
    //
    // 【og:image について】以前は company.logo をそのまま指定していたが、
    // その実体は128pxのファビコンで、summary_large_image が想定する
    // 1200×630 に遠く及ばずカードが崩れる。
    // 指定せず app/opengraph-image.tsx の自動生成画像に任せる。
    ...buildPageMeta({
      title: `${company.company}の初任給・年収・採用情報`,
      description,
      path: `/companies/${params.id}`,
    }),
  }
}

// ビルド時に全企業ページを静的に生成（年俸・月額両シートの全企業が対象）
export async function generateStaticParams() {
  const companies = await fetchAllUniqueCompanies()
  return companies.map((company) => ({
    id: company.id,
  }))
}

export default async function CompanyPage({ params }: Props) {
  // fetchCompanyById は内部で fetchAllUniqueCompanies を呼ぶため、
  // Next.js の fetch 重複排除により追加のAPIコールは発生しない
  const [company, allCompanies] = await Promise.all([
    fetchCompanyById(params.id),
    fetchAllUniqueCompanies(),
  ])

  if (!company) {
    notFound()
  }

  // 取得済みデータから業界内順位・平均・FAQ・関連企業を計算（AI不使用）
  // 複数業界（"IT/通信"等）に属する場合は全業界分の統計を計算する
  const stats = computeCompanyStats(allCompanies, company)
  const industryComparisons = rankedIndustries(stats)
  const leadSummary = buildLeadSummary(company, stats, FISCAL_YEAR)
  // 順位は文章で連ねずバッジで見せる（同じ言い回しの繰り返しを避けるため）
  const rankBadges = buildRankBadges(stats)

  const baseFaq = buildFaq(company, stats, FISCAL_YEAR)
  const netSalary = estimateNetSalary(company.baseMonthly)
  // この企業が属する業界のクロス条件一覧ページ（内部リンク用）
  const industryListDefs = buildAllListDefinitions(allCompanies).filter(
    (d) => d.industry && company.industry.split("/").map((i) => i.trim()).includes(d.industry),
  )
  // 回遊導線: 初任給ランキングで前後の企業 + 同業界の比較候補
  const neighbors = getRankNeighbors(allCompanies, company)
  const compareCandidates = getCompareCandidates(allCompanies, company, 3)
  const primaryIndustry = company.industry.split("/")[0]?.trim() || null
  // 額面別の手取りページのうち、この企業の初任給に最も近いもの。
  // 該当が無ければ（20万未満・60万超）リンクを出さない。
  const nearestTakeHome = nearestTakeHomeAmount(company.baseMonthly)
  // 【貯蓄の目安】手取りが計算できる企業だけ表示する。
  // 根拠は公的統計（家計調査の黒字率・J-FLECの金融資産中央値）で、
  // 数値は lib/savings.ts に出典つきで集約している。
  const savings = netSalary ? estimateSavings(roundNet(netSalary.netMonthlyFirstYear)) : null
  // 【独自の切り口】住まい方の違いによる貯蓄可能額。
  // 統計上は一人暮らしと実家暮らしで年110万円以上の差がつき、
  // 初任給の差より大きなインパクトを持つことがある。
  const livingScenarios = savings ? buildLivingScenarios(savings.netMonthly) : null
  // 30歳時点の目標額に対して、統計上の黒字率ペースで間に合うかの逆算
  const goalAt30 = savings ? buildGoalAt30(savings.conservativeAnnual) : null
  // 手取り別の貯蓄ページへの導線
  const savingsPageLink = savings ? nearestSavingsAmount(savings.netMonthly) : null
  const livingComparison = livingScenarios
    ? (() => {
        const [alone, family] = livingScenarios
        const diff = family.annualSurplus - alone.annualSurplus
        return (
          `同じ手取りでも、一人暮らしなら年${Math.round(Math.max(alone.annualSurplus, 0) / 10_000).toLocaleString()}万円、` +
          `実家暮らしなら年${Math.round(Math.max(family.annualSurplus, 0) / 10_000).toLocaleString()}万円が手元に残る計算です。` +
          `その差は年${Math.round(diff / 10_000).toLocaleString()}万円。` +
          `初任給が月5万円高い企業に入っても年60万円の差にしかならないことを考えると、` +
          `住まいの選択は企業選びと同じくらい貯蓄額を左右します。` +
          `家賃補助や社宅がある企業なら、一人暮らしでもこの差をかなり埋められます。`
        )
      })()
    : ""

  // 【ISR課金】日単位に丸めることで、同じ日のうちは再生成しても出力が
  // 完全に一致し、キャッシュ書き込みが発生しない（lib/updated-at.ts 参照）
  const lastUpdated = updatedAt()

  // 有価証券報告書由来の財務データ（スプシN列以降）。未入力の企業では空/nullになり非表示。
  // 第2引数に全企業を渡すと各指標に「◯社中◯位」が付く
  const financialMetrics = buildFinancialMetrics(company, allCompanies)
  const salaryGrowth = buildSalaryGrowth(allCompanies, company)
  const financialInsight = buildFinancialInsight(allCompanies, company)
  const businessModel = buildBusinessModelInsight(allCompanies, company)
  const perEmployeeNote = buildPerEmployeeNote(company)
  const financialSource = buildSourceLabel(company)

  /**
   * 初任給の根拠URL。
   *
   * 【列の実態】スプレッドシートのI列は見出しこそ「公式サイト」だが、
   * 実際に入っているのは金額を拾ってきた採用ページ・募集要項のURL、
   * つまり根拠URLそのもの。コーポレートサイトのトップは管理していない。
   * M列(salaryUrl)は現状ほぼ空。
   *
   * そのためI列を出典として扱う。M列を優先するのは、
   * 今後より正確なURLをM列に入れたときに自動で切り替わるようにするため
   * （コード側を触らずにI列から乗り換えられる）。
   */
  const sourceUrl = company.salaryUrl || company.url

  /**
   * 従業員数（F列）が単体か連結か。
   * F列そのものには区分が無いため、有価証券報告書の列と一致したときだけ書く。
   *   V列（単体）と同じ数 → 「単体」 / U列（連結）と同じ数 → 「連結」
   * どちらとも一致しない（有報の無い企業など）ときは推測で書かない。
   */
  const employeesBasis = (() => {
    const e = typeof company.employees === "number" ? company.employees : null
    if (e === null) return null
    if (typeof company.parentEmployees === "number" && company.parentEmployees === e) return "単体"
    if (typeof company.reportedEmployees === "number" && company.reportedEmployees === e) return "連結"
    return null
  })()

  /** 掲載企業全体の平均初任給。業界比較の横棒の最後の1本に使う */
  const siteAvgMonthly = (() => {
    const vals = allCompanies
      .map((c) => c.baseMonthly)
      .filter((v): v is number => typeof v === "number" && v > 0)
    return vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null
  })()

  /** 有報の平均年収（万円）。無い企業では「平均年収はいくら？」の見出しごと出さない */
  const averageSalaryMan =
    typeof company.averageAnnualSalary === "number" && company.averageAnnualSalary > 0
      ? company.averageAnnualSalary
      : null
  const hasPerformanceSection =
    financialMetrics.length > 0 || financialInsight !== null || businessModel !== null

  /**
   * 【SEO】「企業名 平均年収」向けのFAQを追加する。
   * 有報の実額を根拠にできるため、推定値しか出せない競合より精度で優位に立てる。
   * 表示側とFAQPage構造化データの両方でこの配列を使うため内容は必ず一致する。
   */
  const faq = [...baseFaq]

  // 【SEO】「企業名 企業研究」向けの設問。就活生が実際に調べる観点を列挙し、
  // 当ページのどこを見れば分かるかまで書いて回遊にもつなげる。
  faq.push({
    question: `${company.company}の企業研究では何を見ればよいですか？`,
    answer:
      // 【短縮】2文目にあった「当ページでは〜をまとめて掲載しています」は、
      // 設問（何を見ればよいか）への答えではなく掲載物の列挙だった。
      // 上の本文からも同趣旨の一文を削っており、重複でもあったため落とす。
      `${company.company}の企業研究では、初任給の額面だけでなく「固定残業代や手当が含まれているか」「入社後に給与がどれだけ伸びるか」「収益性は業界内でどの位置か」の3点を確認するのがおすすめです。` +
      `事業内容や強みとあわせて見ると、給与の背景にある収益構造まで理解できます。`,
  })

  if (salaryGrowth) {
    const man = (yen: number) => `${Math.round(yen / 10_000).toLocaleString()}万円`
    faq.push({
      question: `${company.company}の平均年収はいくらですか？`,
      answer:
        `${company.company}の平均年収は${man(salaryGrowth.averageAnnual)}です` +
        `（有価証券報告書に記載された提出会社の平均年間給与）。` +
        `これは管理職やベテラン社員を含む全社員の平均であり、新卒入社時の年収とは異なります。` +
        `初任給ベースの年収${man(salaryGrowth.starterAnnual)}と比べると${Math.round(salaryGrowth.ratio * 10) / 10}倍の水準です。`,
    })
    faq.push({
      question: `${company.company}は入社後に給与が伸びますか？`,
      answer:
        `初任給ベースの年収${man(salaryGrowth.starterAnnual)}に対し、全社員の平均年収は${man(salaryGrowth.averageAnnual)}で${Math.round(salaryGrowth.ratio * 10) / 10}倍です。` +
        `当サイト掲載${salaryGrowth.sampleCount}社の中央値は${Math.round(salaryGrowth.medianRatio * 10) / 10}倍のため、` +
        // 【短縮】末尾の「ただし平均年収は全社員の平均のため〜」を削除。
        // 同じ断りが1つ上のFAQと、平均年収の数値のすぐ横（注記）にもあり、
        // 1ページで3回繰り返していた。数値の横にある注記が最も目に入る。
        (salaryGrowth.verdict === "high"
          ? `平均より給与が伸びやすい企業といえます。`
          : salaryGrowth.verdict === "low"
            ? `初任給の時点で既に高水準に達しているタイプです。`
            : `平均的な伸び方です。`),
    })
  }

  /**
   * ページ内の目次。
   * 条件付きで描画されるセクションがあるため、
   * 実際に出るものだけを載せる（押しても飛び先が無い項目を作らない）。
   * ここの id は各 <section id="..."> と一致させること。
   *
   * 【置き場所の注意】netSalary・savings・averageSalaryMan・hasPerformanceSection・faq を
   * 参照しているので、それらの const 宣言より後ろに置くこと。
   * 前に置くと一時的death zoneに触れて
   * 「Cannot access 'netSalary' before initialization」でビルドが落ちる。
   */
  // 並びは本文のセクション順と同じにする
  const navItems: SectionNavItem[] = [
    { id: "salary", label: "給与" },
    ...(industryComparisons.length > 0 ? [{ id: "industry", label: "業界内の位置" }] : []),
    ...(netSalary ? [{ id: "take-home", label: "手取り" }] : []),
    ...(averageSalaryMan !== null ? [{ id: "average-salary", label: "平均年収" }] : []),
    ...(hasPerformanceSection ? [{ id: "financials", label: "業績" }] : []),
    ...(company.long_description || company.strength || company.future_potential || company.salary_details
      ? [{ id: "business", label: "事業内容" }]
      : []),
    ...(savings ? [{ id: "savings", label: "貯蓄" }] : []),
    ...(faq.length > 0 ? [{ id: "faq", label: "よくある質問" }] : []),
  ]

  const SalaryDisplay = (props: { value: number | string | null | undefined, url?: string, isPrimary?: boolean }) => {
    const { value, url, isPrimary = false } = props;
    const isNumberValue = typeof value === 'number';

    const valueComponent = (
      <p className={
        isNumberValue
          ? (isPrimary ? "text-xl md:text-2xl font-bold text-primary" : "text-lg md:text-xl font-semibold")
          : "text-lg font-semibold"
      }>
        {isNumberValue ? `¥${(value as number).toLocaleString()}` : value}
      </p>
    );

    // 【以前のバグ】ここは `if (url && !isNumberValue)` だった。
    // つまり初任給が 441000 のような「数値」で入っている企業では、
    // 出典URLを持っていてもリンクが一切描画されていなかった。
    // 文字列（「非公開」など）の企業だけがリンクになるという、
    // 意図と逆の挙動になっていた。
    //
    // 金額そのものをリンクにするのはやめ、
    // カード下部の独立した出典ボタン（下の SourceLink）に一本化する。
    // 数字をリンク色にすると「押せる数字」に見えて紛らわしく、
    // 出典であることも伝わらないため。
    return valueComponent;
  };

  /**
   * 出典ボタン。採用ページなど、金額の根拠になるURLへ飛ばす。
   *
   * 【なぜ目立たせるか】
   * 当サイトの初任給は各社の採用ページから人手で集めた値で、
   * 有価証券報告書には載らない情報。つまり自動収集型の競合が持てない資産だが、
   * 裏返すと「どこから取ったのか」を示せないと検証しようがない。
   *
   * 出典を明示することは、順位を上げる魔法ではなく
   *   ・読者がその場で原典を確認できる
   *   ・AI検索（ChatGPT・Perplexity・AI Overviews）に引用されやすくなる
   *   ・掲載側が数字を更新するときの参照先になる
   * という実利のためのもの。
   */
  const SourceLink = ({ url, label }: { url: string; label: string }) => (
    <a
      href={url.startsWith("http") ? url : `https://${url}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-lg border-2 border-primary/30 bg-primary/5 px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:border-primary hover:bg-primary/10"
    >
      <ExternalLink className="h-4 w-4 shrink-0" />
      {label}
    </a>
  );

  /**
   * FAQのテキスト内に現れる企業名を <strong> で強調して返す。
   * 【重要】この加工は「表示側」だけに適用する。FAQPageスキーマ（JSON-LD）には
   * 加工前のプレーンテキストを渡すこと。構造化データにHTMLタグが混ざると
   * リッチリザルトの判定に悪影響が出るため。
   * dangerouslySetInnerHTML は使わず、配列を返してReactに描画させる（XSS耐性）。
   */
  const emphasizeCompanyName = (text: string, name: string): React.ReactNode[] => {
    if (!name) return [text]
    const parts = text.split(name)
    // 企業名が含まれていなければそのまま返す
    if (parts.length === 1) return [text]
    return parts.flatMap((part, i) =>
      i === 0
        ? [part]
        : [
            <strong key={i} className="font-bold text-foreground">
              {name}
            </strong>,
            part,
          ],
    )
  }

  // 記事ページと同じ設定でMarkdownパーサーを初期化
  const md = new Remarkable({
    html: true, // HTMLタグを有効化
  })

  /**
   * 【重要・折り返しの根本原因だった箇所】
   * 以前は content.replace(/\n+/g, "\n\n") としており、
   * 「単一の改行」まで段落区切りに変換していた。
   * スプレッドシートのセル内で読みやすさのために手動改行していると、
   * その1行ごとが独立した<p>になり、著者が改行した位置で必ず行が終わる。
   * 結果、画面幅に関係なく右側が大きく空いた不自然な折り返しに見えていた。
   *
   * 標準のMarkdownの規則に戻す:
   *   ・空行（\n\n）… 段落の区切り
   *   ・単一の改行 …… 同じ段落内。ブラウザが画面幅に合わせて自然に折り返す
   * \r\n はGoogle Sheets由来で混ざることがあるため \n に正規化しておく。
   */
  const renderMarkdown = (content: string) => {
    return md.render(content.replace(/\r\n/g, "\n"))
  }

  const pageUrl = `https://www.mymoneyweb.com/companies/${company.id}`
  const logoUrl = company.logo || (company.domain ? `https://logo.clearbit.com/${company.domain}` : undefined)
  const fmtNum = (v: number | string | undefined) =>
    typeof v === "number" ? v : undefined

  const organizationLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: company.company,
    url: company.url || pageUrl,
    ...(logoUrl ? { logo: logoUrl } : {}),
    ...(company.description ? { description: company.description } : {}),
    ...(company.founded ? { foundingDate: String(company.founded) } : {}),
    ...(company.employees !== undefined ? {
      numberOfEmployees: {
        "@type": "QuantitativeValue",
        value: fmtNum(company.employees) ?? company.employees,
      },
    } : {}),
    sameAs: company.url ? [company.url] : [],
  }

  // 可視パンくずと同一内容にする（業界ページをハブとして経由）
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ホーム", item: `${SITE_URL}/` },
      primaryIndustry
        ? { "@type": "ListItem", position: 2, name: `${primaryIndustry}業界`, item: `${SITE_URL}/industries/${encodeURIComponent(primaryIndustry)}` }
        : { "@type": "ListItem", position: 2, name: "初任給ランキング", item: `${SITE_URL}/ranking` },
      { "@type": "ListItem", position: 3, name: company.company, item: pageUrl },
    ],
  }

  // 【SEO】FAQリッチリザルト獲得用。表示しているFAQと完全に同一内容にする
  const faqLd = faq.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  } : null

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      {faqLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
        />
      )}
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      {/* 【可読性】他ページは px-4 sm:px-6 lg:px-8 だが、ここは px-4 のみで
          スマホだと本文が画面端ギリギリまで伸びて読みにくかった。
          長文を扱うページなので、スマホの左右余白を 16px → 20px に広げる。 */}
      <main className="container mx-auto px-5 sm:px-6 lg:px-8 py-8 md:py-12">
        {/* 【重要】以前は CSS の order でスマホだけ並び替えていたが、
            DOM順と表示順がずれると次の2つの問題が起きていた:
              ・ブラウザのスクロールアンカリングが誤作動し、
                ページを開いた瞬間に下方向へ自動スクロールする
              ・PC表示（order 無効）とスマホ表示で並び順が食い違う
            そのため order を全廃し、JSXの記述順＝表示順に統一した。
            以後セクションを動かすときは、CSSではなくこのJSXの順序を入れ替えること。

            セクション間は gap-10〜12 と広めに取り、解説記事のように
            区切りが視覚的に分かるようにしている。 */}
        <div className="max-w-4xl mx-auto flex flex-col gap-10 md:gap-14">
          {/* --- 企業ヘッダー --- */}
          <section>
            {/* 可視パンくず（業界ページへの回遊導線・BreadcrumbList JSON-LDと同一内容） */}
            <nav aria-label="パンくずリスト" className="text-xs text-muted-foreground mb-4">
              <Link href="/" className="hover:underline">ホーム</Link>
              <span className="mx-1.5">›</span>
              {primaryIndustry ? (
                <Link href={`/industries/${encodeURIComponent(primaryIndustry)}`} className="hover:underline">
                  {primaryIndustry}業界
                </Link>
              ) : (
                <Link href="/ranking" className="hover:underline">初任給ランキング</Link>
              )}
              <span className="mx-1.5">›</span>
              <span>{company.company}</span>
            </nav>
            {/* 🌟 flex-wrap を追加して、画面幅に収まらない長い企業名は自動でロゴの下に回り込むように調整 */}
            <div className="flex flex-wrap items-start gap-4 sm:gap-6">
              <CompanyLogo
                logo={company.logo}
                domain={company.domain}
                company={company.company}
                size={100}
                className="w-16 h-16 sm:w-24 sm:h-24 rounded-lg object-contain border bg-card flex-shrink-0"
              />
              {/* 🌟 最小幅（min-w-[200px]）を指定することで、自動折り返しの判定を最適化 */}
              <div className="flex-grow flex-shrink-0 min-w-[200px]">
                <h1 className="text-xl md:text-4xl font-bold">{company.company}</h1>
                <div className="flex flex-wrap items-center gap-2 mt-2 sm:mt-3">
                  {company.industry.split("/").map((industry, i) => (
                    <Badge key={i} variant="secondary">{industry.trim() === "上場" ? "上場企業" : industry}</Badge>
                  ))}
                  {/* 【「公式サイト」リンクを外した】
                      ここが指していたURL（I列）は、実際には初任給を拾った
                      採用ページ＝根拠URLだった。コーポレートサイトではない。
                      「公式サイト」という見出しで出すと中身と食い違ううえ、
                      下の「この金額の出典」ボタンと同じURLへの二重リンクになる。
                      出典は、その金額を主張している場所のすぐ横に1本だけ置く。 */}
                </div>
                {/* 【保存】以前はランキングカードの中だけに置いていたが、
                    一覧は見比べる場所であって各社を吟味する場所ではなく、
                    企業名と金額の領域を圧迫していた。
                    保存したくなるのはこのページを読んだあとなので、
                    操作を判断の直後に置く。保存した企業は /saved で一覧できる。 */}
                <div className="mt-3">
                  <FavoriteCompanyButton companyId={company.id} companyName={company.company} />
                </div>
              </div>
            </div>
            {/* 【AI SEO】答えを先に書く自己完結型サマリー。AI検索がこの一文だけで引用できる。
                末尾に「企業研究」を自然な形で含め、
                「企業名 企業研究」の検索需要も拾えるようにしている。 */}
            {/*【短縮】ここに続けて
                 「このページでは初任給の手取り目安、全社員の平均年収、業績データまで、
                   ◯◯の企業研究に必要な情報をまとめています。」
               という一文があったが、ページに何が載っているかは
               画面を見れば分かる。読み手に新しい情報を与えない案内文なので削除した。
               「企業研究」の語は下のFAQの設問に残っている。 */}
            {leadSummary && (
              <p className="mt-4 text-[15px] md:text-base leading-[1.9] text-muted-foreground">
                {leadSummary}
              </p>
            )}

            {/*【順位はバッジで見せる】
                以前はこの導入文の中で
                  「初任給は不動産・デベロッパー業界7社中2位、
                    アセットマネジメント業界5社中2位、上場業界84社中2位、
                    掲載企業全体では159社中2位の水準です。」
                と、業界の数だけ「◯社中◯位」を書き並べていた。
                同じ言い回しが4回続き、変数を埋めただけの文章に見えていた。

                順位は数値の並びなので、文章にするより一覧にしたほうが速く読める。
                文章側は「◯◯業界でトップクラス」と1文だけにし、
                具体的な数字はここのチップに任せる。 */}
            {/*【順位は1行の文章に】以前は「業界名 ◯位 / ◯社」のチップを4つ並べていたが、
                チップが2段に折り返して給与カードを押し下げていた。
                「掲載168社中4位・Web・プラットフォーム業界14社中1位…」と1行にまとめる。
                「上場」は業界ではないので「上場企業」と書く（lib/company-stats.ts の industryLabel）。 */}
            {rankBadges.length > 0 && (
              <p className="mt-3 text-[13px] md:text-sm text-muted-foreground leading-relaxed">
                {[...rankBadges]
                  .sort((x, y) => (x.label === "掲載全体" ? -1 : y.label === "掲載全体" ? 1 : 0))
                  .map((b, i) => (
                    <span key={b.label}>
                      {i > 0 && "・"}
                      {b.label === "掲載全体" ? "掲載" : industryLabel(b.label)}
                      {b.total}社中
                      <span className="font-bold text-primary tabular">{b.rank}位</span>
                    </span>
                  ))}
              </p>
            )}
          </section>

          {/*【目次】タブ切り替えの代わりに置いたページ内リンク。
              後半のセクションほど文章が長く、上から順に読まないと
              目的の情報に届かない状態だった。
              URLは1つのままなので、クロールが分散する心配がない。 */}
          <SectionNav items={navItems} />

          {/* --- 給与情報 --- */}
          <section id="salary" className="scroll-mt-24">
            <Card className="py-0 gap-0">
              <CardContent className="p-4 md:p-6">
                <div className="grid grid-cols-2 gap-4 md:flex md:flex-wrap md:justify-around md:items-center md:gap-x-8 md:gap-y-6">
                  {/*【主役は初任給】サイトの主題は初任給なので、一番大きな青い数字は初任給にする。
                      以前は想定年収が青で目立ち、初任給が脇役に見えていた。 */}
                  {/* 初任給（月額） */}
                  <div className="space-y-1 md:text-center">
                    <p className="text-sm text-muted-foreground">初任給（月額）</p>
                    <SalaryDisplay value={company.baseMonthly} isPrimary />
                  </div>
                  {/* 想定年収 */}
                  <div className="space-y-1 md:text-center">
                    <p className="text-sm text-muted-foreground">想定年収</p>
                    <SalaryDisplay value={company.annualSalary} />
                  </div>
                  {/*【手取りを一元化】手取りの金額はこのカードにだけ置く。
                      以前は1年目だけをここに出し、下の手取りセクションで
                      額面・1年目・2年目の3つを表で再掲していたため、
                      同じ数字がページ内に3回出ていた。
                      2年目もここに並べ、下のセクションは
                      「何が引かれてそうなるのか」の説明に徹させる。 */}
                  {netSalary && (
                    <>
                      <div className="space-y-1 md:text-center">
                        <p className="text-sm text-muted-foreground">手取り（1年目）</p>
                        <p className="text-lg md:text-xl font-semibold whitespace-nowrap">
                          約¥{roundNet(netSalary.netMonthlyFirstYear).toLocaleString()}
                        </p>
                      </div>
                      <div className="space-y-1 md:text-center">
                        <p className="text-sm text-muted-foreground">手取り（2年目〜）</p>
                        <p className="text-lg md:text-xl font-semibold whitespace-nowrap">
                          約¥{roundNet(netSalary.netMonthlySecondYear).toLocaleString()}
                        </p>
                      </div>
                    </>
                  )}
                  {/* 設立・従業員数。
                      スプシが空欄のとき設立年は 0、従業員数は "?" になるため、
                      そのまま出すと「0年」「?人」という誤情報に見える。
                      ランキングカードと同じ lib/format.ts のルールで "-" に統一する。 */}
                  <div className="space-y-1 md:text-center">
                    <p className="text-sm text-muted-foreground">設立</p>
                    <p className="text-lg font-semibold whitespace-nowrap">{formatYear(company.founded)}</p>
                  </div>
                  <div className="space-y-1 md:text-center">
                    <p className="text-sm text-muted-foreground">従業員数</p>
                    <p className="text-lg font-semibold whitespace-nowrap">
                      {formatWithUnit(company.employees, "人")}
                      {employeesBasis && (
                        <span className="ml-0.5 text-xs font-normal text-muted-foreground">（{employeesBasis}）</span>
                      )}
                    </p>
                  </div>
                </div>

                {/*【額面の内訳を金額のすぐ下に出す】
                    就活生が最も知りたいのは「この60万円に何が含まれているか」
                    （固定残業代◯時間分、家賃補助◯万円など）で、
                    これが分からないと他社と比較できない。

                    ただしスプレッドシートに基本給・固定残業代・手当の
                    数値列は無く、内訳は description（H列）や
                    「給与に関する補足」に文章として書かれている。
                    数値が無い以上テーブルには組めないので、
                    書かれている企業についてはその文章を金額の真下に出す。

                    以前は description をこのページで使っておらず、
                    ランキング一覧にだけ「家賃補助10万/月を含む」と
                    出ている状態だった（一覧より詳細ページの情報が少ない）。 */}
                {company.description && (
                  <p className="mt-4 pt-3 border-t text-[13px] md:text-sm leading-[1.9] text-muted-foreground">
                    <span className="font-semibold text-foreground">額面の内訳・補足：</span>
                    {company.description}
                  </p>
                )}

                {/*【出典】金額の根拠になるページへのリンク。
                    以前は金額そのものに付いていたが、
                    「数値のときはリンクにしない」という条件のせいで
                    ほとんどの企業で描画されていなかった。
                    独立したボタンにして、常に見える位置に置く。 */}
                {/* 【条件を sourceUrl だけにした】
                    以前の条件は (salaryUrl || financialSource) だった。
                    financialSource は有報データがあれば必ず真になるが、
                    このブロックの中では一度も使われていない。
                    その結果、M列が空でも「この金額の出典」という見出しと
                    注意書きだけが出て、肝心のリンクが無い枠ができていた。
                    出典が無いのに「出典」と書いてあるのは、
                    無いより悪い。URLがあるときだけ出す。 */}
                {sourceUrl && (
                  <div className="mt-4 pt-4 border-t">
                    <p className="text-xs font-semibold text-muted-foreground mb-2">
                      この金額の出典
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <SourceLink url={sourceUrl} label="採用ページで初任給を確認" />
                    </div>
                    {/* 【サイズを2段下げた】ここはボタンを押す判断に要る文ではなく、
                        押したあとに効いてくる但し書き。出典ボタンより目立つと
                        主従が逆になるため注記として小さくする。
                        text-xs より下はTailwindに名前が無いので実寸で指定する。

                        スマホだけ1px大きいのは、globals.css がスマホ幅で
                        .text-xs を13pxに底上げしているのと同じ理由。
                        日本語は同じpx数でも英字より小さく見えるので、
                        10pxをそのまま端末に出すと読めなくなる。
                        （実寸指定なのでその底上げルールは効かない。ここで直接書く） */}
                    <p className="mt-2.5 text-[11px] md:text-[10px] text-muted-foreground leading-relaxed">
                      ※初任給は各社の採用ページ・募集要項から収集しています。
                      募集年度や職種によって金額が異なる場合があるため、
                      応募前に必ず出典元で最新の条件をご確認ください。
                    </p>
                  </div>
                )}

                {/*【リンクと注釈をここから外した】
                    以前はこのカードの下に
                      ・「想定年収ランキングで順位を見る →」
                      ・「初任給で手取りを詳しくシミュレーション →」
                    という青いリンク2本と、手取りの前提を説明する長い注釈があった。

                    ページ全体で青いリンクが7本あり、どれを押せばよいか
                    分かりにくくなっていた。とくにシミュレーターへのリンクは
                    下の手取りセクションにもあり、同じ行き先が2本並んでいた。

                    このカードは「数字を見る場所」に徹し、
                    次の操作と注釈は手取りセクションにまとめる。 */}
              </CardContent>
            </Card>
            {/* 【共有ボタンは給与の下】以前は見出しの直下（給与カードより上）にあり、
                ページを開いた人が真っ先に知りたい金額が共有ボタンの分だけ下に押されていた。
                共有したくなるのは金額を見たあとなので、給与カードの直後に置く。 */}
            {/* 更新日は出典のすぐ下に置く（金額がいつ時点かを、金額の近くで示す） */}
            <p className="mt-2 text-xs text-muted-foreground">
              最終更新日: <time dateTime={lastUpdated.iso}>{lastUpdated.label}</time>
            </p>
            <div className="mt-3">
              <ShareButtons url={pageUrl} text={`${company.company}の初任給・年収・手取り情報`} />
            </div>
          </section>

          {/*【配置】貯蓄は平均年収の後ろに置く。
              いくら貯められるかは、初任給だけでなく入社後にいくらになるかで決まる。
              有価証券報告書の平均年収を見たあとに読むほうが、金額の意味が掴める。 */}

          {/*【配置】業界内での位置づけを、貯蓄の話より前に置く。
              「この初任給は業界の中で高いのか」は給与を見た直後に湧く疑問で、
              貯蓄（いくら貯まるか）はその判断が済んでから読む話。
              以前はFAQや関連企業より後ろにあり、給与の文脈から遠く離れていた。 */}
          {/* --- 業界内比較（取得済みランキングデータから算出・所属する全業界分を表示） --- */}
          {industryComparisons.length > 0 && (
            <section id="industry" className="space-y-6 scroll-mt-24">
              <h2 className="text-base md:text-lg font-bold flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary" />
                業界内での初任給の位置づけ
              </h2>
              {/*【横棒で比べる】以前は「業界平均との差 +¥189,920」を数字で出していたが、
                  どれくらい高いのかが感覚で掴めなかった。棒は0円から描く（components/comparison-bars.tsx）。 */}
              {typeof company.baseMonthly === "number" && (
                <Card className="py-0 gap-0">
                  <CardContent className="p-4 md:p-6 space-y-4">
                    <ComparisonBars
                      rows={[
                        { label: company.company, value: company.baseMonthly, highlight: true },
                        ...industryComparisons
                          .filter((s) => s.industryAvgMonthly !== null)
                          .map((s) => ({
                            label: `${industryLabel(s.industry)}の平均`,
                            value: s.industryAvgMonthly as number,
                            href: `/industries/${encodeURIComponent(s.industry)}`,
                          })),
                        ...(siteAvgMonthly !== null ? [{ label: "掲載企業の平均", value: siteAvgMonthly }] : []),
                      ]}
                    />
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {industryComparisons
                        .map((s) => `${industryLabel(s.industry)}（掲載${s.totalInIndustry}社）で${s.rankInIndustry}位`)
                        .join("、")}
                      。業界平均は当サイト掲載企業の平均です。棒は0円から描いています。
                    </p>
                  </CardContent>
                </Card>
              )}
              {/* 【SEO】業界×給与のクロス条件一覧への内部リンク */}
              {industryListDefs.length > 0 && (
                <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1">
                  {industryListDefs.map((d) => (
                    <Link
                      key={d.slug}
                      href={`/lists/${encodeURIComponent(d.slug)}`}
                      className="text-sm text-primary hover:underline"
                    >
                      {d.shortName}の企業一覧（{d.count}社）→
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* --- 手取りの内訳（「企業名 初任給 手取り」で流入を取るための中核セクション）---
              大手就活サイトは額面しか載せないため、控除の内訳まで示せるのが差別化点。
              実測でこの系統のクエリは6.5位・CTR50%を記録しており、伸ばす価値が高い。

              【重複を解消した】以前はこのセクションの冒頭で
                ・「額面は月額¥600,000で、1年目の手取りは約¥483,000です」という文章
                ・額面／1年目／2年目を並べた表
              を出していたが、どちらも上の給与カードとまったく同じ数字だった。
              同じ金額がページ内に3回登場する状態で、
              検索キーワードのために見出しと本文を水増ししたように見えていた。

              金額は上のカードに任せ、このセクションは
              「何が引かれてその金額になるのか」だけを担当する。 */}
          {netSalary && (
            <section id="take-home" className="space-y-5 scroll-mt-24">
              <h2 className="jp-heading text-lg md:text-xl font-bold text-primary border-b-2 border-primary/50 pb-2 leading-snug">
                {company.company}の初任給の手取りはいくら？
              </h2>

              <Card className="py-0 gap-0">
                <CardContent className="p-4 md:p-5">
                  {/*【見出しへの答えを最初に置く】
                      重複を避けようとして手取り額をこのセクションから
                      いったん外したが、見出しが「手取りはいくら？」である以上、
                      答えがこの中に無いのは不親切だった。

                      上のカードにも同じ金額は出るが、あちらは
                      年収・設立・従業員数と並ぶ一覧の1項目で、
                      こちらは問いに直接答える場所。役割が違うので残す。
                      （以前あった額面の再掲と導入文の重複は削除済み） */}
                  <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 pb-3 border-b">
                    <div>
                      <p className="text-xs text-muted-foreground">手取り（1年目）</p>
                      <p className="text-2xl font-bold text-primary tabular whitespace-nowrap">
                        約¥{roundNet(netSalary.netMonthlyFirstYear).toLocaleString()}
                        <span className="ml-1 text-sm font-normal text-muted-foreground">/月</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">手取り（2年目〜）</p>
                      <p className="text-lg font-bold text-foreground tabular whitespace-nowrap">
                        約¥{roundNet(netSalary.netMonthlySecondYear).toLocaleString()}
                        <span className="ml-1 text-sm font-normal text-muted-foreground">/月</span>
                      </p>
                    </div>
                  </div>

                  {/* 差し引かれる合計。額面と手取りの差を1つの数字で示す */}
                  <div className="flex items-baseline justify-between gap-3 mt-3">
                    <span className="text-sm text-muted-foreground">
                      額面から差し引かれる合計
                    </span>
                    <span className="text-base font-semibold text-foreground tabular whitespace-nowrap">
                      −¥{(netSalary.grossMonthly - roundNet(netSalary.netMonthlyFirstYear)).toLocaleString()}
                    </span>
                  </div>

                  {/* 内訳は折りたたむ（知りたい人だけ開けばよい）。
                      折りたたんでも中身はHTMLに含まれるため検索エンジンには読まれる。 */}
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-semibold text-primary hover:underline">
                      内訳を見る
                    </summary>
                    <table className="w-full mt-3 text-sm md:text-[15px]">
                      <caption className="sr-only">
                        {company.company}の初任給から差し引かれる控除の内訳
                      </caption>
                      <tbody>
                        <tr className="border-b">
                          <th scope="row" className="py-2 text-left font-normal text-muted-foreground">
                            健康保険料
                          </th>
                          <td className="py-2 text-right">−¥{netSalary.healthInsurance.toLocaleString()}</td>
                        </tr>
                        <tr className="border-b">
                          <th scope="row" className="py-2 text-left font-normal text-muted-foreground">
                            厚生年金保険料
                          </th>
                          <td className="py-2 text-right">−¥{netSalary.pension.toLocaleString()}</td>
                        </tr>
                        <tr className="border-b">
                          <th scope="row" className="py-2 text-left font-normal text-muted-foreground">
                            雇用保険料
                          </th>
                          <td className="py-2 text-right">−¥{netSalary.employmentInsurance.toLocaleString()}</td>
                        </tr>
                        <tr>
                          <th scope="row" className="py-2 text-left font-normal text-muted-foreground">
                            所得税
                          </th>
                          <td className="py-2 text-right">−¥{netSalary.incomeTaxMonthly.toLocaleString()}</td>
                        </tr>
                      </tbody>
                    </table>
                    <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
                      独身・扶養なしを前提とした概算です。新卒1年目は前年の所得が無いため
                      住民税がかかりません。2年目からは住民税（月約¥
                      {netSalary.residentTaxMonthly.toLocaleString()}）が加わるため、手取りは1年目より少なくなります。
                      賞与・残業代・各種手当は含まない月給ベースの試算です。
                    </p>
                  </details>

                  {/*【導線を1つに集約】以前はこの位置に青いテキストリンクが2本、
                      さらに上の給与カードにも2本あり、同じシミュレーターへの
                      リンクが2箇所に重複していた。どこを押せばよいか分かりにくく、
                      回遊リンクを機械的に並べたページに見えていた。

                      主要な操作（自分の条件で計算し直す）はボタン1つに絞り、
                      関連ページへの案内は控えめな文字で下に添える。 */}
                  <div className="mt-4">
                    <Button asChild className="w-full sm:w-auto font-semibold">
                      <Link
                        href={`/simulator?monthly=${netSalary.grossMonthly}&name=${encodeURIComponent(company.company)}`}
                      >
                        扶養人数を変えて計算する
                        <ArrowRightIcon className="ml-1 h-4 w-4" />
                      </Link>
                    </Button>
                    {nearestTakeHome !== null && (
                      <p className="mt-2.5 text-xs text-muted-foreground">
                        <Link
                          href={`/take-home/${nearestTakeHome}`}
                          className="underline underline-offset-2 hover:text-foreground"
                        >
                          額面{manLabel(nearestTakeHome)}の手取り早見表
                        </Link>
                        {typeof company.annualSalary === "number" && (
                          <>
                            {" ・ "}
                            <Link
                              href="/ranking/annual"
                              className="underline underline-offset-2 hover:text-foreground"
                            >
                              想定年収ランキング
                            </Link>
                          </>
                        )}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </section>
          )}

          {/* --- 平均年収と伸び率 ---
              【空の見出しを直した】以前は「◯◯の平均年収はいくら？」のすぐ下に
              「◯◯の給料はどれくらい上がる？」が続き、見出しの下に答えが無かった。
              平均年収のデータが無い企業（GMOなど）でも見出しだけが出ていた。
              ・データが無い企業 → 見出しごと出さない
              ・ある企業 → 見出しの直後に答えの数字を置く */}
          {averageSalaryMan !== null && (
            <section id="average-salary" className="space-y-6 scroll-mt-24">
              <h2 className="jp-heading text-lg md:text-xl font-bold text-primary border-b-2 border-primary/50 pb-2 leading-snug">
                {company.company}の平均年収はいくら？
              </h2>
              <div>
                <p className="text-2xl md:text-3xl font-bold tabular">
                  {Math.round(averageSalaryMan).toLocaleString()}
                  <span className="text-base font-semibold">万円</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  全社員の平均年間給与（有価証券報告書・提出会社単体）。管理職・ベテラン社員を含みます。
                </p>
              </div>

              {/* 初任給 → 平均年収の伸び */}
              {salaryGrowth && (
                <div className="space-y-4">
                  <h3 className="jp-heading text-lg md:text-xl font-bold text-foreground">
                    {company.company}の給料はどれくらい上がる？
                  </h3>
                  <div className="grid grid-cols-3 gap-2 md:gap-3">
                    <div className="rounded-xl border bg-card p-3 md:p-4 text-center">
                      <p className="text-xs text-muted-foreground mb-1">初任給ベース年収</p>
                      <p className="text-base md:text-xl font-bold text-foreground tabular">
                        {Math.round(salaryGrowth.starterAnnual / 10000).toLocaleString()}
                        <span className="text-xs font-normal text-muted-foreground">万円</span>
                      </p>
                    </div>
                    {/* 【並び順】初任給ベース年収 → 平均年収 → 伸び倍率。
                        伸び倍率は左の2枚（720万 → 1,521万）から出てくる計算結果なので、
                        元になる2つの金額の間に挟まっていると
                        何を何で割った数字なのかが読み取れなかった。
                        「いくらで入って、いくらになって、つまり何倍か」の順に並べる。
                        倍率を右端に置くと、この節の結論がそのまま右端に来る。 */}
                    <div
                      className={`rounded-xl border p-3 md:p-4 text-center ${
                        salaryGrowth.isAverageTop ? "border-red-500/40 bg-red-500/5" : "bg-card"
                      }`}
                    >
                      <p className="text-xs text-muted-foreground mb-1">平均年収</p>
                      <p
                        className={`text-base md:text-xl font-bold tabular ${
                          salaryGrowth.isAverageTop
                            ? "text-red-600 dark:text-red-500"
                            : "text-foreground"
                        }`}
                      >
                        {Math.round(salaryGrowth.averageAnnual / 10000).toLocaleString()}
                        <span className="text-xs font-normal text-muted-foreground">万円</span>
                      </p>
                      <p
                        className={`text-[11px] mt-1 font-semibold ${
                          salaryGrowth.isAverageTop
                            ? "text-red-600 dark:text-red-500"
                            : "text-muted-foreground"
                        }`}
                      >
                        {salaryGrowth.averageSampleCount}社中{salaryGrowth.averageRank}位
                      </p>
                    </div>
                    {/* 【強調】上位10%以内の数値は赤字にして一目で分かるようにする。
                        色だけに頼らないよう「◯位」の表記も併記している（色覚多様性への配慮）。 */}
                    <div
                      className={`rounded-xl border-2 p-3 md:p-4 text-center ${
                        salaryGrowth.isRatioTop
                          ? "border-red-500/40 bg-red-500/5"
                          : "border-primary/30 bg-primary/5"
                      }`}
                    >
                      <p className="text-xs text-muted-foreground mb-1">伸び倍率</p>
                      <p
                        className={`text-base md:text-xl font-bold tabular ${
                          salaryGrowth.isRatioTop ? "text-red-600 dark:text-red-500" : "text-primary"
                        }`}
                      >
                        {Math.round(salaryGrowth.ratio * 10) / 10}
                        <span className="text-xs font-normal text-muted-foreground">倍</span>
                      </p>
                      <p
                        className={`text-[11px] mt-1 font-semibold ${
                          salaryGrowth.isRatioTop
                            ? "text-red-600 dark:text-red-500"
                            : "text-muted-foreground"
                        }`}
                      >
                        {salaryGrowth.sampleCount}社中{salaryGrowth.ratioRank}位
                      </p>
                    </div>
                  </div>
                  <p className="text-[15px] md:text-base leading-[1.9] text-muted-foreground">
                    {emphasizeCompanyName(salaryGrowth.summary, company.company)}
                  </p>
                  {/* 【導線】ここで出している順位は、そのままランキングページの軸になっている。
                      「◯社中◯位」を見た直後に全体像へ移動できるようにする。
                      内部リンクとしても、指標ランキング側の評価を押し上げる。 */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Link
                      href="/ranking/growth"
                      className="group flex h-14 items-center justify-between gap-2 rounded-xl border-2 bg-card px-4 text-[15px] font-bold text-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      <span className="flex items-center gap-2">
                        <TrendingUpIcon className="h-5 w-5 shrink-0 text-primary" />
                        伸び率ランキング（{salaryGrowth.sampleCount}社）
                      </span>
                      <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    </Link>
                    <Link
                      href="/ranking/average"
                      className="group flex h-14 items-center justify-between gap-2 rounded-xl border-2 bg-card px-4 text-[15px] font-bold text-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      <span className="flex items-center gap-2">
                        <WalletIcon className="h-5 w-5 shrink-0 text-primary" />
                        平均年収ランキング
                      </span>
                      <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    </Link>
                  </div>
                </div>
              )}

            </section>
          )}

          {/* --- 業績（有価証券報告書） --- */}
          {hasPerformanceSection && (
            <section id="financials" className="space-y-8 scroll-mt-24">
              <h2 className="jp-heading text-lg md:text-xl font-bold text-primary border-b-2 border-primary/50 pb-2 leading-snug">
                {company.company}の業績は？売上高と利益率
              </h2>

              {/* 財務ハイライト */}
              {financialMetrics.length > 0 && (
                <div className="space-y-3">
                  <Card className="py-0 gap-0">
                    <CardContent className="p-4 md:p-5">
                      <table className="w-full text-sm md:text-[15px]">
                        <caption className="sr-only">
                          {company.company}の有価証券報告書ベースの業績データ
                        </caption>
                        <tbody>
                          {financialMetrics.map((m, i) => (
                            <tr
                              key={m.key}
                              className={i < financialMetrics.length - 1 ? "border-b" : ""}
                            >
                              <th
                                scope="row"
                                className="py-2.5 text-left font-normal text-muted-foreground"
                              >
                                {m.label}
                              </th>
                              <td
                                className={`py-2.5 text-right font-semibold tabular ${
                                  m.isTop ? "text-red-600 dark:text-red-500" : ""
                                }`}
                              >
                                {m.value}
                              </td>
                              {/* 【順位】金額だけでは高いか低いか伝わらないため、
                                  掲載企業内での順位を添える。上位10%は赤字で強調。 */}
                              <td
                                className={`py-2.5 pl-3 text-right text-xs whitespace-nowrap ${
                                  m.isTop
                                    ? "text-red-600 dark:text-red-500 font-semibold"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {m.rank ? `${m.total}社中${m.rank}位` : ""}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      {/* 一人当たり指標が何を分母にしているかを明示する。
                          連結・単体の差が大きい企業では具体的な人数を添えて注意を促す。 */}
                      {perEmployeeNote && (
                        <p className="mt-3 pt-3 border-t text-xs text-muted-foreground leading-relaxed">
                          ※{perEmployeeNote}
                        </p>
                      )}

                      {/* 【導線】表に出している順位は、それぞれ独立したランキングページの軸。
                          「この会社は何位なのか」を見た読者を、その指標の全体像へ送る。 */}
                      <div className="mt-4 pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Link
                          href="/ranking/profit-per-employee"
                          className="group flex h-14 items-center justify-between gap-2 rounded-xl border-2 bg-card px-4 text-[15px] font-bold text-foreground transition-colors hover:border-primary hover:text-primary"
                        >
                          <span className="flex items-center gap-2">
                            <CoinsIcon className="h-5 w-5 shrink-0 text-primary" />
                            一人当たり利益ランキング
                          </span>
                          <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>
                        <Link
                          href="/ranking/margin"
                          className="group flex h-14 items-center justify-between gap-2 rounded-xl border-2 bg-card px-4 text-[15px] font-bold text-foreground transition-colors hover:border-primary hover:text-primary"
                        >
                          <span className="flex items-center gap-2">
                            <PercentIcon className="h-5 w-5 shrink-0 text-primary" />
                            営業利益率ランキング
                          </span>
                          <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* 【当サイト独自の分析】ここが他サイトに無い価値なので、
                  本文より一段大きい文字と広い行間で読ませる。
                  左のアクセント罫と余白で「解説パート」であることを視覚的に示す。 */}
              {financialInsight && (
                <div className="pt-2">
                  <h3 className="text-xl md:text-2xl font-bold text-foreground mb-4">
                    稼ぐ力に対して、給与は高いのか
                  </h3>
                  <p className="text-[17px] md:text-lg leading-[2] text-foreground border-l-4 border-primary/30 pl-4 md:pl-5">
                    {emphasizeCompanyName(financialInsight.summary, company.company)}
                  </p>
                </div>
              )}

              {/* ビジネスモデルの型（資本装備率から判定） */}
              {businessModel && (
                <div className="pt-2">
                  <h3 className="text-xl md:text-2xl font-bold text-foreground mb-4">
                    設備で稼ぐ会社か、人で稼ぐ会社か
                  </h3>
                  <p className="text-[17px] md:text-lg leading-[2] text-foreground border-l-4 border-primary/30 pl-4 md:pl-5">
                    {emphasizeCompanyName(businessModel.summary, company.company)}
                  </p>
                </div>
              )}

              {/* 出典。有報が一次情報であることを明示し、YMYL領域での信頼性を担保する */}
              {financialSource && (
                <p className="text-xs text-muted-foreground leading-relaxed pt-1 border-t">
                  出典: {financialSource}。平均年収は提出会社（単体）の全社員平均で、
                  管理職・ベテラン社員を含みます。新卒入社時の年収とは異なります。
                  {/* 【母集団の明示】有報の提出義務があるのは原則上場企業なので、
                      この数値は上場企業の水準である。書かないと日本企業全体の
                      相場だと誤解される。 */}
                  {LISTED_COMPANY_NOTE}
                </p>
              )}
            </section>
          )}

          {/* 広告1/2: 給与・業界内比較を見た直後の自然な区切り（ページ上部で唯一の広告） */}
          <div>
            <DynamicAdBanner />
          </div>

          {/*【配置】事業内容を手取りの直後に置く。
              手取り（額面からいくら手元に残るか）を見たあと、
              読み手の関心は「そもそも何をして稼いでいる会社なのか」に移る。
              給与の数字と、その原資である事業の話を隣り合わせにする。
              以前は有価証券報告書の業績データより後ろにあり、
              事業内容にたどり着く前に数表が続いていた。 */}
          {/* --- 企業概要（事業内容・強み・将来性・給与の補足） --- */}
          <section id="business" className="space-y-8 scroll-mt-24">
            {company.long_description && <div className="space-y-3">
              {/* 「企業名 企業研究」を拾うため、見出しにもキーワードを含める */}
              {/* 【Safariでの折り返し対策】
                  以前は「企業研究：{社名}の事業内容」を1つのテキストにしていたため、
                  Safariで「霞ヶ関キ／ャピタルの事業内容」のように社名の途中で
                  改行されていた。Chromeは word-break: auto-phrase を解釈するが
                  Safariは非対応で、日本語をどこでも改行してしまうため。

                  対策は2つ。
                  ① 「企業研究」を上の行に分離し、社名から始まる行に幅を与える
                  ② 社名を .jp-nobreak で囲み、その中では改行させない
                  ②だけだと極端に長い社名がはみ出すので、
                  overflow-wrap: anywhere を併用して必要なときだけ折り返す。 */}
              <h3 className="text-xl md:text-2xl font-bold text-primary border-b-2 border-primary/50 pb-2">
                <span className="flex items-center gap-2 text-sm md:text-base font-semibold text-muted-foreground mb-1">
                  <Info className="w-4 h-4 md:w-5 md:h-5 shrink-0" />
                  企業研究
                </span>
                <span className="block">
                  <span className="jp-nobreak">{company.company}</span>の事業内容
                </span>
              </h3>
              <div
                /* 幅は制限しない。下の「強み」「将来性」カードと左右の位置を揃えるため、
                   親要素の幅いっぱいに広げる（max-w-[42em]を入れると幅が揃わず不自然になる）。 */
                className="prose prose-p:text-[17px] md:prose-p:text-lg dark:prose-invert max-w-none leading-relaxed text-foreground"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(company.long_description) }}
              />
            </div>}

            {/* 強み・将来性は短文のため2カラムのカード形式で表示（レイアウトの均等化） */}
            {(company.strength || company.future_potential) && (
              <div className="grid sm:grid-cols-2 gap-4">
                {company.strength && (
                  <Card className="py-0 gap-0">
                    <CardContent className="p-4 md:p-5">
                      <h3 className="flex items-center gap-2 text-base md:text-lg font-bold text-primary mb-2">
                        <TrendingUp className="w-5 h-5" />強み
                      </h3>
                      <div
                        className="prose prose-sm md:prose-base dark:prose-invert max-w-none leading-relaxed text-foreground"
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(company.strength) }}
                      />
                    </CardContent>
                  </Card>
                )}
                {company.future_potential && (
                  <Card className="py-0 gap-0">
                    <CardContent className="p-4 md:p-5">
                      <h3 className="flex items-center gap-2 text-base md:text-lg font-bold text-primary mb-2">
                        <Sparkles className="w-5 h-5" />将来性
                      </h3>
                      <div
                        className="prose prose-sm md:prose-base dark:prose-invert max-w-none leading-relaxed text-foreground"
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(company.future_potential) }}
                      />
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {company.salary_details && <div className="space-y-3">
              <h3 className="flex items-center gap-2.5 text-xl md:text-2xl font-bold text-primary border-b-2 border-primary/50 pb-2">
                <DollarSign className="w-5 h-5" />給与に関する補足
              </h3>
              <div
                className="prose prose-p:text-[17px] md:prose-p:text-base dark:prose-invert max-w-none md:max-w-[42em] leading-relaxed text-foreground"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(company.salary_details) }}
              />
            </div>}
          </section>


          {/* 広告2/2: 記事本文・FAQを読み終えた後、関連企業への回遊直前（上部広告との隣接を避けるため本文がある場合のみ） */}
          {(faq.length > 0 || company.long_description || company.strength || company.future_potential || company.salary_details) && (
            <div>
              <DynamicAdBanner />
            </div>
          )}

          {/* --- 同業界の関連企業（全所属業界から統合・内部リンク強化） --- */}
          {stats.relatedCompanies.length > 0 && (
            <section className="space-y-6">
              <h2 className="jp-heading text-lg md:text-xl font-bold text-primary border-b-2 border-primary/50 pb-2 leading-snug">
                同じ業界の他の企業
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {stats.relatedCompanies.map((c) => (
                  <Link
                    key={c.id}
                    href={`/companies/${c.id}`}
                    className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-accent transition-colors"
                  >
                    <CompanyLogo
                      logo={c.logo}
                      domain={c.domain}
                      company={c.company}
                      size={40}
                      className="w-10 h-10 rounded object-contain border bg-background flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{c.company}</p>
                      <p className="text-sm text-muted-foreground">
                        {typeof c.baseMonthly === "number"
                          ? `初任給 ¥${c.baseMonthly.toLocaleString()}/月`
                          : typeof c.annualSalary === "number"
                            ? `想定年収 ¥${c.annualSalary.toLocaleString()}`
                            : c.industry.split("/")[0]}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
              <div className="flex flex-wrap justify-end gap-x-6 gap-y-1">
                {stats.industryStats.map((s) => (
                  <Link
                    key={s.industry}
                    href={`/industries/${encodeURIComponent(s.industry)}`}
                    className="text-sm text-primary hover:underline"
                  >
                    {s.industry}業界のランキングをすべて見る →
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* --- ランキング前後の企業＋比較導線（給与を見た直後の自然な次クリック） --- */}
          {(neighbors.prev || neighbors.next || compareCandidates.length > 0) && (
            <section>
              <Card className="py-0 gap-0">
                <CardContent className="p-4 md:p-5 space-y-4">
                  {neighbors.rank !== null && (neighbors.prev || neighbors.next) && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-2">
                        初任給ランキング {neighbors.rank}位 / {neighbors.total}社中 — 前後の企業
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        {neighbors.prev ? (
                          <Link
                            href={`/companies/${neighbors.prev.id}`}
                            className="flex items-center gap-2 p-2.5 rounded-lg border bg-card hover:bg-accent transition-colors min-w-0"
                          >
                            <span className="text-xs text-muted-foreground flex-shrink-0">↑{neighbors.rank - 1}位</span>
                            <span className="text-sm font-semibold truncate">{neighbors.prev.company}</span>
                            {typeof neighbors.prev.baseMonthly === "number" && (
                              <span className="text-xs text-muted-foreground ml-auto flex-shrink-0 hidden sm:inline">
                                ¥{neighbors.prev.baseMonthly.toLocaleString()}
                              </span>
                            )}
                          </Link>
                        ) : <div />}
                        {neighbors.next ? (
                          <Link
                            href={`/companies/${neighbors.next.id}`}
                            className="flex items-center gap-2 p-2.5 rounded-lg border bg-card hover:bg-accent transition-colors min-w-0"
                          >
                            <span className="text-xs text-muted-foreground flex-shrink-0">↓{neighbors.rank + 1}位</span>
                            <span className="text-sm font-semibold truncate">{neighbors.next.company}</span>
                            {typeof neighbors.next.baseMonthly === "number" && (
                              <span className="text-xs text-muted-foreground ml-auto flex-shrink-0 hidden sm:inline">
                                ¥{neighbors.next.baseMonthly.toLocaleString()}
                              </span>
                            )}
                          </Link>
                        ) : <div />}
                      </div>
                    </div>
                  )}
                  {compareCandidates.length > 0 && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-2">
                        {primaryIndustry ? `${primaryIndustry}業界の企業と比較する` : "同業界の企業と比較する"}
                      </p>
                      {/* 【rel="nofollow"】比較ページは robots.txt で Disallow にしたが、
                          リンクが残っているとGooglebotはURLを「発見」し、
                          Search Console の「検出 - インデックス未登録」に積み上がる。
                          nofollow を付けて、そもそも辿る対象から外す。
                          読者にとっては有用な機能なので、リンク自体は残す。 */}
                      <div className="flex flex-wrap gap-2">
                        {compareCandidates.map((c) => (
                          <Button key={c.id} asChild variant="outline" size="sm" className="bg-transparent">
                            <Link href={`/compare/${pairSlug(company.id, c.id)}`} rel="nofollow">
                              vs {c.company}
                            </Link>
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </section>
          )}

          {/* 広告3/3: 前後の企業を見た後、業界内比較に進む前の区切り。
              広告1（給与の直後）・広告2（FAQの直後）とは十分に離れており、
              本文を分断しない位置。ここまで読む読者は関心が高く可視性も見込める。 */}
          {industryComparisons.length > 0 && (
            <div>
              <DynamicAdBanner />
            </div>
          )}


          {/* --- 貯蓄（いくら貯まるか → どうすれば貯まるか）---
              【根拠のある数字にする】「年間◯万円貯められます」と根拠なく書かない。
              公的統計から「手取りに対して手元に残る割合」を取り、この企業の手取りに掛ける。
              1つの数字ではなく幅で出すのは、統計上の黒字率（借金返済等を含む）と
              先取り貯蓄の一般的な目安に開きがあり、実際はその間に収まるため。
              詳しい考え方は lib/savings.ts のコメントに書いている。 */}
          {savings && (
            /*【折りたたみ】貯蓄とFAQは読む人が限られるため閉じておく。
               <details> の中身は最初からHTMLに入っているので、検索エンジンには従来どおり読まれる。 */
            <details id="savings" className="group scroll-mt-24 rounded border bg-card">
              <summary className="cursor-pointer list-none px-4 py-3 md:px-5 md:py-4 [&::-webkit-details-marker]:hidden">
              <h2 className="jp-heading inline text-lg md:text-xl font-bold text-primary leading-snug">
                {company.company}なら年間いくら貯められる？
              </h2>
                <span className="ml-2 text-sm text-muted-foreground transition-transform inline-block group-open:rotate-180">⌄</span>
              </summary>
              <div className="space-y-5 px-4 pb-5 md:px-5">

              <Card className="py-0 gap-0">
                <CardContent className="p-4 md:p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border bg-card p-3 md:p-4">
                      <p className="text-xs text-muted-foreground mb-1">
                        手取りの{SAVINGS_BENCHMARK.ruleOfThumbMax}%を貯蓄した場合
                      </p>
                      {/* 見出しに「年間いくら貯められる？」とあるので
                          数字の頭に「年」を付けると重複して読みにくい */}
                      <p className="text-xl md:text-2xl font-bold text-primary tabular">
                        {Math.round(savings.conservativeAnnual / 10_000).toLocaleString()}
                        <span className="text-sm font-normal text-muted-foreground">万円</span>
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        月{savings.conservativeMonthly.toLocaleString()}円
                      </p>
                    </div>
                    <div className="rounded-xl border bg-card p-3 md:p-4">
                      {/* 【黒字率をやめた】45.3%は20%と幅が開きすぎて
                          結局いくら目指せばいいのか分からなかった。
                          「手取り − 平均支出」なら引き算の意味が明快で、
                          目標との差も「あと月いくら削るか」として読める。 */}
                      <p className="text-xs text-muted-foreground mb-1">
                        平均的な支出だと実際に残るのは
                      </p>
                      <p className="text-xl md:text-2xl font-bold text-foreground tabular">
                        {savings.realisticMonthly > 0
                          ? Math.round(savings.realisticAnnual / 10_000).toLocaleString()
                          : "0"}
                        <span className="text-sm font-normal text-muted-foreground">万円</span>
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {savings.realisticMonthly > 0
                          ? `月${savings.realisticMonthly.toLocaleString()}円`
                          : "統計上の平均支出では赤字"}
                      </p>
                    </div>
                  </div>

                  <p className="text-[15px] md:text-base leading-[1.9] text-muted-foreground">
                    {buildSavingsSummary(company.company, savings)}
                  </p>

                  {/* 【回遊】貯蓄ページへ送る。手取り別の詳細な目安と
                      到達期間はあちらに集約している */}
                  {savingsPageLink !== null && (
                    <div className="pt-4 border-t">
                      <Link
                        href={`/savings/${savingsPageLink}`}
                        className="group flex h-14 items-center justify-between gap-2 rounded-xl border-2 bg-card px-4 text-[15px] font-bold text-foreground transition-colors hover:border-primary hover:text-primary"
                      >
                        <span className="flex items-center gap-2">
                          <PiggyBankIcon className="h-5 w-5 shrink-0 text-primary" />
                          手取り{Math.round(savingsPageLink / 10_000)}万円の貯金プランを詳しく見る
                        </span>
                        <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                      </Link>
                    </div>
                  )}

                  <p className="pt-3 border-t text-xs text-muted-foreground leading-relaxed">
                    ※ 月給ベースの試算で、賞与は含めていません（新卒1年目は支給が寸志のみ、
                    あるいは支給なしの企業もあるため）。賞与があればこれに上乗せされます。
                    家賃・奨学金の返済額によって実際に貯められる金額は大きく変わります。
                    30歳時点の目標額はアンケートの平均値であり、全員が目指すべき金額ではありません。
                    出典: {SAVINGS_BENCHMARK.expenseSurvey}、{SAVINGS_BENCHMARK.assetSurvey}、
                    {SAVINGS_BENCHMARK.livingCostSurvey}、{SAVINGS_BENCHMARK.firstYearSurvey}。
                  </p>
                </CardContent>
              </Card>

              {/*【統合】以前は「貯めるために知っておきたいこと」を別セクションに分け、
                  企業概要より後ろへ離して置いていた。だが貯蓄の話が2か所に分かれると、
                  片方だけ読んで終わる形になりやすい。ひとつのセクションにまとめ、
                  「いくら貯まるか」→「どうすれば貯まるか」を続けて読めるようにする。
                  見出しは h3 に下げ、その中の小見出しを h4 にして階層を保つ。 */}
              {livingScenarios && goalAt30 && (
                <>
                  <h3 className="jp-heading text-lg md:text-xl font-bold text-primary border-b-2 border-primary/50 pb-2">
                    貯めるために知っておきたいこと
                  </h3>
                  <Card className="py-0 gap-0">
                    <CardContent className="p-4 md:p-5 space-y-4">
                      {/* 【当サイト独自の切り口】
                          銀行のコラムは「手取りの1〜2割を貯めましょう」で終わる。
                          実際に効くのは住まいの選択で、統計上は年110万円以上の差がつく。
                          初任給が月5万円高い企業を選んでも年60万円の差にしかならないので、
                          就活生にとってはこちらのほうがインパクトが大きい。
                          企業ごとの手取りを持っている当サイトだから具体的に出せる。 */}
                      {livingScenarios && (
                        <div className="pt-4 border-t space-y-3">
                          <h4 className="jp-heading text-base md:text-lg font-bold text-foreground">
                            住まい方でどれくらい変わる？
                          </h4>
                          <div className="grid grid-cols-2 gap-3">
                            {livingScenarios.map((s) => (
                              <div
                                key={s.key}
                                className={`rounded-xl border p-3 md:p-4 ${
                                  s.beatsAverage ? "border-primary/40 bg-primary/5" : "bg-card"
                                }`}
                              >
                                <p className="text-xs text-muted-foreground mb-1">{s.label}</p>
                                <p
                                  className={`text-xl md:text-2xl font-bold tabular ${
                                    s.annualSurplus > 0 ? "text-primary" : "text-muted-foreground"
                                  }`}
                                >
                                  {s.annualSurplus > 0
                                    ? Math.round(s.annualSurplus / 10_000).toLocaleString()
                                    : "0"}
                                  <span className="text-sm font-normal text-muted-foreground">万円</span>
                                </p>
                                <p className="mt-1 text-[11px] text-muted-foreground">
                                  年間支出 約{Math.round(s.annualCost / 10_000).toLocaleString()}万円
                                </p>
                              </div>
                            ))}
                          </div>
                          <p className="text-[15px] md:text-base leading-[1.9] text-muted-foreground">
                            {livingComparison}
                          </p>
                        </div>
                      )}

                      {/* 30歳時点の目標額に間に合うかの逆算 */}
                      {goalAt30 && (
                        <div className="pt-4 border-t space-y-2">
                          <h4 className="jp-heading text-base md:text-lg font-bold text-foreground">
                            30歳までに1,000万円は貯まる？
                          </h4>
                          <p className="text-[15px] md:text-base leading-[1.9] text-muted-foreground">
                            {SAVINGS_BENCHMARK.firstYearSurvey}によると、社会人2年目が考える30歳時点の
                            目標貯蓄額は平均
                            <strong className="text-foreground">
                              {Math.round(goalAt30.goal / 10_000).toLocaleString()}万円
                            </strong>
                            です。新卒入社から{SAVINGS_BENCHMARK.yearsTo30}年で割ると、
                            年<strong className="text-foreground">
                              {Math.round(goalAt30.requiredAnnual / 10_000).toLocaleString()}万円
                            </strong>
                            のペースが必要になります。
                            {company.company}の手取りで{SAVINGS_BENCHMARK.ruleOfThumbMax}%を貯めると年
                            {Math.round(goalAt30.actualAnnual / 10_000).toLocaleString()}万円なので、
                            {goalAt30.achievable
                              ? "初任給のままでも計算上は届く水準です。"
                              : `そのままでは年${Math.round(goalAt30.shortfallAnnual / 10_000).toLocaleString()}万円足りません。ただし給与は年次とともに上がるため、昇給と賞与でこの差は縮まります。`}
                            {salaryGrowth
                              ? `${company.company}の平均年収は初任給ベースの${Math.round(salaryGrowth.ratio * 10) / 10}倍なので、昇給後はより余裕が出ます。`
                              : ""}
                          </p>
                        </div>
                      )}

                    </CardContent>
                  </Card>
                </>
              )}
              </div>
            </details>
          )}


          {/* --- よくある質問（FAQPageスキーマと同一内容・データ穴埋めで自動生成） --- */}
          {faq.length > 0 && (
            <details id="faq" className="group scroll-mt-24 rounded border bg-card">
              <summary className="cursor-pointer list-none px-4 py-3 md:px-5 md:py-4 [&::-webkit-details-marker]:hidden">
                <h2 className="jp-heading inline text-lg md:text-xl font-bold text-primary leading-snug">
                  {company.company}に関するよくある質問
                </h2>
                <span className="ml-2 text-sm text-muted-foreground transition-transform inline-block group-open:rotate-180">⌄</span>
              </summary>
              <div className="px-4 pb-5 md:px-5">
              <dl className="space-y-5">
                {faq.map((item, i) => (
                  <div key={i} className="space-y-1.5">
                    {/* 社名を太字にして視認性を上げる（JSON-LD側は加工前のプレーンテキスト） */}
                    <dt className="font-bold text-[16px] md:text-lg">
                      Q. {emphasizeCompanyName(item.question, company.company)}
                    </dt>
                    <dd className="text-[15px] md:text-base leading-[1.9] text-muted-foreground">
                      A. {emphasizeCompanyName(item.answer, company.company)}
                    </dd>
                  </div>
                ))}
              </dl>
              </div>
            </details>
          )}

          {/* --- 閲覧履歴（localStorage・回遊導線） --- */}
          <div>
            <RecentlyViewed
              current={{
                id: company.id,
                name: company.company,
                monthly: typeof company.baseMonthly === "number" ? company.baseMonthly : null,
              }}
            />
          </div>

          {/* --- コメント欄（常に最後） --- */}
          <section className="border-t pt-10">
            <CommentSection companyId={company.id} />
          </section>
        </div>
      </main>
      <Footer />
    </div>
    </>
  )
}