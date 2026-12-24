// Chromium regression against the actual Shopify snippet JS in a two-page,
// same-origin Liquid-like fixture. No Shopify order, AI request or microphone.
const {chromium} = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const assert = require('node:assert/strict');

(async () => {
  const script=fs.readFileSync('snippets/leaf-shop-assistant.liquid','utf8').split('{% javascript %}')[1].split('{% endjavascript %}')[0];
  const html=path=>`<!doctype html><html lang="de"><head><meta charset="utf-8"></head><body>
  <a id="product" href="/products/bims">Bims</a><a id="article" href="/blogs/leafers-nice2know-blog/led-tipps">Artikel</a>
  <leaf-shop-assistant data-endpoint="/assistant" data-locale="de" data-path="${path}" data-role="test" data-storage-key="leafer-browser-test" data-welcome="Hallo" data-assistant-label="LEAF" data-user-label="Du" data-thinking="Warte" data-voice-label="Sprache">
    <button data-assistant-open>Öffnen</button><dialog data-assistant-dialog><button data-assistant-close>Schließen</button><button data-assistant-minimize>Min</button>
    <div data-assistant-log></div><form data-assistant-form><textarea data-assistant-input></textarea><button data-assistant-submit>Senden</button><button data-assistant-voice type="button">Sprache</button></form>
    <span data-assistant-voice-status></span></dialog></leaf-shop-assistant>
  <script>window.RTCPeerConnection=undefined;window.SpeechRecognition=class extends EventTarget {start(){window.browserSpeechStarts=(window.browserSpeechStarts||0)+1;this.dispatchEvent(new Event('start'))}abort(){}stop(){}};
  ${script}</script></body></html>`;
  const requests=[];
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1');
    if(url.pathname==='/assistant'){
      let raw='';req.on('data',x=>raw+=x);req.on('end',()=>{
        const request=JSON.parse(raw);requests.push(request);res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({answer:'Bims verbessert die Wurzelbelüftung.',links:request.action==='knowledge_lookup' ? [{label:'SUNLiTE XL 25W',href:'/products/sunlite-xl'},{label:'SUNLiTE 7W',href:'/products/sunlite-7w'}] : [{label:'Bims',href:'/products/bims'},{label:'LED-Ratgeber',href:'/blogs/leafers-nice2know-blog/led-tipps'},{label:'Unsicher',href:'https://example.com/products/x'}]}));
      });return;
    }
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html(url.pathname));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
    const page=await browser.newPage();
    const base=`http://127.0.0.1:${server.address().port}`;
    await page.goto(base);
    await page.getByText('Öffnen',{exact:true}).click();
    await page.locator('[data-assistant-input]').fill('Was macht Bims?');
    await page.locator('[data-assistant-submit]').click();
    await page.getByText('Bims verbessert die Wurzelbelüftung.').waitFor();
    assert.equal(requests[0].path,'/');
    assert.equal(await page.locator('[data-assistant-log] a').count(),2);
    // Browser speech is a controlled mock; native navigation is real.
    await page.evaluate(()=>document.querySelector('leaf-shop-assistant').startVoice(true));
    assert.equal(await page.evaluate(()=>document.querySelector('leaf-shop-assistant').voiceMode),true);
    await page.locator('[data-assistant-log] a').filter({hasText:'LED-Ratgeber'}).click();
    await page.waitForURL('**/blogs/leafers-nice2know-blog/led-tipps');
    await page.waitForFunction(()=>document.querySelector('leaf-shop-assistant').voiceMode===true);
    assert.equal(await page.locator('[data-assistant-dialog]').evaluate(el=>el.open),true);
    assert.equal(await page.locator('[data-assistant-log] a').count(),2);
    assert.equal(await page.evaluate(()=>document.querySelector('leaf-shop-assistant').history.length),2);
    assert.equal(await page.evaluate(()=>document.querySelector('[data-assistant-dialog]').contains(document.activeElement)),false);
    assert.equal(await page.evaluate(()=>window.browserSpeechStarts),1);
    await page.locator('[data-assistant-input]').fill('Und welches Substrat?');
    await page.locator('[data-assistant-submit]').click();
    await page.waitForFunction(()=>document.querySelector('leaf-shop-assistant').history.length===4 && !document.querySelector('[data-assistant-submit]').disabled);
    assert.equal(requests[1].path,'/blogs/leafers-nice2know-blog/led-tipps');
    assert.equal(requests[1].history[0].content,'Was macht Bims?');
    // Restart the fallback and issue an actual recognition event with a named prior link.
    await page.evaluate(()=>document.querySelector('leaf-shop-assistant').startVoice(true));
    await page.waitForFunction(()=>document.querySelector('leaf-shop-assistant').voiceActive===true);
    await page.evaluate(()=>{
      const a=document.querySelector('leaf-shop-assistant');
      const command=a.matchVoiceCommand('Öffne Bims');
      if(command?.destination!=='/products/bims') throw Error('named navigation not resolved');
      if(a.matchVoiceCommand('Zeig mir wie ich gieße')) throw Error('advice mistaken for navigation');
      if(a.resolveNamedNavigation('LED',[{label:'LED A',href:'/products/a'},{label:'LED B',href:'/products/b'}])) throw Error('ambiguous selection');
      if(a.voiceDestination('https://example.com/products/x')||a.voiceDestination('/checkout')) throw Error('unsafe destination');
      const event=new Event('result');Object.defineProperty(event,'results',{value:[Object.assign([{transcript:'Öffne Bims'}],{isFinal:true})]});a.recognition.dispatchEvent(event);
    });
    await page.waitForURL('**/products/bims');
    await page.waitForFunction(()=>document.querySelector('leaf-shop-assistant').voiceMode===true);
    assert.equal(await page.evaluate(()=>document.querySelector('leaf-shop-assistant').history.at(-2).content),'Öffne Bims');
    assert.equal(await page.evaluate(()=>document.querySelector('leaf-shop-assistant').history.at(-1).content),'Ich öffne die gewünschte Seite.');
    // Direct category/utility navigation, then separately opt out and navigate manually.
    await page.evaluate(()=>document.querySelector('leaf-shop-assistant').runBrowserVoiceCommand(document.querySelector('leaf-shop-assistant').matchVoiceCommand('Öffne den Raumplaner')));
    await page.waitForURL('**/collections/interieur-solutions');
    await page.waitForFunction(()=>document.querySelector('leaf-shop-assistant').voiceMode===true);
    // Unknown named product: retrieve candidates, then select only the unique matching label.
    await page.evaluate(()=>document.querySelector('leaf-shop-assistant').runBrowserVoiceCommand(document.querySelector('leaf-shop-assistant').matchVoiceCommand('Öffne SUNLiTE XL')));
    await page.waitForURL('**/products/sunlite-xl');
    await page.waitForFunction(()=>document.querySelector('leaf-shop-assistant').voiceMode===true);
    assert.equal(requests.at(-1).action,'knowledge_lookup');
    assert.equal(requests.at(-1).message,'sunlite xl');
    // Simulate unauthorized tool output: no current utterance, so no page change.
    const rejected=await page.evaluate(async()=>{
      const a=document.querySelector('leaf-shop-assistant');
      a.realtimeCalls=new Set();a.realtimeTurn=1;a.realtimeNavigationTarget='';
      const out=[];a.sendRealtime=e=>out.push(e);
      await a.realtimeLookup([{name:'navigate_storefront',call_id:'test',arguments:JSON.stringify({destination:'/collections/venso'})}],a.voiceEpoch);
      return out.find(e=>e.type==='conversation.item.create')?.item.output;
    });
    assert.equal(JSON.parse(rejected).ok,false);
    assert.equal(new URL(page.url()).pathname,'/products/sunlite-xl');
    await page.evaluate(()=>document.querySelector('leaf-shop-assistant').stopVoice());
    await page.locator('#product').click();
    await page.waitForURL('**/products/bims');
    await page.waitForFunction(()=>document.querySelector('leaf-shop-assistant').history.length===10);
    assert.notEqual(await page.evaluate(()=>document.querySelector('leaf-shop-assistant').voiceMode),true);
    assert.equal(await page.locator('[data-assistant-dialog]').evaluate(el=>el.open),true);
    console.log('PASS Chromium: named product voice navigation, Room Studio, dynamic knowledge lookup, rejected unsolicited realtime tool navigation, safe links, history, voice handoff, opt-out');
  } finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
