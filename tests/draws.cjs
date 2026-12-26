const assert=require('node:assert/strict');
const api=require('../api/draws.js');
const prior=JSON.parse(require('node:fs').readFileSync(__dirname+'/../index.html','utf8').split('id="drawData">')[1].split('</script>')[0]);
const latest=['26146','2026-12-21',2,11,15,21,25,2,12];
const result=row=>({lotteryGameName:'超级大乐透',lotteryDrawNum:row[0],lotteryDrawTime:row[1],lotteryDrawResult:row.slice(2).join(' ')});
const old=prior.dlt.at(-1);
let rawAvailable=true;
let siteCalls=0;
let regional=[latest,old];
let national=[result(latest),result(old)];
global.fetch=async url=>{
 if(url.endsWith('/api/draws')){
   siteCalls++;
   return Response.json({dlt:[...prior.dlt.slice(1),latest]});
 }
 if(url.startsWith('https://api.github.com/'))return Response.json({content:Buffer.from(JSON.stringify(prior)).toString('base64')});
 if(rawAvailable&&url.startsWith('https://raw.githubusercontent.com/'))return Response.json(prior);
 if(url.includes('gameNo=85&')&&national)return Response.json({value:{list:national}});
 if(url.includes('itemType=lo&'))return new Response(regional.map(([id,date,...balls])=>'<td>'+date+'</td><td>'+id+'</td><td>'+balls.join(' ')+'</td>').join(''));
 return new Response('',{status:403});
};
(async()=>{
 const res={status(code){assert.equal(code,200);return this},setHeader(key,value){this[key]=value},json(data){this.data=data}};
 const warn=console.warn;
 console.warn=()=>{};
 try{
   await api({method:'GET'},res);
   assert.deepEqual(res.data.dlt,[...prior.dlt.slice(1),latest]);
   assert.deepEqual(res.data.kl8,prior.kl8);
   assert(res['X-Draws-Fallback'].split(',').includes('kl8'));
   assert(!res['X-Draws-Fallback'].split(',').includes('dlt'));
   rawAvailable=false;
   const backup={...res,data:null};
   await api({method:'GET'},backup);
   assert.deepEqual(backup.data,res.data);
   national=[result(old)];
   assert.deepEqual(await api.update(structuredClone(prior)),res.data);
   national=[result([ ...latest.slice(0,-1),11 ]),result(old)];
   assert.deepEqual(await api.update(structuredClone(prior)),prior);
   national=[result(latest),result([...old.slice(0,2),1])];
   assert.deepEqual(await api.update(structuredClone(prior)),prior);
   national=null;
   assert.deepEqual(await api.update(structuredClone(prior)),res.data);
   regional=[['26147','2026-12-23',2,17,18,23,32,5,12]];
   assert.deepEqual(await api.update(structuredClone(prior)),prior);
   assert.equal(siteCalls,0);
   assert.deepEqual(await api.update(structuredClone(prior),[],true),res.data);
   assert.equal(siteCalls,1);
 }finally{console.warn=warn}
 console.log('PASS: live draws, fallback, conflicting overlap, isolated source failure');
})().catch(e=>{console.error(e);process.exitCode=1});
