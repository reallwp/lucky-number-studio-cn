const assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const mobile=process.argv[2]==='webkit';
const origin='https://lottery.test';
const draws='https://raw.githubusercontent.com/reallwp/lucky-number-studio-cn/draws/draws.json';
(async()=>{
 const browser=await (mobile?webkit:chromium).launch(mobile?{}:{executablePath:process.env.CHROME_PATH});
 try{
  const page=await browser.newPage(mobile?{...devices['iPhone 13'],viewport:{width:390,height:820}}:{viewport:{width:1240,height:1130}});
  page.setDefaultTimeout(5000);
  const errors=[],requests=[];
  let response;
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',route=>{
   const request=route.request();
   if(request.url()===origin+'/')return route.fulfill({path:__dirname+'/../index.html'});
   requests.push([request.method(),request.url(),request.postData()]);
   return response?route.fulfill({json:response,headers:{'access-control-allow-origin':'*'}}):route.abort();
  });
  await page.goto(origin);
  const click=id=>page.locator('#'+id).click();
  const text=id=>page.locator('#'+id).textContent();
  const select=(id,value)=>page.selectOption('#'+id,value);
  const type=kind=>page.locator('[data-type="'+kind+'"]').click();
  const hold=()=>page.locator('#rows .hold').first().click();
  const rows=()=>page.locator('#rows .balls').allTextContents();
  const data=JSON.parse(await text('drawData'));
  await select('mode','both');await select('bank0','2');
  await hold();
  const original=await rows();
  assert.deepEqual(requests,[]);
  await click('forecastTab');
  await page.waitForFunction(()=>document.querySelector('#fresh').textContent.includes('失败'));
  assert.equal((await rows()).length,5);
  assert.equal(await text('baseline'),'1.048');
  const predict=async n=>{
   await page.fill('#count',String(n));
   await page.click('#form .generate');
   return rows();
  };
  assert.equal(await page.getAttribute('#count','max'),'10');
  const one=await predict(1);
  const pair=await predict(2);
  assert.equal(one.length,1);
  assert(pair.includes(one[0]));
  assert.deepEqual(await predict(2),[pair[1],pair[0]]);
  await hold();
  const six=await predict(6);
  assert.equal(new Set(six).size,6);
  assert(pair.every(row=>six.includes(row)));
  assert.notEqual(six[0],pair[1]);
  assert.equal(await page.locator('#rows .hold[aria-pressed=true]').count(),1);
  assert.equal(await page.locator('#rows .hold').nth(six.indexOf(pair[1])).textContent(),'已暂选');
  const report=await text('actual');
  const again=await predict(6);
  assert.notEqual(again[0],six[0]);
  assert.deepEqual([...again].sort(),[...six].sort());
  assert.equal(await text('actual'),report);
  assert.deepEqual(await page.evaluate(()=>copyText.split('\n').slice(1).map(s=>s.replaceAll(' ',''))),again);
  assert.deepEqual(await page.evaluate(()=>currentRows.map(t=>t.numbers.map(z=>z.join('')).join('+'))),again);
  assert.match(await text('note'),/顺序不代表中奖概率/);
  await click('randomTab');
  assert.deepEqual(await rows(),original);
  assert.equal(await page.inputValue('#bank0'),'2');
  assert.equal(await page.locator('#rows .hold').first().getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#held .row').count(),2);
  await click('forecastTab');
  const restored=await rows();
  assert.deepEqual([...restored].sort(),[...six].sort());
  response=structuredClone(data);response.dlt[199][2]=99;
  await click('refresh');
  await page.waitForFunction(()=>document.querySelector('#fresh').textContent.includes('失败'));
  assert.deepEqual(await rows(),restored);
  response=data;
  await click('refresh');
  await page.waitForFunction(()=>document.querySelector('#fresh').textContent.includes('已核对'));
  for(const kind of ['体彩','福彩']){
   await type(kind);
   for(const opt of await page.locator('.gameOption').all()){
    await opt.click();
    assert.equal(await page.locator('#chart span').count(),10);
    assert.equal(await page.locator('#signals b').count(),9);
    assert.equal(await page.locator('#mode').isVisible(),false);
    assert.equal(await page.locator('#analysis').isVisible(),true);
    if(await page.locator('#pick').isVisible())await select('pick','10');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   }
  }
  await page.setViewportSize({width:320,height:690});
  await page.fill('#count','10');await page.click('#form .generate');
  assert.equal(await page.locator('#rows .ball').count(),100);
  assert.equal(await text('amount'),'10 注 × 2 元总金额 20 元');
  await click('jump');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.emulateMedia({colorScheme:'dark'});
  if(mobile){
   await click('saveHeld');
   await page.locator('#imagePreview').evaluate(img=>img.decode());
   await page.click('#imageDialog form button');
  }
  await click('randomTab');
  assert.deepEqual(await rows(),original);
  assert.deepEqual(requests,Array(3).fill(['GET',draws,null]));
  assert.deepEqual(errors,[]);
  console.log('PASS',process.argv[2],'mode isolation, eight forecasts, backtest, validation, offline, no ticket uploads');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
