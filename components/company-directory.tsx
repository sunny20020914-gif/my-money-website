"use client"

import { useState } from "react"
import Link from "next/link"
import { CompanyLogo } from "@/components/company-logo"

/**
 * 企業一覧の本体（五十音・業界・初任給順の切り替え）。
 *
 * 最初は五十音で表示する。サーバーで描画した時点で全社のリンクがHTMLに入るので、
 * 切り替えを使わなくてもクローラーは全企業ページにたどり着ける。
 *
 * 【同じ会社は1社にまとめる】Accenture のように同じ社名でコース別の行がある企業は、
 * 1行にまとめて中でコース別の初任給を並べる。各コースのページへのリンクはすべて残す。
 */
export interface DirectoryCourse {
  id: string
  label: string
  monthly: number | null
}
export interface DirectoryEntry {
  name: string
  /** 五十音の行（"あ"〜"わ"）。読みが分からない社名は null */
  kanaRow: string | null
  /** 並べ替え用の読み（ひらがな）。無ければ社名 */
  sortKey: string
  industry: string
  logo?: string
  domain?: string
  maxMonthly: number | null
  courses: DirectoryCourse[]
}

const KANA_ROWS = ["あ", "か", "さ", "た", "な", "は", "ま", "や", "ら", "わ"]
type Mode = "kana" | "industry" | "pay"

function Row({ e }: { e: DirectoryEntry }) {
  const single = e.courses.length === 1
  const main = e.courses[0]
  return (
    <li className="border-b last:border-b-0">
      <Link
        href={`/companies/${main.id}`}
        className="flex items-center gap-3 py-2.5 px-1 hover:bg-accent transition-colors"
      >
        <CompanyLogo
          logo={e.logo}
          domain={e.domain}
          company={e.name}
          size={32}
          className="w-8 h-8 rounded object-contain shrink-0"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-foreground truncate">{e.name}</span>
          <span className="block text-xs text-muted-foreground truncate">{e.industry}</span>
        </span>
        {e.maxMonthly !== null && (
          <span className="shrink-0 text-sm font-bold text-primary tabular">
            ¥{e.maxMonthly.toLocaleString()}
            {!single && "〜"}
          </span>
        )}
      </Link>
      {!single && (
        <ul className="pb-2 pl-12 pr-1">
          {e.courses.map((c) => (
            <li key={c.id}>
              <Link
                href={`/companies/${c.id}`}
                className="flex items-baseline justify-between gap-3 py-1 text-[13px] text-muted-foreground hover:text-primary"
              >
                <span className="truncate">{c.label}</span>
                {c.monthly !== null && (
                  <span className="shrink-0 font-semibold text-primary tabular">¥{c.monthly.toLocaleString()}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

function Group({ title, entries, id }: { title: string; entries: DirectoryEntry[]; id?: string }) {
  if (entries.length === 0) return null
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-base font-bold text-foreground border-b-2 border-primary pb-1 mb-1 mt-6">
        {title}
        <span className="ml-2 text-xs font-normal text-muted-foreground">{entries.length}社</span>
      </h2>
      <ul>
        {entries.map((e) => (
          <Row key={e.name} e={e} />
        ))}
      </ul>
    </section>
  )
}

export function CompanyDirectory({ entries }: { entries: DirectoryEntry[] }) {
  const [mode, setMode] = useState<Mode>("kana")

  const byKana = [...entries].sort((a, b) => a.sortKey.localeCompare(b.sortKey, "ja"))
  const unknownKana = byKana.filter((e) => e.kanaRow === null)

  const industries = Array.from(new Set(entries.map((e) => e.industry || "その他"))).sort((a, b) =>
    a.localeCompare(b, "ja"),
  )
  const byPay = [...entries].sort((a, b) => (b.maxMonthly ?? -1) - (a.maxMonthly ?? -1))

  const tabs: { key: Mode; label: string }[] = [
    { key: "kana", label: "五十音" },
    { key: "industry", label: "業界" },
    { key: "pay", label: "初任給順" },
  ]

  return (
    <div>
      <div className="inline-flex rounded border overflow-hidden" role="tablist" aria-label="並び順">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={mode === t.key}
            onClick={() => setMode(t.key)}
            className={`px-4 py-1.5 text-sm font-semibold transition-colors ${
              mode === t.key ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {mode === "kana" && (
        <>
          <nav aria-label="五十音" className="mt-3 flex flex-wrap gap-1.5">
            {KANA_ROWS.map((r) => {
              const has = byKana.some((e) => e.kanaRow === r)
              return has ? (
                <a key={r} href={`#kana-${r}`} className="rounded border px-2.5 py-1 text-sm text-foreground hover:border-primary hover:text-primary">
                  {r}行
                </a>
              ) : (
                <span key={r} className="rounded border px-2.5 py-1 text-sm text-muted-foreground/40">
                  {r}行
                </span>
              )
            })}
            {unknownKana.length > 0 && (
              <a href="#kana-other" className="rounded border px-2.5 py-1 text-sm text-foreground hover:border-primary hover:text-primary">
                その他
              </a>
            )}
          </nav>
          {KANA_ROWS.map((r) => (
            <Group key={r} id={`kana-${r}`} title={`${r}行`} entries={byKana.filter((e) => e.kanaRow === r)} />
          ))}
          {/* 漢字で始まる社名などは、読みがスプシZ列に入るまで五十音に振り分けられない */}
          <Group id="kana-other" title="その他（読み未登録）" entries={unknownKana} />
        </>
      )}

      {mode === "industry" &&
        industries.map((ind) => (
          <Group key={ind} title={ind} entries={byPay.filter((e) => (e.industry || "その他") === ind)} />
        ))}

      {mode === "pay" && <Group title="初任給の高い順" entries={byPay} />}
    </div>
  )
}
