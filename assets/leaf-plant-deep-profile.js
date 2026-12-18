'use strict';
// Public storefront view only. No account data, prices or supplier terms.
function mountPlantDetails(root, dependencies) {
  const {request,document,URLClass,timeout,endpoint,publicKey}=dependencies;
  const handle=root.dataset.handle, id=root.dataset.productId;
  if(!/^alea-garden-[a-z0-9-]{1,130}$/.test(handle||'')||!/^\d{6,20}$/.test(id||''))return Promise.resolve(false);
  const target=root.querySelector('[data-leaf-plant-profile-content]');
  if(!target)return Promise.resolve(false);
  const lang=root.dataset.locale==='de'?'de':'en';
  const address=new URLClass(endpoint);
  address.searchParams.set('select','handle,profile:storefront_schema->plant_profile');
  address.searchParams.set('handle','eq.'+handle);
  address.searchParams.set('product_gid','eq.gid://shopify/Product/'+id);
  address.searchParams.set('limit','1');
  const txt=(value,limit)=>typeof value==='string'?value.trim().slice(0,limit):'';
  const link=(value)=>{
    try{
      const u=new URLClass(value);
      if(u.protocol==='https:' && !u.username && !u.password && !u.port &&
        ['www.rhs.org.uk','powo.science.kew.org','www.nparks.gov.sg'].includes(u.hostname)) return u.href;
    } catch { /* malformed or unsupported evidence source */ }
    return '';
  };
  return (async()=>{
    try {
      const response=await request(address.href,{credentials:'omit',headers:{apikey:publicKey},signal:timeout(5000)});
      if(!response.ok)return false;
      const rows=await response.json();
      const p=Array.isArray(rows)&&rows.length===1&&rows[0].handle===handle?rows[0].profile:null;
      if(p?.version!==1||p.published!==true||!p.locale?.[lang]||!Array.isArray(p.locale[lang].sections))return false;
      const fragments=document.createDocumentFragment(), details=p.locale[lang], links=new Set();
      let count=0;
      for(const row of details.sections.slice(0,8)){
        const title=txt(row?.title,120), body=txt(row?.text,1700);
        if(!title||!body)continue;
        const el=document.createElement('details'), summary=document.createElement('summary'), paragraph=document.createElement('p');
        el.className='product-seo-details__description';
        paragraph.className='product-seo-details__description-body rte';
        summary.textContent=title;paragraph.textContent=body;
        el.append(summary,paragraph);fragments.append(el);count++;
        if(Array.isArray(row.sources))row.sources.slice(0,6).map(link).filter(Boolean).forEach(s=>links.add(s));
      }
      if(!count)return false;
      if(links.size){
        const heading=document.createElement('p'), list=document.createElement('ul');
        heading.textContent=lang==='de'?'Fachquellen':'Expert sources';
        for(const href of [...links].slice(0,8)){
          const a=document.createElement('a'), li=document.createElement('li');
          a.href=href;a.textContent=new URLClass(href).hostname.replace(/^www\./,'');li.append(a);list.append(li);
        }
        fragments.append(heading,list);
      }
      const sectionTitle=(label)=>{
        const h=document.createElement('h4');h.textContent=label;fragments.append(h);
      };
      const recommendation=txt(details.recommendation,700);
      if(recommendation){
        sectionTitle(lang==='de'?'Konkrete Anbauempfehlung':'Practical growing recommendation');
        const p=document.createElement('p');p.textContent=recommendation;fragments.append(p);
      }
      const faq=Array.isArray(details.faq)?details.faq.slice(0,6).map(row=>[txt(row?.q,200),txt(row?.a,1100)]).filter(row=>row[0]&&row[1]):[];
      if(faq.length){
        sectionTitle(lang==='de'?'Häufige Fragen zu dieser Pflanze':'Frequently asked questions about this plant');
        for(const [q,a] of faq){
          const el=document.createElement('details'), summary=document.createElement('summary'), paragraph=document.createElement('p');
          el.className='product-seo-details__description';
          paragraph.className='product-seo-details__description-body rte';
          summary.textContent=q;paragraph.textContent=a;el.append(summary,paragraph);fragments.append(el);
        }
      }
      const allowedResources={
        article:/^(?:\/en)?\/blogs\/[a-z0-9-]+\/[a-z0-9-]+$/,
        guide:/^(?:\/en)?\/pages\/[a-z0-9-]+$/,
        product:/^(?:\/en)?\/products\/[a-z0-9-]+$/,
        overview:/^(?:\/en)?\/collections\/[a-z0-9-]+$/
      };
      const resources=Array.isArray(details.resources)?details.resources.slice(0,10):[];
      const asList=(kinds,label)=>{
        const seen=new Set(), list=document.createElement('ul');
        for(const row of resources){
          if(!row||!kinds.includes(row.kind)||typeof row.path!=='string'||row.path.length>220)continue;
          const path=row.path,name=txt(row.label,160);
          if(!name||!allowedResources[row.kind].test(path)||seen.has(path))continue;
          seen.add(path);const li=document.createElement('li'), a=document.createElement('a');
          a.href=path;a.textContent=name;li.append(a);list.append(li);
        }
        if(seen.size){sectionTitle(label);fragments.append(list);}
      };
      asList(['article','guide'],lang==='de'?'Passende Ratgeber':'Related guides');
      asList(['product','overview'],lang==='de'?'Optional passendes Zubehör':'Optional products and accessories');
      const note=txt(details.note,400);
      if(note){const text=document.createElement('p');text.textContent=note;fragments.append(text);}
      target.replaceChildren(fragments);root.hidden=false;return true;
    } catch {return false;}
  })();
}
if(typeof module!=='undefined') module.exports={mountPlantDetails};
if(typeof document!=='undefined'&&typeof window!=='undefined'&&typeof AbortSignal?.timeout==='function'){
 const mount=()=>{ for(const root of document.querySelectorAll('[data-leaf-plant-profile]')){
  if(root.dataset.profileStarted)continue;
  root.dataset.profileStarted='true';
  void mountPlantDetails(root,{request:window.fetch.bind(window),document,URLClass:URL,timeout:AbortSignal.timeout.bind(AbortSignal),endpoint:'https://vbqimcwaxcydegqlkkgw.supabase.co/rest/v1/storefront_product_content',publicKey:'sb_publishable_25iJ4M8n-lOcpAMwrcSADg_2sA96tCU'});
 } };
 mount();
}
