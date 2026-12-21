// Shared by the live endpoint and the evening GitHub job. All URLs are fixed.
const archive='https://raw.githubusercontent.com/reallwp/lucky-number-studio-cn/draws/draws.json';
const sports={dlt:['85','超级大乐透','lo'],pl3:['35','排列3','p3'],pl5:['350133','排列5','p5'],qxc:['04','7星彩','s7']};
const welfare={ssq:'双色球',fc3d:'3D',qlc:'七乐彩',kl8:'快乐8'};

async function read(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(2600)});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r.text();
}

async function national(key){
 const sport=sports[key],game=sport?sport[0]:key==='fc3d'?'3d':key;
 const url=sport
  ?'https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo='+game+'&provinceId=0&pageSize=10&isVerify=1&pageNo=1'
  :'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name='+game+'&issueCount=10&pageNo=1&pageSize=10&systemType=PC';
 const data=JSON.parse(await read(url));
 const rows=sport?data.value.list:data.result;
 if(!rows.length)throw Error('Empty draw list');
 return rows.map(r=>{
   if(sport){
     if(r.lotteryGameName!==sport[1])throw Error('Wrong game');
     return [r.lotteryDrawNum,r.lotteryDrawTime.slice(0,10),...r.lotteryDrawResult.trim().split(/\s+/).map(Number)];
   }
   if(r.name!==welfare[key])throw Error('Wrong game');
   const balls=key==='ssq'?r.red+','+r.blue:r.red;
   if(!/^\d+(,\d+)*$/.test(balls))throw Error('Missing numbers');
   return [r.code,r.date.slice(0,10),...balls.split(',').map(Number)];
 }).reverse();
}

async function provincialSport(key){
 const html=await read('https://www.js-lottery.com/Lottery/_ListData?itemType='+sports[key][2]+'&pageindex=1&size=10');
 const rows=html.matchAll(/<td[^>]*>(\d{4}-\d\d-\d\d)<\/td>\s*<td[^>]*>(\d{5})<\/td>\s*<td[^>]*>\s*([\d ]+?)\s*<\/td>/g);
 return Array.from(rows,([,day,issue,balls])=>[issue,day,...balls.split(/ +/).map(Number)]).reverse();
}

async function provincialWelfare(){
 const root='https://www.jslottery.com/';
 const [html,history]=await Promise.all([read(root),read(root+'winning_history_a?locale=zh-CN&lottery_type_id=9').catch(()=>'')]);
 const out={};
 for(const [,name,link,issue,body] of html.matchAll(/class="lotteryNumberDate">([^ ]+) <a [^>]*href="([^"]+)">第(\d{7})期<\/a><\/p>\s*<p[^>]*>([\s\S]*?)<\/p>/g)){
   const key={'双色球':'ssq','福彩3D':'fc3d','七乐彩':'qlc','快乐8':'kl8'}[name];
   const date=key==='fc3d'?history.match(/福彩3D"第(\d{7})期开奖公告<\/a>\s*<span class="articleDate" >([\d-]+)/):link.match(/\/c\/(\d{4}\/\d\d\/\d\d)\//);
   if(!key||!date||(key==='fc3d'&&date[1]!==issue))continue;
   const balls=Array.from(body.matchAll(/<span\s+class="_number[^"]*">(\d+)<\/span>/g),m=>Number(m[1]));
   if(key==='qlc'&&balls.length===8)balls.pop(); // Only the seven basic numbers enter the model.
   out[key]=[[issue,date.at(-1).replaceAll('/','-'),...balls]];
 }
 return out;
}

async function update(data){
 let regional;
 await Promise.all(Object.keys({...sports,...welfare}).map(async key=>{
   try{
     const latest=await national(key).catch(async()=>{
       if(sports[key])return provincialSport(key);
       regional??=provincialWelfare();
       return (await regional)[key];
     });
     if(!latest?.length)throw Error('No draw');
     const prior=data[key],last=prior.at(-1);
     const newer=latest.filter(row=>+row[0]>+last[0]);
     if(!newer.length)return;
     const overlap=latest.find(row=>row[0]===last[0]);
     if(overlap&&String(overlap)!==String(last))throw Error('Conflicting draw');
     if(!overlap&&latest.length>1)throw Error('Missing overlap');
     data[key]=prior.concat(newer).slice(-200);
   }catch(e){console.warn(key,e.message)}
 }));
 return data;
}

module.exports=async(req,res)=>{
 if(req.method!=='GET')return res.status(405).end();
 try{
   const data=await update(JSON.parse(await read(archive)));
   res.setHeader('Cache-Control','public, max-age=0, s-maxage=60');
   res.status(200).json(data);
 }catch{res.status(503).end()}
};
module.exports.update=update;

if(require.main===module){
 const fs=require('node:fs');
 update(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))).then(data=>{
   for(const [key,rows] of Object.entries(data))console.log(key,rows.at(-1)[0],rows.at(-1)[1]);
   fs.writeFileSync('draws.json',JSON.stringify(data)+'\n');
 });
}
