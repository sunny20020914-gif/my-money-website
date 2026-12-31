const PROJ=process.env.PROJ, fs=require("fs");
const postcss=require(PROJ+"/node_modules/postcss"), tw=require(PROJ+"/node_modules/tailwindcss"), ap=require(PROJ+"/node_modules/autoprefixer");
(async()=>{
  const cfg=(await import(PROJ+"/tailwind.config.mjs")).default;
  const markup=JSON.parse(fs.readFileSync(require("path").join(__dirname,"out/markup.json"),"utf8"));
  const conf={...cfg,content:[{raw:markup.monthly+markup.annual,extension:"html"}]};
  const src=fs.readFileSync(PROJ+"/app/globals.css","utf8");
  const r=await postcss([tw(conf),ap]).process(src,{from:PROJ+"/app/globals.css"});
  fs.writeFileSync(require("path").join(__dirname,"out/site.css"),r.css); console.log("css bytes",r.css.length);
})().catch(e=>{console.error(e);process.exit(1)});
