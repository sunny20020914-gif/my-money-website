// 初任給（月額額面）から手取り額を概算する純粋関数。
// 前提: 新卒・独身・扶養なし・東京勤務の概算値。
// - 健康保険: 協会けんぽ相当 約10%（労使折半で本人負担 5.0%）
//   ＋子ども・子育て支援金 0.23%（労使折半で本人負担 0.115%・2026年4月分から）
// - 厚生年金: 18.3%（労使折半で本人負担 9.15%、標準報酬月額上限 65万円）
// - 雇用保険: 本人負担 0.5%（2026年度。2025年度までは0.55%）
// - 所得税: 年収換算して給与所得控除・基礎控除・社会保険料控除を適用し、
//   税率表（復興特別所得税込み）で計算して月割り
//   基礎控除・給与所得控除は令和8・9年分（2026・2027年分）の改正後の額。
//   毎月の源泉徴収には2027年1月から反映される。
//
// 【2028年以降の見直し】基礎控除の特例加算（104万・67万）と給与所得控除の特例（74万）は
// 令和8・9年分の時限措置。2028年分からは本則（基礎控除62万・給与所得控除の最低69万）に戻る。
// - 住民税: 新卒1年目は徴収されない（前年所得ゼロのため）。
//   2年目以降の目安として別途計算する（所得割10% + 均等割5,000円/年）

const HEALTH_RATE = 0.05
/** 子ども・子育て支援金（本人負担）。健康保険料と一緒に徴収されるので、健康保険料に含めて表示する */
const CHILD_SUPPORT_RATE = 0.00115
const HEALTH_CAP = 1_390_000 // 健康保険の標準報酬月額上限
const PENSION_RATE = 0.0915
const PENSION_CAP = 650_000 // 厚生年金の標準報酬月額上限
const EMPLOYMENT_RATE = 0.005

// 給与所得控除（年収ベース）
// 令和8・9年分は最低保障額が74万円（本則69万＋特例5万）。年収約220万円以下でだけ効く。
function salaryIncomeDeduction(annualGross: number): number {
  let d: number
  if (annualGross <= 1_800_000) d = annualGross * 0.4 - 100_000
  else if (annualGross <= 3_600_000) d = annualGross * 0.3 + 80_000
  else if (annualGross <= 6_600_000) d = annualGross * 0.2 + 440_000
  else if (annualGross <= 8_500_000) d = annualGross * 0.1 + 1_100_000
  else d = 1_950_000
  return Math.max(740_000, d)
}

// 所得税の基礎控除（令和8・9年分）。合計所得金額で段階が分かれる。
//   489万円以下 104万（本則62万＋特例42万） / 655万円以下 67万（本則62万＋特例5万） / それ超 62万
// 以前は一律48万円で計算しており、手取りを月2千円前後少なく見積もっていた。
function basicDeductionForIncomeTax(totalIncome: number): number {
  if (totalIncome <= 4_890_000) return 1_040_000
  if (totalIncome <= 6_550_000) return 670_000
  if (totalIncome <= 23_500_000) return 620_000
  return 480_000
}

// 所得税額（課税所得ベース・復興特別所得税1.021倍込み）
function incomeTaxFromTaxable(taxable: number): number {
  let tax: number
  if (taxable <= 0) tax = 0
  else if (taxable <= 1_950_000) tax = taxable * 0.05
  else if (taxable <= 3_300_000) tax = taxable * 0.1 - 97_500
  else if (taxable <= 6_950_000) tax = taxable * 0.2 - 427_500
  else if (taxable <= 9_000_000) tax = taxable * 0.23 - 636_000
  else if (taxable <= 18_000_000) tax = taxable * 0.33 - 1_536_000
  else if (taxable <= 40_000_000) tax = taxable * 0.4 - 2_796_000
  else tax = taxable * 0.45 - 4_796_000
  return tax * 1.021
}

export interface NetSalaryEstimate {
  grossMonthly: number
  healthInsurance: number
  pension: number
  employmentInsurance: number
  socialInsuranceTotal: number
  incomeTaxMonthly: number
  /** 1年目の手取り（住民税なし） */
  netMonthlyFirstYear: number
  /** 2年目以降の住民税月額の目安 */
  residentTaxMonthly: number
  /** 2年目以降の手取りの目安 */
  netMonthlySecondYear: number
}

export interface NetSalaryOptions {
  /** 扶養人数（所得税38万円/人・住民税33万円/人の扶養控除を適用） */
  dependents?: number
}

/**
 * 月額額面から手取りを概算する。
 * 月額が数値でない（"要確認"等）場合は null を返す。
 */
export function estimateNetSalary(
  grossMonthly: number | string | null | undefined,
  options?: NetSalaryOptions,
): NetSalaryEstimate | null {
  if (typeof grossMonthly !== "number" || grossMonthly <= 0) return null
  const dependents = Math.max(0, Math.min(Math.floor(options?.dependents ?? 0), 5))

  const healthInsurance = Math.round(Math.min(grossMonthly, HEALTH_CAP) * (HEALTH_RATE + CHILD_SUPPORT_RATE))
  const pension = Math.round(Math.min(grossMonthly, PENSION_CAP) * PENSION_RATE)
  const employmentInsurance = Math.round(grossMonthly * EMPLOYMENT_RATE)
  const socialInsuranceTotal = healthInsurance + pension + employmentInsurance

  // 所得税（賞与は含めない月給ベースの概算）
  const annualGross = grossMonthly * 12
  const annualSocial = socialInsuranceTotal * 12
  const totalIncome = annualGross - salaryIncomeDeduction(annualGross) // 合計所得金額（給与のみ）
  const taxableIncome = Math.max(
    0,
    totalIncome - basicDeductionForIncomeTax(totalIncome) - 380_000 * dependents - annualSocial,
  )
  const incomeTaxMonthly = Math.round(incomeTaxFromTaxable(taxableIncome) / 12)

  // 住民税（2年目以降の目安）: 基礎控除43万円（住民税は今回の引き上げの対象外）・所得割10%・均等割5,000円/年
  const residentTaxable = Math.max(
    0,
    annualGross - salaryIncomeDeduction(annualGross) - 430_000 - 330_000 * dependents - annualSocial,
  )
  const residentTaxMonthly = Math.round((residentTaxable * 0.1 + 5_000) / 12)

  const netMonthlyFirstYear = grossMonthly - socialInsuranceTotal - incomeTaxMonthly
  const netMonthlySecondYear = netMonthlyFirstYear - residentTaxMonthly

  return {
    grossMonthly,
    healthInsurance,
    pension,
    employmentInsurance,
    socialInsuranceTotal,
    incomeTaxMonthly,
    netMonthlyFirstYear,
    residentTaxMonthly,
    netMonthlySecondYear,
  }
}

/** 概算らしさを保つため千円単位に丸めた表示用の値を返す */
export const roundNet = (v: number): number => Math.round(v / 1000) * 1000
