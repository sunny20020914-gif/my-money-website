// 本番のコンポーネントをそのまま読み込んで静的HTMLにするための require フック
const Module=require("module"),path=require("path"),fs=require("fs"),ts=require(process.env.PROJ+"/node_modules/typescript");
const PROJ=process.env.PROJ;
const STUBS={
 "next/link":path.join(__dirname,"stubs/link.js"),
 "next/image":path.join(__dirname,"stubs/image.js"),
 "next/navigation":path.join(__dirname,"stubs/navigation.js"),
 "next/dynamic":path.join(__dirname,"stubs/dynamic.js"),
};
const origResolve=Module._resolveFilename;
Module._resolveFilename=function(req,parent,...rest){
  if(STUBS[req]) return STUBS[req];
  if(req.startsWith("@/")){
    const base=path.join(PROJ,req.slice(2));
    for(const ext of ["",".tsx",".ts",".js","/index.tsx","/index.ts"]){ if(fs.existsSync(base+ext)&&fs.statSync(base+ext).isFile()) return base+ext }
  }
  // プロジェクトの node_modules を優先
  try{ return origResolve.call(this,req,parent,...rest) }catch(e){
    return origResolve.call(this,req,{...parent,paths:[path.join(PROJ,"node_modules")]},...rest)
  }
};
for(const ext of [".ts",".tsx"]){
  require.extensions[ext]=function(m,filename){
    const src=fs.readFileSync(filename,"utf8");
    const out=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},fileName:filename}).outputText;
    m._compile(out,filename);
  };
}
