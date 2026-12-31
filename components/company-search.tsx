"use client"

import { useEffect, useId, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"
import { CompanyLogo } from "@/components/company-logo"
import { searchCompanies, type SearchEntry } from "@/lib/company-search"

/**
 * 社名検索の入力欄と候補。ヘッダー・トップ・企業一覧で共用する。
 *
 * ・1文字目から「ロゴ・社名・業界・初任給」を最大8件出す
 * ・候補を選ぶと企業ページへ直行（キーボードの↑↓とEnterでも選べる）
 * ・0件のときは「掲載していません」と出し、業界別ページへのリンクを添える
 *
 * 検索用データ（/api/search）は、入力欄に初めて触れたときに1回だけ取りに行き、
 * 同じページ内の他の検索窓とも使い回す（モジュール内に保持）。
 */

let cache: SearchEntry[] | null = null
let inflight: Promise<SearchEntry[]> | null = null
function loadEntries(): Promise<SearchEntry[]> {
  if (cache) return Promise.resolve(cache)
  if (!inflight) {
    inflight = fetch("/api/search")
      .then((r) => (r.ok ? r.json() : []))
      .then((d: SearchEntry[]) => {
        cache = Array.isArray(d) ? d : []
        return cache
      })
      .catch(() => {
        inflight = null
        return []
      })
  }
  return inflight
}

export function CompanySearch({
  placeholder = "企業名で検索",
  size = "md",
  autoFocus = false,
  className = "",
  onNavigate,
}: {
  placeholder?: string
  /** md: ヘッダー用 / lg: トップの大きな検索窓 */
  size?: "md" | "lg"
  autoFocus?: boolean
  className?: string
  /** 候補を選んだあとに呼ぶ（スマホで検索窓を閉じるため） */
  onNavigate?: () => void
}) {
  const router = useRouter()
  const listId = useId()
  const [entries, setEntries] = useState<SearchEntry[] | null>(cache)
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  const ensureLoaded = () => {
    if (!entries) loadEntries().then(setEntries)
  }

  const results = entries ? searchCompanies(entries, query, 8) : []
  const hasQuery = query.trim().length > 0

  const go = (e: SearchEntry) => {
    setOpen(false)
    setQuery("")
    onNavigate?.()
    router.push(`/companies/${e.id}`)
  }

  const big = size === "lg"

  return (
    <div className={`relative ${className}`}>
      <Search
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground ${big ? "left-4 h-5 w-5" : "left-3 h-4 w-4"}`}
        aria-hidden="true"
      />
      {/* 文字は16pxを下回らせない（iPhoneで入力時に画面が拡大されるのを防ぐ） */}
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={open && hasQuery}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label="企業名で検索"
        placeholder={placeholder}
        value={query}
        onFocus={() => {
          ensureLoaded()
          setOpen(true)
        }}
        onChange={(ev) => {
          ensureLoaded()
          setQuery(ev.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onKeyDown={(ev) => {
          if (!hasQuery) return
          if (ev.key === "ArrowDown") {
            ev.preventDefault()
            setActive((a) => Math.min(a + 1, results.length - 1))
          } else if (ev.key === "ArrowUp") {
            ev.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (ev.key === "Enter") {
            const target = results[active >= 0 ? active : 0]
            if (target) {
              ev.preventDefault()
              go(target)
            }
          } else if (ev.key === "Escape") {
            setOpen(false)
          }
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className={`w-full rounded border bg-background text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary ${
          big ? "h-14 pl-12 pr-4 placeholder:text-[15px]" : "h-10 pl-9 pr-3 placeholder:text-sm"
        }`}
      />

      {open && hasQuery && (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded border bg-popover text-left shadow-lg"
        >
          {entries === null ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">読み込み中…</p>
          ) : results.length > 0 ? (
            results.map((e, i) => (
              <button
                key={e.id}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => go(e)}
                className={`flex w-full items-center gap-3 border-b px-3 py-2 text-left last:border-b-0 hover:bg-accent ${
                  i === active ? "bg-accent" : ""
                }`}
              >
                <CompanyLogo
                  logo={e.logo}
                  domain={e.domain}
                  company={e.name}
                  size={32}
                  className="h-8 w-8 shrink-0 rounded object-contain"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-foreground">{e.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{e.industry}</span>
                </span>
                {e.monthly !== null && (
                  <span className="shrink-0 text-sm font-bold text-primary tabular">
                    ¥{e.monthly.toLocaleString()}
                  </span>
                )}
              </button>
            ))
          ) : (
            <div className="px-3 py-3 text-sm leading-relaxed text-muted-foreground">
              「{query.trim()}」は掲載していません。
              <br />
              <Link
                href="/industries"
                className="font-semibold text-primary hover:underline"
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => {
                  setOpen(false)
                  onNavigate?.()
                }}
              >
                業界別に探す →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
