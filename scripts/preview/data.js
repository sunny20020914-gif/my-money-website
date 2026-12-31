// 公開中のランキングページ（2026/12/30時点）から写した実データ。
// 想定年収（annualSalary）だけはランキングページに出ていないため見本の値。
const svg=(ch,bg)=>"data:image/svg+xml;utf8,"+encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect width='64' height='64' rx='8' fill='${bg}'/><text x='32' y='42' font-size='30' text-anchor='middle' fill='white' font-family='sans-serif' font-weight='700'>${ch}</text></svg>`);
const R=[
 ["Kasumigaseki","霞ヶ関キャピタル","不動産・デベロッパー/アセットマネジメント/上場",1000000,14400000,727,2011,"",1683,96500,19.6,"#222"],
 ["globing","グロービング","戦略コンサル/総合コンサル/上場",600000,8000000,273,2017,"戦略コンサルタント。賞与含むか不明",1521,8300,33.9,"#0e5a8a"],
 ["jinushi","地主株式会社","不動産・デベロッパー/アセットマネジメント/上場",600000,9600000,69,2000,"家賃補助10万円を含む。固定残業30hを含む。",1750,76300,11.3,"#c0392b"],
 ["GMO","GMOインターネットグループ","ITインフラ・通信/Web・プラットフォーム/上場",591675,7100100,723,1995,"",null,285300,20.7,"#2b4fa0"],
 ["aws","AWS","外資/SaaS・クラウド/ITインフラ・通信",583333,7000000,null,null,"Solution Architect職。別途自社株付与。",null,null,null,"#e68a00"],
 ["sigmaxyz","シグマクシス","総合コンサル/IT・DXコンサル/上場",541667,6500000,730,2008,"賞与含むか不明",1033,23800,25.4,"#5b2c83"],
 ["PwCConsul","PwCコンサルティング合同会社","外資/総合コンサル",532570,7400000,5130,1983,"賞与含むか不明",null,null,null,"#d35400"],
 ["KPMGFAS","KPMG FAS","外資/M&A・事業再生/専門コンサル",520929,6250000,920,2001,"",null,null,null,"#1f3a93"],
 ["DI","ドリームインキュベータ","戦略コンサル/専門コンサル/上場",500000,6000000,4310,2000,"賞与含む",1221,8700,20.6,"#16a085"],
 ["purored","プロレドパートナーズ","専門コンサル/上場",500000,6500000,280,null,"",907,12300,40.2,"#7f8c8d"],
 ["DeloitConsul","デロイト トーマツ コンサルティング","外資/総合コンサル",483500,5803200,5111,1993,"",null,null,null,"#2e7d32"],
 ["Accenture","Accenture","外資/総合コンサル/戦略コンサル/IT・DXコンサル",459084,5509008,786000,1995,"戦略コンサルタント。賞与含む",null,null,null,"#7d3c98"],
];
module.exports=R.map(([id,company,industry,m,a,emp,founded,description,avg,rev,mg,bg])=>({
  id,company,industry,baseMonthly:m,annualSalary:a,employees:emp??"?",founded:founded??0,description,
  logo:svg(company.replace(/^株式会社/,"")[0],bg),
  averageAnnualSalary:avg,revenue:rev,operatingMargin:mg,
}));
