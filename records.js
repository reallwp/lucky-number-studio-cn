const lotteryHistory = (() => {
  const prefix='lottery.local.v1.';
  const saved=new WeakSet();
  function read(){
    // Read earlier local records in place. New records use a separate key.
    return Object.keys(localStorage)
      .filter(key=>key.startsWith(prefix)||key.startsWith('lottery.pending.v1.'))
      .map(key=>JSON.parse(localStorage.getItem(key)))
      .filter(batch=>batch?.schema==='lucky-history-1' && Array.isArray(batch.items));
  }
  function record(items,source){
    const rows=items.filter(item=>!saved.has(item));
    if(!rows.length)return;
    const status=document.getElementById('recordStatus');
    try{
      const batch={schema:'lucky-history-1',source,at:Date.now(),items:rows};
      localStorage.setItem(prefix+rows[0].id,JSON.stringify(batch));
      rows.forEach(row=>saved.add(row));
      status.textContent='已保存到本机 · 查看选号记录';
    }catch{
      status.textContent='记录未保存，请检查浏览器存储权限和剩余空间';
    }
  }
  return {read,record};
})();
