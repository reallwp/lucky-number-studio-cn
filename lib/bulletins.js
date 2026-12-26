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

function yi(html){
 const out={};
 for(const block of html.split('class="dc-iss"').slice(1)){
   const link=block.match(/^\s*href="https:\/\/www\.9011\.com\.cn\/lottery\/(ssq|kl8|qlc|fc3d|dlt|pl3|pl5|qxc)\/(\d{5}|\d{7})"/);
   const date=block.match(/<i>开奖时间<\/i>\s*(20\d\d-\d\d-\d\d)/)?.[1];
   const numbers=block.match(/class="dc-balls[^"]*">([\s\S]*?)<\/div>/)?.[1];
   if(link&&date&&numbers)out[link[1]]=row(link[1],link[2],date,Array.from(numbers.matchAll(/<span class="ball [^"]*">(\d+)<\/span>/g),m=>m[1]));
 }
 return out;
}

const feeds=[
 ['https://kaijiang.500star.com/static/info/kaijiang/xml/index.xml',five],
 ['https://www.17500.cn/kj/index.html',le],
 ['https://www.ydniu.com/',niu],
 ['https://www.9011.com.cn/',yi]
];

async function bulletins(read,check=false){
 const reports=await Promise.all(feeds.map(async([url,parse])=>{
   try{
     const rows=parse(await read(url,check?12000:7000));
     if(check)console.log('Bulletin',new URL(url).hostname,Object.keys(rows).length);
     return rows;
   }catch(e){
     if(check)console.warn('Bulletin',new URL(url).hostname,e.message);
     return {};
   }
 }));
 const out={};
 for(const key of Object.keys(Object.assign({},...reports))){
   const rows=reports.map(r=>r[key]).filter(Boolean);
   const matches=rows.filter(r=>r[1]&&rows.some(b=>
     b!==r&&b[0]===r[0]&&(!b[1]||b[1]===r[1])&&String(b.slice(2))===String(r.slice(2))));
   const latest=matches.sort((a,b)=>+b[0]-+a[0])[0];
   if(!latest)continue;
   if(rows.some(r=>r[0]===latest[0]&&r[1]&&r[1]!==latest[1]))continue;
   if(matches.every(r=>r[0]!==latest[0]||String(r)===String(latest)))out[key]=latest;
 }
 return out;
}
module.exports={bulletins,feeds};
