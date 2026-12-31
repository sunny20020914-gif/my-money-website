const React=require(process.env.PROJ+"/node_modules/react");
module.exports=function Link({href,children,prefetch,scroll,replace,...rest}){return React.createElement("a",{href:typeof href==="string"?href:"#",...rest},children)};
module.exports.default=module.exports;
