/* Optional Google Maps 3D adapter. No network request until a visitor chooses the satellite view. */
let loadPromise;
function loadMaps(key, language) {
  if (globalThis.google?.maps?.importLibrary) return Promise.resolve(globalThis.google.maps);
  if (loadPromise) return loadPromise;
  if (typeof key !== 'string' || !key.trim()) return Promise.reject(new Error('Google Maps not configured'));
  loadPromise = new Promise((resolve,reject) => {
    const script = document.createElement('script');
    const callback = '__leafNatureGoogle3DReady';
    let timer;
    function cleanup() { clearTimeout(timer); delete globalThis[callback]; script.onerror = null; }
    function fail() { cleanup(); script.remove(); reject(new Error('Google Maps unavailable')); }
    globalThis[callback] = () => {
      if (!globalThis.google?.maps?.importLibrary) { fail(); return; }
      cleanup(); resolve(globalThis.google.maps);
    };
    const url = new URL('https://maps.googleapis.com/maps/api/js');
    url.search = new URLSearchParams({key:key.trim(),loading:'async',v:'weekly',callback,language:language==='en'?'en':'de',region:'DE',auth_referrer_policy:'origin'}).toString();
    script.src = url.href; script.async = true; script.onerror = fail;
    const nonce = document.querySelector('script[nonce]')?.nonce;
    if (nonce) script.nonce = nonce;
    timer = setTimeout(fail,15000);
    document.head.append(script);
  }).catch(error => { loadPromise = null; throw error; });
  return loadPromise;
}
export async function createNatureSatellite(container, options) {
  const {key, language, region, signal, onError, onReady} = options;
  if (!Number.isFinite(region?.lat) || Math.abs(region.lat)>90 || !Number.isFinite(region.lon) || Math.abs(region.lon)>180) throw new Error('Invalid map region');
  const maps = await loadMaps(key,language);
  if (signal?.aborted || !container.isConnected) return null;
  let timeout;
  const library = await Promise.race([maps.importLibrary('maps3d'),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error('3D library unavailable')),15000);})]).finally(()=>clearTimeout(timeout));
  if (signal?.aborted || !container.isConnected) return null;
  const {Map3DElement} = library;
  if (typeof Map3DElement !== 'function') throw new Error('3D maps unavailable');
  const center = {lat:region.lat,lng:region.lon,altitude:0};
  const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const map = new Map3DElement({center,range:reduce?180000:650000,tilt:35,heading:0,mode:'SATELLITE'});
  map.style.display='block'; map.style.width='100%'; map.style.height='min(52vh,440px)'; map.style.minHeight='280px';
  map.setAttribute('aria-label',language==='en'?'Satellite view of the representative region':'Satellitenansicht der repräsentativen Lernregion');
  let done=false;
  const dispose=()=>{clearTimeout(timer);map.stopCameraAnimation?.();map.remove();};
  const failure=()=>{if(done&&signal?.aborted)return;done=true;dispose();onError?.();};
  const timer=setTimeout(()=>{if(!done)failure();},25000);
  map.addEventListener('gmp-error',failure);
  map.addEventListener('gmp-steadystate',event=>{
    if (done || event.isSteady===false) return;
    done=true;clearTimeout(timer);onReady?.();
    if (!reduce && typeof map.flyCameraTo==='function') {
      try { map.flyCameraTo({endCamera:{center,range:180000,tilt:35,heading:0},durationMillis:2500}); } catch {}
    }
  });
  signal?.addEventListener('abort',dispose,{once:true});
  if (signal?.aborted) {dispose();return null;}
  container.replaceChildren(map);
  return map;
}
