# 本番のコードから作るプレビュー

手作りの見本ではなく、実際のコンポーネントとCSSを読み込んで静的HTMLにする。
（Next.js の開発サーバーを使わないので、どの環境でも同じ結果になる）

    PROJ=<プロジェクトの絶対パス> node scripts/preview/render.js   # 部品をHTMLに描画
    PROJ=<プロジェクトの絶対パス> node scripts/preview/css.js      # globals.css と tailwind.config からCSSを生成
    OUT=<出力先.html> node scripts/preview/build.js                # スマホ393px・PC1280px の枠に入れて1ファイルにする

- data.js … 公開中のランキングから写したデータ（想定年収は見本）
- stubs/  … next/link・next/image など、Next.js の実行環境が要る部品の代用品
- out/    … 途中生成物（削除してよい）
