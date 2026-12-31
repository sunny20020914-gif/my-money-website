/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    // ロゴURLはスプシ（K列）由来で任意ドメインになり得るため、httpsを全て許可する。
    // next/imageの最適化（WebP変換・リサイズ）が有効になり、LCP・Core Web Vitalsが改善する。
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  // 旧「業界別分析」ページは /industries に統合。旧URLを 308 で恒久リダイレクトする。
  async redirects() {
    return [
      // 【注目企業ページを非公開】掲載内容の出典が不明で、サイトの信頼性を損なうため。
      // 「一旦」の非公開なので恒久転送(308)ではなく一時転送(307)にしている。
      // 再公開するときはこの1件を消し、ヘッダー・フッター・sitemap のリンクを戻す。
      { source: "/featured", destination: "/", permanent: false },
      {
        source: "/industry-analysis",
        destination: "/industries",
        permanent: true,
      },
      // 旧: /articles/[id]?page=N → /articles/[id]/N へ。
      //
      // 記事のページ分割をクエリからパスに移したため、
      // 以前のURLが検索結果や外部リンクに残っていても着地できるようにする。
      //
      // ?page=1 は転送しない。Next.js は転送先で使わなかったクエリを
      // そのまま引き継ぐため、/articles/x?page=1 → /articles/x?page=1 と
      // 自分自身に戻り続けるループになる。
      // searchParams を読まなくなったので ?page=1 は単に無視され、
      // 1ページ目が描画される。canonical も正しく出るため実害は無い。
      {
        source: "/articles/:id",
        has: [{ type: "query", key: "page", value: "(?<page>\\d+)" }],
        destination: "/articles/:id/:page",
        permanent: true,
      },
      // 旧: /ranking?type=annual → 独立ページ /ranking/annual へ集約。
      // クエリ付きURLが検索結果や外部リンクに残っていても正しく着地させる。
      {
        source: "/ranking",
        has: [{ type: "query", key: "type", value: "annual" }],
        destination: "/ranking/annual",
        permanent: true,
      },
    ]
  },
}

export default nextConfig