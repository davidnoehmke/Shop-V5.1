(() => {
  'use strict';
  const root=document.querySelector('[data-venso-finder]');
  if(!root || root.dataset.ready) return;
  root.dataset.ready='true';
  const handles=["sunlite-7w-led-pflanzenlampe-mit-teleskopstab","venso-sunlite-xl-25w-led-pflanzenlampe","venso-grow-light-flexia-12w-pflanzenlampe-mit-klemme","venso-e27-pflanzenlampe-indoor-plants-7w-15w","venso-grow-light-winter-e27-pflanzenlampe-7w-15w","venso-grow-light-cultura-e27-pflanzenlampe-7w-15w","venso-plant-sun-7w-led-pflanzenlampe","venso-plant-sun-xl-20w-led-pflanzenlampe","venso-led-wall-spot-pflanzenleuchte-60-150-cm"];
  const q=s=>root.querySelector(s);
  const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
  const link=p=>{const a=el('a','Produktdetails ansehen');a.href=root.dataset.productPrefix.replace(/\/$/,'')+'/products/'+p.handle;return a;};
  const status=q('[data-v-status]'), cards=q('[data-v-cards]'), compare=q('[data-v-compare]'), count=q('[data-v-count]');
  const picks=new Set(), checks=new Map();
  const specs=[['Leistung','watts'],['Montage','mount'],['Fassung / Anschluss','socket'],['Spektrum','spectrum'],['PPFD (Referenz)','ppfd'],['Empfohlener Abstand','distance'],['Fläche','coverage'],['Einsatz','uses']];
  const value=(p,k)=>k==='watts'&&Number.isFinite(p[k])?p[k]+' W':typeof p[k]==='string'&&p[k].trim()?p[k]:'Keine Angabe – Produktseite prüfen';
  const card=(p,full=false)=>{
    const a=el('article');a.className='leaf-venso__card';
    if(!full&&typeof p.image==='string'&&/^https:\/\/(cdn\.shopify\.com|(?:www\.)?leaferservice\.com)\//i.test(p.image)){const img=el('img');img.src=p.image;img.alt=p.title;img.loading='lazy';img.decoding='async';a.append(img);}
    a.append(el('h4',p.title));if(typeof p.watts==='number'&&Number.isFinite(p.watts)&&p.watts>0)a.dataset.ratedPower=String(p.watts);
    if(full&&typeof p.watts==='number'&&Number.isFinite(p.watts)&&p.watts>0){const meter=el('meter');meter.min=0;meter.max=Math.max(...Array.from(cards.querySelectorAll('[data-rated-power]'),n=>Number(n.dataset.ratedPower)),p.watts);meter.value=p.watts;meter.setAttribute('aria-label','Elektrische Nennleistung '+p.watts+' Watt');a.append(el('p','Elektrische Nennleistung: '+p.watts+' W'),meter);}if(full){const dl=el('dl');specs.forEach(([label,k])=>dl.append(el('dt',label),el('dd',value(p,k))));a.append(dl);}else{a.append(el('p',value(p,'uses')));}
    a.append(link(p));return a;
  };
  function renderComparison(products){
    checks.forEach((c,h)=>{c.checked=picks.has(h);c.disabled=picks.size>=3&&!c.checked;});
    compare.replaceChildren(...products.filter(p=>picks.has(p.handle)).map(p=>card(p,true)));
    count.textContent=picks.size? picks.size+' von 3 LEDs ausgewählt.':'Wähle bis zu drei LEDs.';
  }
  const useGroups={small:[0,6,2,3],large:[1,7,3],shelf:[2,3],seed:[5],winter:[4],wall:[8]};
  const mountGroups={any:[0,1,2,3,4,5,6,7,8],stake:[0,1],clip:[2],socket:[3,4,5],ceiling:[8]};
  const daylight={bright:'Prüfe, welche Blätter tatsächlich Zusatzlicht brauchen.',mid:'Kontrolliere auch die vom Fenster abgewandten Blätter.',low:'Bei fast keinem Tageslicht reicht eine pauschale Empfehlung nicht: Lichtmenge am Blatt und Beleuchtungsdauer prüfen.'};
  const recommend=(products,use,mount)=>{const group=useGroups[use]||[], allowed=mountGroups[mount]||[];return group.filter(i=>allowed.includes(i)).map(i=>products.find(p=>p.handle===handles[i])).filter(Boolean).slice(0,3);};
  async function init(){
    root.setAttribute('aria-busy','true');
    try{
      const response=await fetch('https://vbqimcwaxcydegqlkkgw.supabase.co/functions/v1/venso-landing-catalog',{credentials:'omit',headers:{apikey:'sb_publishable_25iJ4M8n-lOcpAMwrcSADg_2sA96tCU'},signal:AbortSignal.timeout(15000)});
      if(!response.ok)throw Error('catalog');
      const data=await response.json();
      if(data.source!=='supabase'||data.version!==1||!Array.isArray(data.products)||data.products.length>handles.length||new Set(data.products.map(p=>p.handle)).size!==data.products.length||!data.products.every(p=>handles.includes(p.handle)&&typeof p.title==='string'&&p.title.trim()))throw Error('invalid');
      const products=handles.map(h=>data.products.find(p=>p.handle===h)).filter(Boolean);
      products.forEach(p=>{const a=card(p);const label=el('label');const c=el('input');c.type='checkbox';c.setAttribute('aria-label',p.title+' vergleichen');label.append(c,document.createTextNode(' Vergleichen'));a.append(label);checks.set(p.handle,c);c.addEventListener('change',()=>{if(c.checked&&picks.size<3)picks.add(p.handle);else picks.delete(p.handle);renderComparison(products);});cards.append(a);});
      const form=q('[data-v-quiz]'), result=q('[data-v-recommendations]'), message=q('[data-v-quiz-status]');
      form.addEventListener('submit',event=>{event.preventDefault();const answers=new FormData(form);const use=answers.get('use'),mount=answers.get('mount'),day=answers.get('day');const matches=recommend(products,use,mount);result.replaceChildren(...matches.map(p=>card(p)));message.textContent=(matches.length?'Passende Vorauswahl: '+matches.length+' Modelle. ':'Keine eindeutige Kombination im veröffentlichten Sortiment. Ändere die Montage oder prüfe die Produktdetails. ')+(daylight[day]||'');});
      form.addEventListener('reset',()=>{result.replaceChildren();message.textContent='';});
      status.textContent=products.length?products.length+' VENSO-Modelle für die Beratung verfügbar.':'Zurzeit stehen keine überprüften Modelle für den interaktiven Vergleich bereit.';
      q('[data-v-interactive]').hidden=false;
    }catch{status.textContent='Der dynamische Vergleich ist derzeit nicht verfügbar. Der statische Ratgeber auf dieser Seite und die VENSO-Kollektion bleiben verfügbar.';}
    finally{root.removeAttribute('aria-busy');}
  }
  init();
})();
