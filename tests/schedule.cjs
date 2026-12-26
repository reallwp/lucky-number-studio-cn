const assert=require('node:assert/strict');
const fs=require('node:fs');
process.env.VERCEL_REGION='hkg1';
const schedule=require('../api/schedule');
const api=require('../api/draws');
const original=JSON.parse(fs.readFileSync(__dirname+'/../index.html','utf8').split('id="drawData">')[1].split('</script>')[0]);
const latest=['26146','2026-12-21',2,11,15,21,25,2,12];
const archive={...original,dlt:[...original.dlt.slice(1),latest]};
(async()=>{
 const now=Date.parse('2026-12-26T12:59:59Z');
 const sent=[];
 const send=async(topic,batch)=>{
   assert.equal(topic,'public-draws');
   assert(batch.length<=100);
   sent.push(...batch);
   return batch.map(()=>({status:'sent'}));
 };
 assert.equal(await schedule.plan(now,send),141);
 assert.equal(sent[0].delaySeconds,601);
 assert.equal(sent[140].delaySeconds,9001);
 assert.equal(new Set(sent.map(x=>x.idempotencyKey)).size,141);
 assert.equal(await schedule.plan(now+9100000,send),0);
 let attempts=0;
 assert.equal(await schedule.plan(now+9000000,async(_,batch)=>{
   assert.equal(batch[0].idempotencyKey,sent[140].idempotencyKey);
   return [{status:attempts++?'sent':'failed'}];
 }),1);
 assert.equal(attempts,2);
 await schedule({method:'GET',headers:{}},{setHeader(){},status(n){assert.equal(n,401);return this},end(){}});
 assert.equal(typeof require('../api/minute'),'function');
 const warn=console.warn;
 console.warn=()=>{};
 try{
   let raw=original;
   global.fetch=async url=>url.startsWith('https://raw.')&&raw?Response.json(raw):new Response('',{status:503});
   const read=async()=>({data:archive,etag:'v1'});
   assert.deepEqual((await api.sync(true,read)).data,archive);
   raw=null;
   assert.deepEqual((await api.sync(true,read)).data,archive);
   raw=archive;
   assert.deepEqual((await api.sync(false,async()=>({data:original}))).data,archive);
   raw=structuredClone(archive);
   raw.dlt[199][2]=99;
   assert.deepEqual((await api.sync(false,async()=>({data:original}))).data,original);
   await assert.rejects(api.sync(true,async()=>{throw Error('storage offline')}),/storage offline/);
 }finally{console.warn=warn}
 console.log('PASS: 141 checks, bounded batches, deduplication keys, retries, access guard, stored draws and fallback');
})().catch(e=>{console.error(e);process.exitCode=1});
