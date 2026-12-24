import {useEffect,useState} from 'react';
import type {Route} from './+types/pflanzregal-konfigurator';

export const meta: Route.MetaFunction = () => [
  {title:'3D-Pflanzregal planen & Pflanzenlicht berechnen | LEAFerservice'},
  {name:'description',content:'Plane dein Pflanzenregal mit individuellen Maßen, Regalebenen und LED-Beleuchtung. Berechne den DLI aus gemessenen PPFD-Werten kostenlos.'},
];
const initial={width:90,depth:40,height:180,levels:4,plants:3,lights:1,ppfd:0,hours:12};
type Plan=typeof initial;
const limits:Record<keyof Plan,[number,number]>={width:[40,200],depth:[20,100],height:[60,240],levels:[2,6],plants:[0,6],lights:[0,3],ppfd:[0,2000],hours:[0,24]};
const fields:[keyof Plan,string][]=[['width','Breite (cm)'],['depth','Tiefe (cm)'],['height','Höhe (cm)'],['levels','Regalebenen'],['plants','Pflanzen je Ebene'],['lights','LED-Leisten je Ebene'],['ppfd','Gemessener PPFD (µmol/m²/s)'],['hours','Lichtstunden pro Tag']];
function normalize(value:unknown):Plan{
 const p={...initial};
 if(value && typeof value==='object') for(const [key] of fields){
 const n=(value as Partial<Plan>)[key];
 if(typeof n==='number' && Number.isFinite(n)) p[key]=Math.max(limits[key][0],Math.min(limits[key][1],Math.round(n)));
 }
 return p;
}
export default function PlantShelf(){
 const [p,setP]=useState(initial);
 const [ready,setReady]=useState(false);
 const [angle,setAngle]=useState(25);
 useEffect(()=>{try{setP(normalize(JSON.parse(localStorage.getItem('leaf-shelf-v1')||'null')))}catch{/* storage optional */}setReady(true)},[]);
 useEffect(()=>{if(ready)try{localStorage.setItem('leaf-shelf-v1',JSON.stringify(p))}catch{/* storage optional */}},[p,ready]);
 const scale=Math.min(1.7,300/p.width,310/p.height);
 const w=p.width*scale,h=p.height*scale,d=p.depth*scale;
 const spacing=h/(p.levels-1);
 return <main style={{maxWidth:1100,margin:'auto',padding:24}}>
 <h1>3D-Pflanzregal-Konfigurator</h1>
 <p>Plane dein Indoor-Pflanzenregal mit LED-Pflanzenbeleuchtung. Maße und Ausstattung lassen sich kostenlos und ohne Konto anpassen.</p>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,300px),1fr))',gap:24}}>
 <section aria-label="Regal konfigurieren">
 {fields.map(([key,label])=><label key={key} style={{display:'block',marginBottom:12}}>{label}: <output>{p[key]}</output><input style={{display:'block',width:'100%'}} type="range" min={limits[key][0]} max={limits[key][1]} value={p[key]} onChange={e=>setP(old=>normalize({...old,[key]:Number(e.target.value)}))}/></label>)}
 <button type="button" onClick={()=>setP({...initial})}>Zurücksetzen</button>
 </section>
 <section aria-label="Regalvorschau">
 <div role="img" aria-label={`Räumliche Regalvorschau mit ${p.levels} Ebenen`} style={{height:440,overflow:'hidden',display:'grid',placeItems:'center',perspective:900,background:'#eef3ee',borderRadius:12}}>
 <div style={{position:'relative',width:w,height:h,transformStyle:'preserve-3d',transform:`rotateX(-12deg) rotateY(${angle}deg)`}}>
 {[-d/2,d/2].flatMap(z=>[0,w-5].map(x=><div key={z+':'+x} style={{position:'absolute',left:x,width:5,height:h,background:'#35483e',transform:`translateZ(${z}px)`}}/>))}
 {Array.from({length:p.levels},(_,i)=><div key={i} style={{position:'absolute',top:i*spacing,width:w,height:0,transformStyle:'preserve-3d'}}>
 <div style={{position:'absolute',width:w,height:d,background:'#a8b5a6',border:'2px solid #35483e',transform:'translateY(-50%) rotateX(90deg)'}}/>
 {i>0&&Array.from({length:p.plants},(_,j)=><div key={j} style={{position:'absolute',left:(j+.5)*w/p.plants, bottom:0,transform:'translateX(-50%)',fontSize:Math.min(32,spacing*.65)}}>🪴</div>)}
 {i<p.levels-1&&Array.from({length:p.lights},(_,j)=><div key={j} style={{position:'absolute',top:5,width:w,height:4,background:'#fff4b0',transform:`translateZ(${(j+1)*d/(p.lights+1)-d/2}px)`}}/>)}
 </div>)}
 </div></div>
 <label>Ansicht drehen <input type="range" min={-60} max={60} value={angle} onChange={e=>setAngle(Number(e.target.value))}/></label>
 <p>Abstand zwischen Ebenen: {(p.height/(p.levels-1)).toFixed(1)} cm</p>
 <p>Pflanzplätze: {(p.levels-1)*p.plants} · LED-Leisten: {(p.levels-1)*p.lights}</p>
 <p>DLI: {p.ppfd>0?(p.ppfd*p.hours*3600/1000000).toFixed(2)+' mol/m²/Tag':'Bitte gemessenen PPFD eingeben'}</p>
 <p>Die Vorschau ist schematisch. Traglast, elektrische Sicherheit und tatsächliche Lichtverteilung müssen separat geprüft werden.</p>
 </section></div>
 <h2>Wie beleuchte ich ein Pflanzenregal?</h2><p>Miss PPFD auf Blatthöhe und multipliziere den Wert mit der täglichen Beleuchtungsdauer in Sekunden. Teile durch eine Million, um den DLI zu erhalten. Der Lichtbedarf hängt von der Pflanzenart ab.</p>
 <p><a href="/search?q=Pflanzenlampe">LED-Pflanzenlampen entdecken</a> · <a href="/search?q=Pflanzgefäß">Pflanzgefäße entdecken</a> · <a href="/raumplaner-3d">Zum Room Studio</a></p>
 </main>;
}
