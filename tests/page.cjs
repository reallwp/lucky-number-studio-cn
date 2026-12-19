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
 const more=page.locator('#more');
 await more.scrollIntoViewIfNeeded();
 const box=await more.boundingBox();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await page.mouse.down();
 await page.waitForFunction(()=>{
   const style=getComputedStyle(document.querySelector('#more'));
   return +style.opacity<.8 && new DOMMatrix(style.transform).a<.95;
 });
 await page.mouse.up();
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('#more')).transform==='none');
 assert.equal(await page.inputValue('#count'),'6');
 await page.emulateMedia({reducedMotion:'reduce'});
 const minus=page.locator('#minus');
 await minus.evaluate(el=>el.addEventListener('pointerup',()=>{
   const style=getComputedStyle(el);
   el.dataset.dimmed=String(+style.opacity<1 && new DOMMatrix(style.transform).a===1);
 },{once:true}));
 if(mobile)await minus.tap();else await minus.click();
 assert.equal(await minus.getAttribute('data-dimmed'),'true');
 assert.equal(await page.inputValue('#count'),'5');
 await page.waitForFunction(()=>!document.querySelector('.pressed'));
 await page.emulateMedia({reducedMotion:'no-preference'});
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
 assert.deepEqual(await page.locator('.orbits .orb').allTextContents(),['22','09','18']);
 let dayPalette;
 for(const theme of ['light','dark','light']){
   await page.emulateMedia({colorScheme:theme});
   if(mobile)await page.waitForFunction(dark=>{
     const canvas=document.querySelector('#typeDock .has-lens .dockLens');
     if(!canvas)return false;
     const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
     const colors=new Set(dark?[0xf16d69,0xff8985]:[0x383634,0xb03036]);
     for(let i=0;i<pixels.length && colors.size;i+=4){
       if(pixels[i+3]===255)colors.delete((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);
     }
     return colors.size===0;
   },theme==='dark');
   const palette=await page.evaluate(()=>[
     '.mark','.secure .icon','.controls .headtitle .icon','.mint','.iris','.azure',
     '.generate','#again','#saveHeld','#saveResults','#copy','.hold','#more',
     '.gameOption input:checked+span','#estimate strong','#amount strong'
   ].map(selector=>{
     const style=getComputedStyle(document.querySelector(selector));
     return [style.color,style.backgroundImage];
   }));
   if(theme==='light')dayPalette=palette;
   if(theme==='dark'){
     assert.deepEqual(palette,dayPalette);
     const colors=await page.evaluate(()=>['body','.controls','.step'].map(selector=>getComputedStyle(document.querySelector(selector)).backgroundColor));
     assert.deepEqual(colors,['rgb(0, 0, 0)','rgb(28, 28, 30)','rgb(44, 44, 46)']);
     const brand=await page.locator('.brand').evaluate(el=>getComputedStyle(el).color);
     assert.equal(brand,'rgb(199, 56, 59)');
     assert.equal(await page.locator('.hero h1').evaluate(el=>getComputedStyle(el).color),brand);
     if(mobile)assert.match(await page.locator('#typeDock .tabs').evaluate(el=>getComputedStyle(el).backgroundColor),/^rgba\(22, 22, 24,/);
     assert.ok(await page.locator('.generate').evaluate((el,color)=>getComputedStyle(el).backgroundImage.includes(color),brand));
     assert.notEqual(await page.locator('.ball').first().evaluate(el=>getComputedStyle(el).backgroundImage),
       await page.locator('.ball.alt').first().evaluate(el=>getComputedStyle(el).backgroundImage));
   }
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
