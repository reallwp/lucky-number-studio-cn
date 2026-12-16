const assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const mobile=process.argv[2]==='webkit';
const origin='https://lottery.test';
(async()=>{
 const browser=await (mobile?webkit:chromium).launch(mobile?{}:{executablePath:process.env.CHROME_PATH});
 try{
 const page=await browser.newPage({...(mobile?{...devices['iPhone 13'],viewport:{width:320,height:750}}:{viewport:{width:1240,height:880}})});
 page.setDefaultTimeout(6000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));

 const unexpected=[];
 await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin||req.method()!=='GET'||!['/','/records.js','/history.html'].includes(url.pathname)){
     unexpected.push(req.method()+' '+url.pathname);
     return route.abort();
   }
   const file=url.pathname==='/'?'/index.html':url.pathname;
   return route.fulfill({path:__dirname+'/..'+file});
 });
 const pick=async()=>page.locator('#rows .hold').first().click();
 const save=async()=>{
   await page.click('#saveResults');
   if(mobile)await page.click('#imageDialog form button');
 };
 await page.goto(origin);
 assert.equal(await page.evaluate(()=>localStorage.length),0);
 await pick();
 await page.evaluate(()=>{
   const key=localStorage.key(0);
   localStorage.setItem(key.replace('lottery.local.','lottery.pending.'),localStorage.getItem(key));
   localStorage.removeItem(key);
 });
 await save();await save();await page.click('.historyLink');await page.reload();
 assert.equal(await page.locator('article').count(),5);
 assert.equal(await page.locator('article .meta').filter({hasText:'暂选'}).count(),1);
 assert.equal(await page.locator('input[type=password]').count(),0);
 await page.goto(origin);await page.selectOption('#mode','both');await pick();
 await page.click('.historyLink');
 assert.equal(await page.locator('article').first().locator('.zone').count(),4);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.goto(origin);await page.locator('[data-type="福彩"]').click();
 await page.fill('#count','30');await page.click('#again');await save();
 await page.click('.historyLink');
 assert.equal(await page.locator('article').count(),30);
 await page.click('#more');
 assert.equal(await page.locator('article').count(),36);
 await page.selectOption('#filter','双色球');
 assert.equal(await page.locator('article').count(),30);
 assert.deepEqual(unexpected,[]);
 assert.deepEqual(errors,[]);
 console.log('PASS',process.argv[2],'local history, legacy data, save, dedup, pagination, filters, no upload');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
