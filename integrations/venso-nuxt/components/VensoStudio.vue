<script setup lang="ts">
import { computed, ref, watch } from 'vue'
type Product = {handle:string;title:string;watts:number|null;mount:string;socket:string;spectrum:string;ppfd:string;distance:string;coverage:string;uses:string;image:string|null}
const props = defineProps<{products: Product[]; productPrefix?: string}>()
const use = ref('')
const mount = ref('')
const daylight = ref('')
const compared = ref<string[]>([])
const submitted = ref(false)
const useGroups: Record<string,string[]> = {
 small:['sunlite-7w','grow-light-flexia','e27-pflanzenlampe-indoor'],
 large:['sunlite-xl','e27-pflanzenlampe-indoor'],
 shelf:['grow-light-flexia','e27-pflanzenlampe-indoor'],
 seed:['grow-light-cultura'], winter:['grow-light-winter'], wall:['led-wall-spot']
}
const mountGroups: Record<string,string[]> = {stake:['sunlite-7w','sunlite-xl'],clip:['grow-light-flexia'],socket:['e27-pflanzenlampe-indoor','grow-light-winter','grow-light-cultura'],ceiling:['led-wall-spot']}
const validProducts = computed(() => props.products.filter(p=>/^[a-z0-9-]+$/.test(p.handle)&&!p.handle.includes('sun-mode-pro')))
const recommendations = computed(() => !submitted.value?[]:validProducts.value.filter(p=>(useGroups[use.value]||[]).some(a=>p.handle.includes(a))&&(mount.value==='any'||(mountGroups[mount.value]||[]).some(a=>p.handle.includes(a)))).slice(0,3))
const selection = computed(()=>compared.value.map(h=>validProducts.value.find(p=>p.handle===h)).filter((p):p is Product=>Boolean(p)))
const maxPower = computed(()=>Math.max(1,...selection.value.map(p=>p.watts||0)))
watch(validProducts,items=>{compared.value=compared.value.filter(h=>items.some(p=>p.handle===h))})
watch([use,mount,daylight],()=>{submitted.value=false})
function toggle(handle:string) { if(compared.value.includes(handle))compared.value=compared.value.filter(h=>h!==handle);else if(compared.value.length<3)compared.value=[...compared.value,handle] }
function productLink(p:Product){const prefix=props.productPrefix==='/en'?'/en':'';return prefix+'/products/'+p.handle}
function safeImage(p:Product){if(!p.image)return null;try{const u=new URL(p.image);return u.protocol==='https:'&&['cdn.shopify.com','leaferservice.com','www.leaferservice.com'].includes(u.hostname)&&!u.username&&!u.password?u.href:null}catch{return null}}
const specs: Array<{key:'mount'|'socket'|'spectrum'|'ppfd'|'distance'|'coverage';label:string}>=[{key:'mount',label:'Montage'},{key:'socket',label:'Anschluss'},{key:'spectrum',label:'Spektrum'},{key:'ppfd',label:'PPFD / Messabstand'},{key:'distance',label:'Empfohlener Abstand'},{key:'coverage',label:'Fläche'}]
</script>
<template>
 <section class="venso-studio" aria-labelledby="venso-studio-title">
  <header><p>VENSO · Pflanzenlicht</p><h2 id="venso-studio-title">Mehr Licht. Passend zu deinem Zuhause.</h2><p>Finde eine passende Leuchte und vergleiche die technischen Daten direkt miteinander.</p></header>
  <form @submit.prevent="submitted=true">
   <label>Was möchtest du beleuchten?<select v-model="use" required><option disabled value="">Auswählen</option><option value="small">Kleine Zimmerpflanze</option><option value="large">Große Zimmerpflanze</option><option value="shelf">Regal oder Schreibtisch</option><option value="seed">Anzucht und Kräuter</option><option value="winter">Überwinterung</option><option value="wall">Pflanzenwand</option></select></label>
   <label>Wie möchtest du montieren?<select v-model="mount" required><option disabled value="">Auswählen</option><option value="any">Noch offen</option><option value="stake">Teleskopstab</option><option value="clip">Klemme</option><option value="socket">E27-Fassung</option><option value="ceiling">Deckenmontage</option></select></label>
   <label>Wie hell ist der Standort?<select v-model="daylight" required><option disabled value="">Auswählen</option><option value="bright">Hell</option><option value="mid">Wenig Tageslicht</option><option value="low">Fast kein Tageslicht</option></select></label>
   <button type="submit">Passende Modelle finden</button>
  </form>
  <p v-if="submitted" role="status">{{ recommendations.length ? recommendations.length+' passende Modelle in der Vorauswahl.' : 'Keine eindeutige Kombination. Ändere die Montage oder den Einsatzbereich.' }} {{ daylight==='low'?'Bei wenig Tageslicht Lichtmenge am Blatt und Beleuchtungsdauer separat prüfen.':'' }}</p>
  <p v-if="!validProducts.length" role="status">Momentan sind keine überprüften Modelle für die Beratung verfügbar.</p>
  <div class="product-grid">
   <article v-for="p in submitted?recommendations:validProducts" :key="p.handle">
    <img v-if="safeImage(p)" :src="safeImage(p) || undefined" :alt="p.title" loading="lazy" decoding="async">
    <h3>{{ p.title }}</h3><p>{{ p.uses || 'Details auf der Produktseite' }}</p>
    <a :href="productLink(p)">Produktdetails</a>
    <button type="button" :aria-pressed="compared.includes(p.handle)" :disabled="compared.length>=3&&!compared.includes(p.handle)" @click="toggle(p.handle)">{{ compared.includes(p.handle)?'Aus Vergleich entfernen':'Vergleichen' }}</button>
   </article>
  </div>
  <h3>Dein Vergleich</h3><p role="status">{{ selection.length }} von 3 Modellen</p>
  <div class="product-grid comparison">
   <article v-for="p in selection" :key="p.handle"><h4>{{p.title}}</h4><p>Elektrische Nennleistung: {{ p.watts ? p.watts+' W' : 'Keine Angabe' }}</p><meter v-if="p.watts" :value="p.watts" :max="maxPower" min="0" :aria-label="p.title+' elektrische Nennleistung'"></meter>
    <dl><template v-for="spec in specs" :key="spec.key"><dt>{{spec.label}}</dt><dd>{{p[spec.key]||'Keine verifizierte Angabe'}}</dd></template></dl>
    <button type="button" @click="toggle(p.handle)">Entfernen</button>
   </article>
  </div>
  <p>Watt misst elektrische Leistung, nicht das Licht am Blatt. PPFD-Angaben nur bei gleichem Messabstand und vergleichbaren Messbedingungen vergleichen.</p>
 </section>
</template>
<style scoped>
.venso-studio{padding:clamp(18px,4vw,48px);background:#eff3ea;color:#193e30;border-radius:24px;line-height:1.55}.venso-studio header{max-width:680px;margin-bottom:24px}.venso-studio h2{font-size:clamp(1.8rem,4vw,3.3rem);line-height:1.08;letter-spacing:-.04em}.venso-studio form,.product-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:16px}.venso-studio form label{display:grid;gap:6px;align-content:start;font-weight:650}.venso-studio select,.venso-studio button{font:inherit;min-height:44px;padding:10px 14px;border:1px solid #67816c;border-radius:10px}.venso-studio select{background:#fff;color:#193e30}.venso-studio button{background:#244c3c;color:#fff;cursor:pointer}.venso-studio button:disabled{opacity:.5;cursor:not-allowed}.venso-studio :focus-visible{outline:3px solid #608b4e;outline-offset:3px}.venso-studio article{display:flex;flex-direction:column;gap:12px;padding:20px;margin-top:12px;background:#fff;border:1px solid #d5dfd1;border-radius:18px;min-width:0;overflow-wrap:anywhere;box-shadow:0 6px 20px #193e3010}.venso-studio article img{width:100%;aspect-ratio:4/3;object-fit:contain}.venso-studio article a{color:#244c3c;margin-top:auto}.venso-studio meter{width:100%;accent-color:#38634c}.venso-studio dt{font-weight:650}.venso-studio dd{margin:0 0 12px}@media(hover:hover) and (prefers-reduced-motion:no-preference){.venso-studio article{transition:transform .2s,box-shadow .2s}.venso-studio article:hover{transform:translateY(-3px);box-shadow:0 10px 24px #193e3020}} 
</style>
