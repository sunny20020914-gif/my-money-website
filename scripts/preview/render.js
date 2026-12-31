require("./hook");
const PROJ=process.env.PROJ, React=require(PROJ+"/node_modules/react"), {renderToStaticMarkup}=require(PROJ+"/node_modules/react-dom/server");
const {RankingPageClient}=require(PROJ+"/app/ranking/ranking-page-client.tsx");
const {buildRankingSummary}=require(PROJ+"/lib/ranking-summary.ts");
const data=require("./data");
function ranked(type){
  const key=type==="annual"?"annualSalary":"baseMonthly";
  const s=[...data].sort((a,b)=>b[key]-a[key]); let pv=null,pr=0;
  return s.map((c,i)=>{const r=c[key]===pv?pr:i+1;pv=c[key];pr=r;return {...c,rank:r}});
}
const out={};
for(const type of ["monthly","annual"]){
  process.env.PV_PATH=type==="annual"?"/ranking/annual":"/ranking";
  const initialData=ranked(type);
  const industryList=[...new Set(initialData.flatMap(c=>c.industry.split("/")))].sort();
  // 集計エリアは12社だけで計算すると本番と違う数字になるため、公開中の値（2026/12/31時点）で上書きする
  const summary={...buildRankingSummary(ranked("monthly")),avgMonthly:378237,medianMonthly:367143,over40:66,withMonthly:176};
  out[type]=renderToStaticMarkup(React.createElement(RankingPageClient,{initialData,initialError:null,industryList,summary,updatedLabel:"2026/12/31",rankingType:type}));
}
require("fs").writeFileSync(require("path").join(__dirname,"out/markup.json"),JSON.stringify(out));
console.log("monthly",out.monthly.length,"annual",out.annual.length);
