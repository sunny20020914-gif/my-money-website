const React=require(process.env.PROJ+"/node_modules/react");
module.exports=function Image({src,alt,width,height,className,fill,priority,unoptimized,...rest}){return React.createElement("img",{src:typeof src==="string"?src:"",alt,width,height,className})};
module.exports.default=module.exports;
