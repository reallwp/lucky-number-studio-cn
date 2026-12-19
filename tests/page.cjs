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
   if(url.origin!==origin||req.method()!=='GET'||url.pathname!=='/'){
     unexpected.push(req.method()+' '+url.pathname);
     return route.abort();
   }
   return route.fulfill({path:__dirname+'/../index.html'});
 });
 const pick=async()=>page.locator('#rows .hold').first().click();
 await page.goto(origin);
 assert.equal(await page.locator('.historyLink,#recordStatus,.scene,.glass').count(),0);
 await pick();
 const first=await page.locator('#held .balls').textContent();
 await page.click('#again');
 await page.locator('[data-type="福彩"]').click();
 assert.equal(await page.locator('#held .balls').textContent(),first);
 assert.equal(await page.locator('#rows .ball.alt').count(),5);
 for(const id of ['#saveResults','#saveHeld']){
   if(mobile){
     await page.click(id);
     await page.locator('#imagePreview').evaluate(img=>img.decode());
     assert.equal(await page.locator('#imagePreview').evaluate(img=>img.naturalWidth),1080);
     await page.click('#imageDialog form button');
   }else{
     const [file]=await Promise.all([page.waitForEvent('download'),page.click(id)]);
     assert.match(file.suggestedFilename(),/\.png$/);
   }
 }
 if(mobile)await page.waitForSelector('#typeDock .has-lens .dockLens');
 for(const theme of ['light','dark']){
   await page.emulateMedia({colorScheme:theme});
   await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
   const layout=await page.evaluate(()=>{
     const dock=document.querySelector('#typeDock');
     const solid=[...document.querySelectorAll('.bar,.card,.gameOption span')].every(el=>getComputedStyle(el).backgroundColor.startsWith('rgb('));
     const outside=[...document.querySelectorAll('*')].filter(el=>{
       const style=getComputedStyle(el);
       return !dock.contains(el) && (style.backdropFilter||style.webkitBackdropFilter||'none')!=='none';
     });
     return {solid,blur:outside.length,overflow:document.documentElement.scrollWidth>innerWidth,
       dockVisible:!!dock.querySelector('canvas') && dock.getBoundingClientRect().bottom<=innerHeight};
   });
   assert.deepEqual(layout,{solid:true,blur:0,overflow:false,dockVisible:mobile});
 }
 assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
 await page.reload();
 assert.equal(await page.locator('#held .row').count(),0);
 assert.deepEqual(unexpected,[]);
 assert.deepEqual(errors,[]);
 console.log('PASS',process.argv[2],'local-only, temporary pool, PNG export, dock, no upload');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
