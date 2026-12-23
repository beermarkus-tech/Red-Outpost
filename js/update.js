// Neueste Version holen, Installieren und Build-Nummer anzeigen
import {NR} from './version.js';
const $=id=>document.getElementById(id),KEY='red-outpost-build';
let busy=false;
// Wartet, bis ein neuer Service Worker übernommen hat, höchstens 15 Sekunden
async function worker(){
  const r=await navigator.serviceWorker?.getRegistration();if(!r)return;await r.update();const w=r.installing||r.waiting;if(!w)return;
  await new Promise(ok=>{const f=()=>{if(w.state==='activated'||w.state==='redundant')ok()};w.addEventListener('statechange',f);f();setTimeout(ok,15000)});
}
export async function reload(out){
  if(busy)return;busy=true;out.textContent='Suche nach einer neuen Version …';
  try{
    // Die Abfrage mit Zeitstempel geht am Speicher vorbei und zeigt, ob das Netz da ist
    const r=await fetch(`js/version.js?t=${Date.now()}`,{cache:'no-store',signal:AbortSignal.timeout(10000)});const n=r.ok&&+(await r.text()).match(/NR=(\d+)/)?.[1];if(!n)throw 0;
    if(n!==NR)out.textContent=`Build ${n} wird geladen …`;
    await worker().catch(()=>{});try{sessionStorage.setItem(KEY,NR)}catch{}
    location.reload();
  }catch{busy=false;out.textContent=`Keine Verbindung. Du spielst weiter mit Build ${NR}.`}
}
export function initUpdate(){
  $('ver').textContent=`Build ${NR}`;$('bUpd').onclick=()=>reload($('news'));
  try{const old=sessionStorage.getItem(KEY);sessionStorage.removeItem(KEY);if(old)$('news').textContent=+old===NR?`Build ${NR} ist die neueste Version.`:`Neu geladen: Build ${old} → Build ${NR}.`}catch{}
  const b=$('bInst'),show=()=>b.classList.toggle('off',!window.roInstall);show();addEventListener('ro-install',show);
  b.onclick=async()=>{const e=window.roInstall;if(!e)return;window.roInstall=null;show();await e.prompt()};
  addEventListener('appinstalled',()=>{window.roInstall=null;show()});
}
