const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
let feed=[];
const scope=vm.createContext({crypto:{getRandomValues(a){assert(feed.length);a[0]=feed.shift();return a}}});
vm.runInContext(html.slice(html.indexOf('const games='),html.indexOf("let type=")),scope);
for(let n=1;n<=80;n++){
  const max=2**32,limit=max-max%n;
  for(let k=0;k<n;k++){
    feed=limit<max?[limit,max-1,k]:[k];
    assert.equal(scope.randomBelow(n),k);assert.equal(feed.length,0);
    feed=[limit-n+k];assert.equal(scope.randomBelow(n),k);
  }
}
const combos=new Map();
for(let i=0;i<5;i++) for(let j=0;j<4;j++) for(let k=0;k<3;k++){
 feed=[i,j,k];
 const key=scope.drawZone(5,3).join(',');
 combos.set(key,(combos.get(key)||0)+1);
}
assert.equal(combos.size,10);assert([...combos.values()].every(v=>v===6));
const config=vm.runInContext('games.体彩["排列三"]',scope);
for(let n=0;n<1000;n++){
 const digits=String(n).padStart(3,'0');
 feed=Array.from(digits,Number);
 assert.equal(scope.ticket(config)[0].join(''),digits);
}
console.log('1–80 boundary and residue tests passed; 5 choose 3: 10 combinations x 6 paths; all 1000 positional outcomes preserved.');
const partitions=new Map();
for(let i=0;i<5;i++)for(let j=0;j<4;j++)for(let k=0;k<3;k++){
 feed=[i,j,k];
 const key=scope.drawPlan([{size:5,bank:1,count:2,start:0}]).map(group=>group.join(',')).join('|');
 partitions.set(key,(partitions.get(key)||0)+1);
}
assert.equal(partitions.size,30);
assert([...partitions.values()].every(n=>n===2));
const positions=new Map();
for(let i=0;i<3;i++)for(let j=0;j<2;j++)for(let k=0;k<3;k++){
 feed=[i,j,k];
 const key=scope.drawPlan([2,1].map(count=>({size:3,bank:0,count,start:0}))).join('|');
 positions.set(key,(positions.get(key)||0)+1);
}
assert.equal(positions.size,9);assert([...positions.values()].every(n=>n===2));
assert.equal(scope.choose(80,10),1646492110120);
console.log('Exhaustive small-pool checks passed for all 30 banker/drag partitions and all 9 positional plans.');
