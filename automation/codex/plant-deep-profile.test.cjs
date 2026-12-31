const test=require('node:test');const assert=require('node:assert/strict');const {mountPlantDetails}=require('../../assets/leaf-plant-deep-profile.js');
class Element{constructor(tag){this.tag=tag;this.children=[];}append(...v){this.children.push(...v);}replaceChildren(...v){this.children=v;}}
const document={createElement:t=>new Element(t),createDocumentFragment:()=>new Element('fragment')};
const good=()=>({version:1,published:true,locale:{de:{sections:[{title:'Gießen',text:'Kein <script>Markup</script> ausführen.',sources:['https://www.rhs.org.uk/plants/hoya','javascript:alert(1)','https://example.net/private']}],note:'Orientierung'},en:{sections:[{title:'Watering',text:'Test English'}]}}});
function fixture(profile,locale='de',override={}){
 const area=new Element('area'), root={hidden:true,querySelector:()=>area,dataset:{handle:'alea-garden-hoya-serpens',productId:'15616041025921',locale,...override}};let called=false;
 const request=async(u,opt)=>{called=true;const x=new URL(u);assert.equal(x.searchParams.get('product_gid'),'eq.gid://shopify/Product/15616041025921');assert.equal(x.searchParams.get('handle'),'eq.alea-garden-hoya-serpens');assert.equal(x.searchParams.get('limit'),'1');assert.equal(opt.credentials,'omit');return {ok:true,json:async()=>[{handle:'alea-garden-hoya-serpens',profile}]};};
 return {root,area,gotRequest:()=>called,run:()=>mountPlantDetails(root,{request,document,URLClass:URL,timeout:()=>undefined,endpoint:'https://example.com/rest/v1/storefront_product_content',publicKey:'test-public'})};
}
test('German plain text and approved sources only',async()=>{const f=fixture(good());assert.equal(await f.run(),true);assert.equal(f.root.hidden,false);const nodes=f.area.children[0].children;assert.equal(nodes[0].children[1].textContent,'Kein <script>Markup</script> ausführen.');assert.equal(nodes[2].children.length,1);assert.match(nodes[2].children[0].children[0].href,/rhs\.org\.uk/);});
test('English locale',async()=>{const f=fixture(good(),'en');assert.equal(await f.run(),true);assert.equal(f.area.children[0].children[0].children[0].textContent,'Watering');});
test('private or unmatched data never replaces fallback',async()=>{const f=fixture({...good(),published:false});assert.equal(await f.run(),false);assert.equal(f.root.hidden,true);assert.equal(f.area.children.length,0);});
test('unknown slug never sent upstream',async()=>{const f=fixture(good(),'en',{handle:'other-product'});assert.equal(await f.run(),false);assert.equal(f.gotRequest(),false);});

test('adds answer accordion, one recommendation, and only allowed local resources',async()=>{
 const p=good(), d=p.locale.de;
 d.recommendation='Trieb locker führen.';
 d.faq=[{q:'Braucht sie einen Stab?',a:'Nur je nach Wuchs.'}];
 d.resources=[{kind:'article',path:'/blogs/ratgeber/substrat',label:'Substrat lesen'},
 {kind:'product',path:'/products/kokosstab',label:'Kokosstab'},
 {kind:'product',path:'//remote.example/products/x',label:'Extern'},
 {kind:'guide',path:'/checkout',label:'Checkout'},
 {kind:'product',path:'/pages/falscher-typ',label:'Falscher Typ'},
 {kind:'article',path:'/blogs/ratgeber/substrat',label:'Doppelt'}];
 const f=fixture(p);assert.equal(await f.run(),true);
 const nodes=f.area.children[0].children;
 const linkPaths=nodes.filter(n=>n.tag==='ul').flatMap(n=>n.children.map(e=>e.children[0].href));
 assert.deepEqual(linkPaths,['https://www.rhs.org.uk/plants/hoya','/blogs/ratgeber/substrat','/products/kokosstab']);
 assert.equal(nodes.filter(n=>n.tag==='details').length,2);
 assert.ok(nodes.some(n=>n.textContent==='Trieb locker führen.'));
});
