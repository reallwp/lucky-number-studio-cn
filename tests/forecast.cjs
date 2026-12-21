const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const embedded=JSON.parse(html.split('id="drawData">')[1].split('</script>')[0]);
const read=path=>path?JSON.parse(fs.readFileSync(path,'utf8')):embedded;
const data=read(process.argv[2]),prior=read(process.argv[3]);
const scope=vm.createContext({});
const {games,drawKeys}=vm.runInContext(html.slice(html.indexOf('const games='),html.indexOf('let type='))+';({games,drawKeys})',scope);
const {forecast,matches,evaluateDraws,validDraws,compatible}=scope;
const today=new Date(Date.now()+28800000).toISOString().slice(0,10);
assert.deepEqual(Object.keys(data).sort(),Object.values(drawKeys).sort());
for(const [name,key] of Object.entries(drawKeys)){
 const g=games.体彩[name]||games.福彩[name],rows=data[key];
 assert(validDraws(g,rows,today),name);
 assert(compatible(prior[key],rows),name+' stale or inconsistent');
 const duplicate=rows.slice();duplicate[18]=rows[19];
 assert(!validDraws(g,duplicate,today));
 const bad=structuredClone(rows);bad[0][2]=99;
 assert(!validDraws(g,bad,today));
 assert(!compatible(rows,bad));
 for(const pick of key==='kl8'?[1,2,3,4,5,6,7,8,9,10]:[0]){
   const game=pick?{zones:[[80,pick]]}:g;
   const past=rows.slice(-100);
   for(let count=1;count<=10;count++){
     const batch=forecast(game,past,count).tickets;
     assert.equal(new Set(batch.map(String)).size,count);
     for(const [j,[size,need]] of scope.zonesFor(game).entries()){
       const values=batch.flatMap(t=>game.digits?[t[0][j]]:t[j]);
       assert.equal(new Set(values).size,Math.min(size,need*count),name);
       if(!game.digits)assert(batch.every(t=>new Set(t[j]).size===need));
     }
   }
 }
 if(key==='kl8')g.zones[0][1]=10;
 const {tickets}=forecast(g,rows.slice(-100),10);
 assert.equal(new Set(tickets.map(String)).size,10);
 for(const ticket of tickets){
   if(g.digits){
     assert.equal(ticket[0].length,g.digits.length);
     ticket[0].forEach((x,i)=>assert(x>=0 && x<g.digits[i]));
   }else ticket.forEach((group,i)=>{
     assert.equal(group.length,g.zones[i][1]);
     assert(group.every((x,j)=>x>=1 && x<=g.zones[i][0] && (!j||x>group[j-1])));
   });
 }
 const {trials,average,expected}=evaluateDraws(g,rows,5);
 assert.equal(trials.length,100);
 assert(Number.isFinite(average));
 assert(Math.abs(expected-({dlt:25/35+4/12,ssq:36/33+1/16,kl8:2.5,fc3d:.3,pl3:.3,pl5:.5,qxc:.6+1/15,qlc:49/30})[key])<1e-8);
 for(const i of [0,49,99]){
   const past=rows.slice(i,i+100);
   const sum=forecast(g,past,5).tickets.reduce((s,t)=>s+matches(g,t,rows[i+100]),0);
   assert.equal(trials[i],sum/5);
 }
 console.log(name,rows[199][0],average.toFixed(3),expected.toFixed(3));
}
assert.equal(matches(games.体彩['排列三'],[[0,1,2]],['','',0,2,1]),1);
assert.equal(matches(games.体彩['超级大乐透'],[[1,2,3,4,5],[1,2]],['','',1,2,3,4,5,4,5]),5);
