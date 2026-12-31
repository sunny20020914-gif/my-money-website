const fs=require("fs");
const markup=JSON.parse(fs.readFileSync(require("path").join(__dirname,"out/markup.json"),"utf8"));
const css=fs.readFileSync(require("path").join(__dirname,"out/site.css"),"utf8");
const payload=JSON.stringify({css,monthly:markup.monthly,annual:markup.annual}).replace(/</g,"\\u003c");
const html=`<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>ランキングページ プレビュー（本番のコードから生成）</title>
<style>
body{margin:0;padding:14px;background:#e6e8eb;font-family:"Yu Gothic Medium","Yu Gothic","Hiragino Sans",sans-serif;color:#1A1D21}
.memo{background:#fff;border:1px solid #cfd5da;border-radius:6px;padding:10px 14px;font-size:12.5px;line-height:1.7;margin-bottom:12px}
.ctl{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}
.ctl .grp{display:flex;background:#fff;border:1px solid #cfd5da;border-radius:6px;overflow:hidden}
.ctl button{border:0;background:#fff;padding:7px 14px;font-size:13px;cursor:pointer}
.ctl button.on{background:#1A1D21;color:#fff}
.frames{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}
.f{background:#fff;border:1px solid #cfd5da;border-radius:10px;overflow:hidden}
.f h3{margin:0;padding:6px 10px;font-size:12px;background:#f1f3f5;border-bottom:1px solid #cfd5da}
.scaleBox{overflow:hidden}
iframe{border:0;display:block;background:#fff}
</style></head><body>
<div class="memo"><b>このプレビューは本番のコードそのものから作っています。</b>ランキングページの部品（app/ranking/ranking-page-client.tsx）とCSS（globals.css・tailwind.config）を手元のファイルから読み込み、そのまま描画しました。手作りの見本ではないので、レイアウト・余白・文字サイズはデプロイ後と同じです。<br>
違いは3点だけです：①データは公開中のランキングから写した12社（想定年収は見本の値）②ロゴは頭文字の四角で代用 ③フォントはこのPCのもの（iPhoneではヒラギノになる）。</div>
<div class="ctl"><div class="grp" id="type"><button class="on" data-t="monthly">初任給ランキング</button><button data-t="annual">想定年収ランキング</button></div></div>
<div class="frames">
  <div class="f"><h3>スマホ（幅393px・iPhone 16相当）</h3><iframe id="m" style="width:393px;height:1900px"></iframe></div>
  <div class="f"><h3>PC（幅1280px を 60% に縮小して表示）</h3><div class="scaleBox" style="width:768px;height:1140px"><iframe id="p" style="width:1280px;height:1900px;transform:scale(.6);transform-origin:0 0"></iframe></div></div>
</div>
<script id="data" type="application/json">${payload}</script>
<script>
const D=JSON.parse(document.getElementById("data").textContent);
const doc=t=>'<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+D.css+'</style></head><body class="font-sans antialiased bg-background text-foreground">'+D[t]+'</body></html>';
function show(t){document.getElementById("m").srcdoc=doc(t);document.getElementById("p").srcdoc=doc(t)}
show("monthly");
document.getElementById("type").onclick=e=>{const b=e.target.closest("button");if(!b)return;[...e.currentTarget.children].forEach(x=>x.classList.toggle("on",x===b));show(b.dataset.t)};
</script></body></html>`;
fs.writeFileSync(process.env.OUT,html); console.log("bytes",html.length);
