import Link from "next/link"

/**
 * 金額を横棒で並べて比べる。
 *
 * 【なぜ横棒か】「業界平均との差 +¥189,920」だけでは、どれくらい高いのかが
 * 感覚で掴めない。同じ物差しの棒を並べれば、差の大きさが一目で分かる。
 *
 * 【棒は必ず0円から描く】途中（たとえば30万円）から描くと、
 * 1割の差が何倍もの差に見えてしまう。データサイトとして差を誇張しない。
 *
 * 使っている場所：企業ページの「業界内での初任給の位置づけ」、業界別ページ。
 */
export interface ComparisonBarRow {
  label: string
  value: number
  /** その会社（主役）だけ青、ほかは灰色 */
  highlight?: boolean
  href?: string
  /** 「14社」など、ラベルの後ろに小さく添える補足 */
  meta?: string
  /** 掲載社数が少ないなど、値が安定しない行に付ける */
  reference?: boolean
}

export function ComparisonBars({
  rows,
  unit = "円",
  max,
}: {
  rows: ComparisonBarRow[]
  unit?: string
  /** 棒の右端に当たる値。省略時は最大値 */
  max?: number
}) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="space-y-2">
      {rows.map((r) => {
        const width = Math.max(0, Math.min(100, (r.value / top) * 100))
        const labelInner = (
          <>
            {r.label}
            {r.reference && (
              <span className="ml-1.5 rounded border px-1 py-px text-[11px] font-normal text-muted-foreground align-middle">
                参考値
              </span>
            )}
            {r.meta && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{r.meta}</span>}
          </>
        )
        return (
          <li
            key={`${r.label}-${r.value}`}
            className="grid grid-cols-[minmax(0,7rem)_1fr_auto] md:grid-cols-[minmax(0,13rem)_1fr_auto] items-center gap-2 md:gap-3"
          >
            <span className={`truncate text-xs md:text-sm ${r.highlight ? "font-bold text-foreground" : "text-muted-foreground"}`}>
              {r.href ? (
                <Link href={r.href} className="hover:underline">
                  {labelInner}
                </Link>
              ) : (
                labelInner
              )}
            </span>
            <span className="block h-3.5" aria-hidden="true">
              <span
                className={`block h-full rounded-sm ${r.highlight ? "bg-primary" : "bg-muted-foreground/30"}`}
                style={{ width: `${width}%` }}
              />
            </span>
            <span className={`text-right text-xs md:text-sm font-bold tabular whitespace-nowrap ${r.highlight ? "text-primary" : "text-foreground"}`}>
              {r.value.toLocaleString()}
              {unit}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
