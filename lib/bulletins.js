// Parse only published result blocks, never articles, predictions or trial numbers.
function row(key,issue,date,balls){
 if(key==='qlc'&&balls.length===8)balls.pop();
 const id=['dlt','pl3','pl5','qxc'].includes(key)?issue.slice(-5):issue.length===5?'20'+issue:issue;
 return [id,date,...balls.map(Number)];
}

function five(xml){
 const games={dlt:'dlt',pls:'pl3',plw:'pl5',qxc:'qxc',ssq:'ssq',sd:'fc3d',qlc:'qlc',kl8:'kl8'};
 const out={};
 for(const [,body] of xml.matchAll(/<lottery>([\s\S]*?)<\/lottery>/g)){
   const key=games[body.match(/<lotshortname>(\w+)<\/lotshortname>/)?.[1]];
   const issue=body.match(/<periodicalnum>(\d{5}|\d{7})<\/periodicalnum>/)?.[1];
   const date=body.match(/<resulttime>(20\d\d-\d\d-\d\d)<\/resulttime>/)?.[1];
   const result=body.match(/<result>(\d+(?:[,|]\d+)*)<\/result>/)?.[1];
   if(key&&issue&&date&&result)out[key]=row(key,issue,date,result.split(/[,|]/));
 }
 return out;
}

function le(html){
 const games={'3d':'fc3d',ssq:'ssq',kl8:'kl8','7lc':'qlc','7xc':'qxc',pl3:'pl3',pl5:'pl5',dlt:'dlt'};
 const out={};
 for(const [,body] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)){
   const key=games[body.match(/href="\/kj\/list-(\w+)\.html"/)?.[1]];
   const issue=body.match(/title="(20\d{5})"/)?.[1];
   const date=body.match(/title="(\d\d-\d\d)"/)?.[1];
   const balls=Array.from(body.matchAll(/<b class="[rb]b">(\d+)<\/b>/g),m=>m[1]);
   if(key&&issue&&date&&balls.length)out[key]=row(key,issue,issue.slice(0,4)+'-'+date,balls);
 }
 return out;
}

function niu(html){
 const out={};
 for(const [,id,code,body] of html.matchAll(/class="issue-name">(20\d{5})[^<]*<\/span>[^]{0,260}?<div class="number (ssq|kl8|sd|dlt|pl3|pl5|qlc|qxc)-number">([\s\S]*?)<\/div>/g)){
   const key=code==='sd'?'fc3d':code;
   out[key]=row(key,id,null,Array.from(body.matchAll(/<span[^>]*>(\d+)<\/span>/g),m=>m[1]));
 }
 return out;
}

const feeds=[
 ['https://kaijiang.500star.com/static/info/kaijiang/xml/index.xml',five],
 ['https://www.17500.cn/kj/index.html',le],
 ['https://www.ydniu.com/',niu]
];

async function bulletins(read){
 const reports=await Promise.all(feeds.map(async([url,parse])=>{
   try{return parse(await read(url,7000))}catch{return {}}
 }));
 const out={};
 for(const key of Object.keys({...reports[0],...reports[1]})){
   const dated=[reports[0][key],reports[1][key]].filter(Boolean);
   const match=dated.find(r=>reports.some(report=>{
     const b=report[key];
     return b&&b!==r&&b[0]===r[0]&&(!b[1]||b[1]===r[1])&&String(b.slice(2))===String(r.slice(2));
   }));
   if(match&&!dated.some(r=>r[0]===match[0]&&r[1]!==match[1]))out[key]=match;
 }
 return out;
}
module.exports={bulletins,feeds};
