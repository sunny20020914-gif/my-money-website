import Link from "next/link"
import { CalculatorIcon, TableIcon, CoinsIcon, PiggyBankIcon } from "lucide-react"
import { manLabel } from "@/lib/take-home"

/**
 * トップページの「手取り・貯金」への入口。
 *
 * 【なぜ上に置くか】手取りと貯金のページはサイト内でもアクセス上位に入っている。
 * 以前はトップの一番下の「目的から探す」にしか入口が無く、
 * ランキング目当てでない人はそこまでスクロールしないと見つけられなかった。
 * ヒーローのすぐ下に、道具4つと、よく見られている額面へのリンクを置く。
 *
 * 額面のリンクは /take-home/[amount] への直リンクで、検索から来やすい
 * 「初任給30万 手取り」系のページへの内部リンクも兼ねる。
 */
const TOOLS = [
  { href: "/simulator", label: "手取りシミュレーター", sub: "額面から計算", icon: CalculatorIcon },
  { href: "/take-home", label: "手取り早見表", sub: "月20万〜60万円", icon: TableIcon },
  { href: "/take-home/annual", label: "年収別の手取り", sub: "賞与込みの年収で", icon: CoinsIcon },
  { href: "/savings", label: "貯金の目安", sub: "手取り別に毎月いくら", icon: PiggyBankIcon },
]

const POPULAR_AMOUNTS = [250_000, 300_000, 350_000, 400_000]

export function MoneyToolsLinks() {
  return (
    <section className="py-6 md:py-8">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-base md:text-lg font-bold mb-3">手取り・貯金を調べる</h2>
          <ul className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {TOOLS.map(({ href, label, sub, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex h-full items-center gap-2.5 rounded border bg-card px-3 py-2.5 transition-colors hover:border-primary"
                >
                  <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-[13px] md:text-sm font-bold text-foreground leading-snug">{label}</span>
                    <span className="block text-[11px] md:text-xs text-muted-foreground">{sub}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-2 text-sm">
            <span className="text-muted-foreground mr-1">よく見られている額面：</span>
            {POPULAR_AMOUNTS.map((a) => (
              <Link
                key={a}
                href={`/take-home/${a}`}
                className="rounded border px-2.5 py-1 text-[13px] text-primary hover:border-primary"
              >
                {manLabel(a)}の手取り
              </Link>
            ))}
          </p>
        </div>
      </div>
    </section>
  )
}
