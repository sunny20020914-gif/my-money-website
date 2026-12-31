リデザイン（2026/12/31）前の状態のバックアップ。

■ 元に戻すとき
1. このフォルダ内の *.bak を、同じ場所の元ファイルに上書きして拡張子 .bak を外す
   （例: .redesign-backup/app/globals.css.bak → app/globals.css）
2. 今回新しく作った次のファイルを削除する
   - components/company-search.tsx
   - components/company-directory.tsx
   - components/comparison-bars.tsx
   - lib/company-search.ts
   - app/api/search/route.ts
3. このフォルダごと削除してよい

■ 問題がなければ
このフォルダは丸ごと削除してかまわない（サイトの動作には使っていない）。

■ 補足
components/article-preview.tsx・industry-overview.tsx・ranking-stats.tsx は、
文字色 text-accent を text-primary に置き換えただけ（accent を薄い灰色にしたため）。
戻さなくても表示は崩れない。

■ 追加でバックアップしたファイル（iPhone向けの数字の調整）
app/industries/[industry]/page.tsx / app/savings/[amount]/page.tsx /
app/take-home/[amount]/page.tsx / app/take-home/annual/[amount]/page.tsx
■ config.ts をバックアップ済み
