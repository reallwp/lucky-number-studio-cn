// Shared by the live endpoint and the evening GitHub job. All URLs are fixed.
const archive='https://raw.githubusercontent.com/reallwp/lucky-number-studio-cn/draws/draws.json';
const sports={dlt:['85','超级大乐透','lo'],pl3:['35','排列3','p3'],pl5:['350133','排列5','p5'],qxc:['04','7星彩','s7']};
const welfare={ssq:'双色球',fc3d:'3D',qlc:'七乐彩',kl8:'快乐8'};

async function read(url,timeout=5200){
 const r=await fetch(url,{signal:AbortSignal.timeout(timeout)});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r.text();
}

async function readArchive(){
 try{return JSON.parse(await read(archive,2600))}
 catch{
   const url='https://api.github.com/repos/reallwp/lucky-number-studio-cn/contents/draws.json?ref=draws';
   const file=JSON.parse(await read(url,2600));
   return JSON.parse(Buffer.from(file.content,'base64').toString('utf8'));
 }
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

function additions(prior,latest){
 if(!latest?.length)throw Error('No draw');
 const last=prior.at(-1);
 if(+latest.at(-1)[0]<+last[0])throw Error('Source lagging');
 const overlap=latest.find(row=>row[0]===last[0]);
 if(overlap&&String(overlap)!==String(last))throw Error('Conflicting draw');
 if(!overlap&&latest.length>1)throw Error('Missing overlap');
 const newer=latest.filter(row=>+row[0]>+last[0]);
 let prev=last;
 for(const row of newer){
   const year=row[1].slice(0,4),before=prev[1].slice(0,4);
   const next=year===before?+row[0]===+prev[0]+1:+year===+before+1&&row[0].endsWith('001');
   if(!next||row[1]<=prev[1]||row.length!==prev.length||!row.slice(2).every(Number.isInteger))throw Error('Incomplete draw sequence');
   prev=row;
 }
 return newer;
}

async function siteDraws(){
 const response=await fetch('https://lucky-number-studio-cn.vercel.app/api/draws',{signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Site HTTP '+response.status);
 const data=await response.json();
 // Archive only confirmed rows so a later correction cannot be blocked by overlap checks.
 for(const key of (response.headers.get('X-Draws-Pending')||'').split(','))delete data[key];
 return data;
}

async function update(data,failed=[],useSite=false){
 // The GitHub runner can use the Hong Kong endpoint. The endpoint never calls itself.
 const site=useSite&&siteDraws();
 const regional=provincialWelfare();
 await Promise.all(Object.keys({...sports,...welfare}).map(async key=>{
   const prior=data[key];
   const backup=sports[key]?provincialSport(key):regional.then(rows=>rows[key]);
   const sources=[national(key),backup];
   if(site)sources.push(site.then(rows=>rows[key]));
   const results=await Promise.allSettled(sources.map(async source=>additions(prior,await source)));
   const valid=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
   const newer=valid.sort((a,b)=>b.length-a.length)[0];
   const conflict=results.some(r=>r.reason?.message==='Conflicting draw');
   if(!newer || conflict || valid.some(rows=>rows.some((row,i)=>String(row)!==String(newer[i])))){
     console.warn(key,newer?'Sources disagree':results.map(r=>r.reason.message).join(' / '));
     failed.push(key);
     return;
   }
   if(site&&newer===results[2].value)console.log(key,'verified via site');
   if(newer.length)data[key]=prior.concat(newer).slice(-200);
 }));
 return data;
}

// [count, minimum, maximum]. Single-position zones may repeat across positions.
const digit=[1,0,9],three=[digit,digit,digit];
const zones={dlt:[[5,1,35],[2,1,12]],pl3:three,pl5:[...three,digit,digit],
 qxc:[...three,...three,[1,0,14]],ssq:[[6,1,33],[1,1,16]],fc3d:three,qlc:[[7,1,30]],kl8:[[20,1,80]]};

function valid(key,rows,today){
 if(!Array.isArray(rows)||rows.length!==200)return false;
 return rows.every((row,i)=>{
   if(!Array.isArray(row))return false;
   const [id,date,...balls]=row;
   if(typeof id!=='string'||!(sports[key]?/^\d{5}$/:/^20\d{5}$/).test(id)
      ||typeof date!=='string'||!/^20\d\d-\d\d-\d\d$/.test(date)||date>today
      ||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date
      ||id.slice(-5,-3)!==date.slice(2,4)||+id.slice(-3)<1||+id.slice(-3)>366)return false;
   if(i){
     const [prev,day]=rows[i-1];
     if(day>=date||(day.slice(0,4)===date.slice(0,4)?+id!==+prev+1:!id.endsWith('001')))return false;
   }
   for(const [n,min,max] of zones[key]){
     const group=balls.splice(0,n);
     if(new Set(group).size!==n||group.some(x=>!Number.isInteger(x)||x<min||x>max))return false;
   }
   return !balls.length;
 });
}

const path='draws-v1.json';
async function readSaved(){
 if(!process.env.BLOB_READ_WRITE_TOKEN)return null;
 const file=await require('@vercel/blob').get(path,{access:'private',useCache:false,abortSignal:AbortSignal.timeout(3500)});
 if(!file)return null;
 return {data:await new Response(file.stream).json(),etag:file.blob.etag};
}

function provisional(data,previous,reports,today){
 const pending={};
 for(const key of Object.keys(zones)){
   const prior=data[key],candidate=reports[key];
   const row=candidate?.[1]===today?candidate:previous?.[key];
   if(!row||row[1]<=prior.at(-1)[1])continue;
   if(valid(key,[...prior.slice(1),row],today))pending[key]=row;
 }
 return pending;
}

async function sync(write=false,storage=readSaved,check=false){
 const today=new Date(Date.now()+28800000).toISOString().slice(0,10);
 const [archiveResult,savedResult]=await Promise.allSettled([readArchive(),storage()]);
 if(write&&savedResult.status==='rejected')throw savedResult.reason;
 const saved=savedResult.value,archiveData=archiveResult.value;
 const data={},failed=[];
 for(const key of Object.keys(zones)){
   const stored=saved?.data?.[key],base=archiveData?.[key];
   if(valid(key,stored,today)){
     data[key]=stored;
     if(valid(key,base,today)&&+base.at(-1)[0]>+stored.at(-1)[0]){
       const known=new Map(stored.map(row=>[row[0],String(row)]));
       if(base.every(row=>!known.has(row[0])||known.get(row[0])===String(row)))data[key]=base;
     }
   }else if(valid(key,base,today))data[key]=base;
   else throw Error('Missing verified archive for '+key);
 }
 const prior={...data};
 const now=new Date(Date.now()+28800000);
 const due=Object.keys(zones).some(key=>{
   const days={dlt:'136',qxc:'250',ssq:'240',qlc:'135'}[key];
   return (!days||days.includes(now.getUTCDay()))&&data[key].at(-1)[1]<today;
 });
 const live=now.getUTCHours()*60+now.getUTCMinutes()>=1270;
 const reports=check||(live&&due)?require('../lib/bulletins').bulletins(read,check):{};
 await update(data,failed);
 for(const key of Object.keys(data)){
   if(data[key]!==prior[key]&&!valid(key,data[key],today)){
     data[key]=prior[key];
     failed.push(key);
   }
 }
 const previous=saved?.data?._pending||{};
 const latest=await reports;
 const matched=Object.keys(latest).filter(key=>String(data[key]?.at(-1))===String(latest[key]));
 const pending=provisional(data,previous,latest,today);
 const changed=JSON.stringify(previous)!==JSON.stringify(pending)||
   Object.keys(data).some(key=>saved?.data?.[key]?.at(-1)?.[0]!==data[key].at(-1)[0]);
 if(write&&changed){
   await require('@vercel/blob').put(path,JSON.stringify({...data,_pending:pending}),{
     access:'private',contentType:'application/json',addRandomSuffix:false,
     ...(saved?{ifMatch:saved.etag}:{allowOverwrite:false})
   });
 }
 for(const [key,row] of Object.entries(pending))data[key]=[...data[key].slice(1),row];
 return {data,failed,changed,matched,pending:Object.keys(pending)};
}

module.exports=async(req,res)=>{
 if(req.method!=='GET')return res.status(405).end();
 try{
   const {data,failed,pending}=await sync();
   if(pending.length)res.setHeader('X-Draws-Pending',pending.join(','));
   if(failed.length)res.setHeader('X-Draws-Fallback',failed.join(','));
   res.setHeader('Cache-Control','public, max-age=0, s-maxage=60');
   res.status(200).json(data);
 }catch(e){console.warn('Archive unavailable',e.message);res.status(503).end()}
};
module.exports.update=update;
module.exports.sync=sync;
module.exports.provisional=provisional;

if(require.main===module){
 const fs=require('node:fs');
 const useSite=process.env.GITHUB_REPOSITORY==='reallwp/lucky-number-studio-cn';
 update(JSON.parse(fs.readFileSync(process.argv[2],'utf8')),[],useSite).then(data=>{
   for(const [key,rows] of Object.entries(data))console.log(key,rows.at(-1)[0],rows.at(-1)[1]);
   fs.writeFileSync('draws.json',JSON.stringify(data)+'\n');
 });
}
