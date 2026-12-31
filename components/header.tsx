"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { MenuIcon, XIcon, ChevronDownIcon, Bookmark } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import { cn } from "@/lib/utils"

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const pathname = usePathname()

  const isActive = (path: string) => {
    if (path === "/" && pathname === "/") return true
    if (path !== "/" && pathname.startsWith(path)) return true
    return false
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center">
            {/* 【￥アイコンを外した】文字だけにし、「Money」をサイトの青にしてロゴらしさを残す。
                ブラウザのタブに出るファビコン（￥）はそのまま残している。 */}
            <Link href="/" className="flex items-center">
              <span className="font-bold text-xl text-foreground tracking-normal">
                My <span className="text-primary">Money</span> Web
              </span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          {/*【/companies を追加した理由】
              238社への唯一の一覧ハブだが、リンクがフッターにしか無かった。
              Search Consoleで企業詳細ページ116本が「一度もクロールされていない」
              状態だったのは、ここへの導線が弱いことが効いている可能性が高い。
              全ページのヘッダーに置けば、Googlebotがどのページから来ても
              1クリックで全社一覧に届く。
              項目が6→7に増えるため、間隔を space-x-8 から space-x-6 に詰める。 */}
          <nav className="hidden md:flex items-center space-x-6">
            <Link
              href="/"
              className={cn(
                "text-sm font-medium transition-colors hover:text-foreground",
                isActive("/") ? "text-foreground" : "text-muted-foreground",
              )}
            >
              ホーム
            </Link>
            <Link
              href="/ranking"
              className={cn(
                "text-sm font-medium transition-colors hover:text-foreground",
                isActive("/ranking") ? "text-foreground" : "text-muted-foreground",
              )}
            >
              ランキング
            </Link>
            <Link
              href="/companies"
              className={cn(
                "text-sm font-medium transition-colors hover:text-foreground",
                isActive("/companies") ? "text-foreground" : "text-muted-foreground",
              )}
            >
              企業一覧
            </Link>
            <Link
              href="/industries"
              className={cn(
                "text-sm font-medium transition-colors hover:text-foreground",
                isActive("/industries") ? "text-foreground" : "text-muted-foreground",
              )}
            >
              業界別分析
            </Link>
            <Link
              href="/featured"
              className={cn(
                "text-sm font-medium transition-colors hover:text-foreground",
                isActive("/featured") ? "text-foreground" : "text-muted-foreground",
              )}
            >
              注目企業
            </Link>
            <Link
              href="/articles"
              className={cn(
                "text-sm font-medium transition-colors hover:text-foreground",
                isActive("/articles") ? "text-foreground" : "text-muted-foreground",
              )}
            >
              就活記事
            </Link>
            <Link
              href="/saved"
              className={cn(
                "text-sm font-medium transition-colors hover:text-foreground flex items-center gap-1",
                isActive("/saved") ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Bookmark className="h-4 w-4" />
              お気に入り
            </Link>
            <div className="relative">
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                その他
                <ChevronDownIcon className="ml-1 h-3 w-3" />
              </button>
              {isDropdownOpen && (
                <div className="absolute top-full left-0 mt-2 w-48 rounded-md border border-border bg-popover p-1 shadow-md">
                  <Link
                    href="/about"
                    className="block px-3 py-2 text-sm text-popover-foreground hover:bg-accent hover:text-accent-foreground rounded-sm"
                    onClick={() => setIsDropdownOpen(false)}
                  >
                    サイトについて
                  </Link>
                  <Link
                    href="/privacy"
                    className="block px-3 py-2 text-sm text-popover-foreground hover:bg-accent hover:text-accent-foreground rounded-sm"
                    onClick={() => setIsDropdownOpen(false)}
                  >
                    プライバシーポリシー
                  </Link>
                  <Link
                    href="/terms"
                    className="block px-3 py-2 text-sm text-popover-foreground hover:bg-accent hover:text-accent-foreground rounded-sm"
                    onClick={() => setIsDropdownOpen(false)}
                  >
                    利用規約
                  </Link>
                </div>
              )}
            </div>
          </nav>

          {/* Mobile Menu Button */}
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {/* 【押しやすさ】size="sm" のままだと36×32pxで、指で押すには小さかった。
                押せる範囲を44×44px（スマホで推奨される最小サイズ）に広げる。アイコンの大きさは同じ。 */}
            <Button variant="ghost" size="icon" className="md:hidden h-11 w-11 -mr-2" aria-label={isMenuOpen ? "メニューを閉じる" : "メニューを開く"} onClick={() => setIsMenuOpen(!isMenuOpen)}>
              {isMenuOpen ? <XIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="md:hidden py-4 border-t border-border/20">
            <nav className="flex flex-col space-y-4">
              <Link
                href="/"
                className={cn(
                  "text-sm font-medium transition-colors hover:text-foreground",
                  isActive("/") ? "text-foreground" : "text-muted-foreground",
                )}
                onClick={() => setIsMenuOpen(false)}
              >
                ホーム
              </Link>
              <Link
                href="/ranking"
                className={cn(
                  "text-sm font-medium transition-colors hover:text-foreground",
                  isActive("/ranking") ? "text-foreground" : "text-muted-foreground",
                )}
                onClick={() => setIsMenuOpen(false)}
              >
                ランキング
              </Link>
              <Link
                href="/companies"
                className={cn(
                  "block py-2 text-sm font-medium transition-colors hover:text-foreground",
                  isActive("/companies") ? "text-foreground" : "text-muted-foreground",
                )}
                onClick={() => setIsMenuOpen(false)}
              >
                企業一覧
              </Link>
              <Link
                href="/industries"
                className={cn(
                  "text-sm font-medium transition-colors hover:text-foreground",
                  isActive("/industries") ? "text-foreground" : "text-muted-foreground",
                )}
                onClick={() => setIsMenuOpen(false)}
              >
                業界別分析
              </Link>
              <Link
                  href="/featured"
                  className={cn(
                    "text-sm font-medium transition-colors hover:text-foreground",
                    isActive("/featured") ? "text-foreground" : "text-muted-foreground",
                  )}
                  onClick={() => setIsMenuOpen(false)}
                >
                  注目企業
                </Link>
                <Link
                href="/articles"
                className={cn(
                  "text-sm font-medium transition-colors hover:text-foreground",
                  isActive("/articles") ? "text-foreground" : "text-muted-foreground",
                )}
                onClick={() => setIsMenuOpen(false)}
              >
                就活記事
              </Link>
              <Link
                href="/saved"
                className={cn(
                  "text-sm font-medium transition-colors hover:text-foreground flex items-center gap-2",
                  isActive("/saved") ? "text-primary" : "text-muted-foreground",
                )}
                onClick={() => setIsMenuOpen(false)}
              >
                <Bookmark className="h-4 w-4" />
                お気に入り
              </Link>
              <div className="border-t border-border/20 pt-4 flex items-center justify-center gap-4">
                <Link
                  href="/about"
                  className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                  onClick={() => setIsMenuOpen(false)}
                >
                  サイトについて
                </Link>
                <Link
                  href="/privacy"
                  className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                  onClick={() => setIsMenuOpen(false)}
                >
                  プライバシーポリシー
                </Link>
                <Link
                  href="/terms"
                  className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                  onClick={() => setIsMenuOpen(false)}
                >
                  利用規約
                </Link>
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}
