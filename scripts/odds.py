"""Count the complement of any prize. No independence assumption between tickets."""
import itertools,json,collections,functools,subprocess
from math import comb
from pathlib import Path
# Winning if hits >= threshold, plus zero hits on Happy 8 picks 7-10.
minimum=[0,1,2,2,2,3,3,4,4,4,5]
def losses(pool,draw,tickets,limits,zero=False):
    counts=collections.Counter(tuple(i for i,t in enumerate(tickets) if v in t) for v in range(1,pool+1))
    excluded=counts.pop((),0)
    groups=sorted(counts,key=lambda x:(x[0],-len(x)))
    last=[max(j for j,g in enumerate(groups) if i in g) for i in range(len(tickets))]
    @functools.lru_cache(None)
    def rec(j,remaining,hits):
        if j==len(groups): return comb(excluded,remaining)
        group=groups[j]
        total=0
        for n in range(min(counts[group],remaining,min(limits[i]-1-hits[i] for i in group))+1):
            h=list(hits)
            for i in group:
                h[i]+=n
                if last[i]==j:
                    if zero and h[i]==0: break
                    h[i]=0
            else:
                total+=comb(counts[group],n)*rec(j+1,remaining-n,tuple(h))
        return total
    result=rec(0,draw,(0,)*len(tickets))
    rec.cache_clear()
    return result
def odds(key,batch):
    n=len(batch)
    if key in ('pl3','pl5','fc3d'): return n/10**len(batch[0][0])
    if key=='qxc':
        # First six positions must each have fewer than 3 matches per ticket, last must miss.
        assert all(len(set(t[0][i] for t in batch))==n for i in range(7))
        states={(0,)*n:1}
        for pos in range(6):
            after=collections.Counter()
            for h,count in states.items():
                after[h]+=(10-n)*count
                for i in range(n):
                    if h[i]<2: after[h[:i]+(h[i]+1,)+h[i+1:]]+=count
            states=after
        return 1-sum(states.values())*(15-n)/15000000
    front=[t[0] for t in batch]
    if key=='dlt':
        dist=collections.Counter(tuple(len(set(b)&set(t[1])) for t in batch) for b in itertools.combinations(range(1,13),2))
        lost=sum(m*losses(35,5,front,[3-x for x in hits]) for hits,m in dist.items() if 2 not in hits)
        return 1-lost/(comb(35,5)*66)
    if key in ('ssq','bonus'):
        blue=len(set(t[1][0] for t in batch))
        return 1-(16-blue)*losses(33,6,front,[4 if key=='ssq' else 3]*n)/(comb(33,6)*16)
    if key=='qlc':return 1-losses(30,7,front,[4]*n)/comb(30,7)
    p=int(key[1:])
    return 1-losses(80,20,front,[minimum[p]]*n,p>=7)/comb(80,20)

if __name__=='__main__':
    root=Path(__file__).resolve().parents[1]
    # One layout is enough: reordering the scores only relabels equally likely balls.
    layouts=json.loads(subprocess.check_output(['node','-e',r'''
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const data=JSON.parse(html.split('id="drawData">')[1].split('</script>')[0]);
const {games,drawKeys,forecast}=vm.runInNewContext(html.slice(html.indexOf('const games='),html.indexOf('let type='))+';({games,drawKeys,forecast})');
const out={};
for(const [name,id] of Object.entries(drawKeys)){
 for(const p of id==='kl8'?[1,2,3,4,5,6,7,8,9,10]:[0]){
  const g=p?{zones:[[80,p]]}:games.体彩[name]||games.福彩[name],list=out[p?'k'+p:id]=[];
  for(let n=1;n<=10;n++){
   const {tickets}=forecast(g,data[id].slice(-100),n);
   const extra=tickets.filter(t=>!list.some(r=>String(r)===String(t)));
   assert.equal(extra.length,1);
   list.push(extra[0]);
  }
 }
}
console.log(JSON.stringify(out));
'''],cwd=root))
    layouts['bonus']=layouts['ssq']
    table={k:[round(100*odds(k,batch[:n]),6) for n in range(1,11)] for k,batch in layouts.items()}
    expected='const prizeOdds='+json.dumps(table,separators=(',',':'))+';'
    if expected not in (root/'index.html').read_text():
        raise SystemExit('Update the probability table in index.html:\n'+expected)
    print('Verified odds for 18 rule sets, 1–10 tickets each.')
