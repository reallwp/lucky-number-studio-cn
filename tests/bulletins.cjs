const assert=require('node:assert/strict');
const fs=require('node:fs');
const {feeds,bulletins}=require('../lib/bulletins');
const {provisional}=require('../api/draws');
const data=JSON.parse(fs.readFileSync(__dirname+'/../index.html','utf8').split('id="drawData">')[1].split('</script>')[0]);
const xml='<lottery><lotshortname>dlt</lotshortname><periodicalnum>26146</periodicalnum><result>02,11,15,21,25|02,12</result><resulttime>2026-12-21</resulttime></lottery>';
const le='<tr><td><a href="/kj/list-dlt.html" title="2026146">2026146</a></td><td title="12-21">'+
 [2,11,15,21,25,2,12].map(n=>'<b class="rb">'+n+'</b>').join('')+'<p class="sjh"><b>9</b></p></td></tr>';
const niu='<span class="issue-name">2026146期</span></div><div class="number dlt-number">'+
 [2,11,15,21,25,2,12].map(n=>'<span>'+n+'</span>').join('')+'</div>';
const yi='<a class="dc-iss" href="https://www.9011.com.cn/lottery/dlt/26146"></a><div class="dc-balls">'+
 [2,11,15,21,25,2,12].map(n=>'<span class="ball ball-sm">'+n+'</span>').join('')+'</div><i>开奖时间</i> 2026-12-21';
const expected=['26146','2026-12-21',2,11,15,21,25,2,12];
const get=(...bodies)=>bulletins(async url=>bodies[feeds.findIndex(([source])=>url===source)]||'');
(async()=>{
 assert.deepEqual(await get(xml),{});
 assert.deepEqual(await get(xml,le.replace('>25<','>29<')),{});
 assert.deepEqual(await get(xml,le.replace('12-21','12-20'),niu),{});
 for(const pair of [[xml,le],[xml,null,niu],[null,le,niu],[null,null,niu,yi]]){
   const reports=await get(...pair);
   assert.deepEqual(reports,{dlt:expected});
   assert.deepEqual(provisional(data,{},reports,'2026-12-21'),reports);
   assert.deepEqual(provisional(data,{},reports,'2026-12-20'),{});
   assert.deepEqual(provisional(data,reports,{},'2026-12-22'),reports);
   const corrected={...data,dlt:[...data.dlt.slice(1),[...expected.slice(0,-1),11]]};
   assert.deepEqual(provisional(corrected,reports,reports,'2026-12-21'),{});
 }
 assert.deepEqual(provisional(data,{},{dlt:[...expected.slice(0,-1),99]},'2026-12-21'),{});
 console.log('PASS: two-source agreement, date, trial exclusion, bounds and official replacement');
})().catch(e=>{console.error(e);process.exitCode=1});
