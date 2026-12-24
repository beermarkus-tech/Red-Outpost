// Versorgung der Station: Strom, Luftwandler, Eisbohrer, Wasser, Pflanzen und Vorräte
import {clamp} from './util.js';
import {DAY,POWER,SOLAR_KW,BAT_CAP,DUST_DAY,DUST_STORM,ICE_TIME,ICE_MAX,ICE_WATER,MELT_TIME,WATER_MAX,FOOD_MAX,EAT,CROPS} from './config.js';
// Sonnenstand 0..1, gleiche Kurve wie der Himmel
export const licht=tod=>clamp((Math.sin((tod-.25)*Math.PI*2)*.8+.1)/.9,0,1);
export const akkuMax=S=>S.objs.filter(o=>o.type==='battery').length*BAT_CAP;
export const solarKw=(S,sturm=0)=>S.objs.reduce((n,o)=>o.type==='solar'?n+SOLAR_KW*licht(S.tod)*(1-o.staub)*(1-.85*sturm):n,0);
export const waechst=o=>!!o.crop&&o.reif<1;
// Will das Gerät gerade Strom?
const will={atm:()=>true,beet:waechst,water:(o,S)=>o.eis>0&&S.vorrat.wasser<WATER_MAX,ice:o=>o.eis<ICE_MAX};
const ORDER=['atm','beet','water','ice']; // Bei Mangel fällt das Letzte zuerst aus
export const verbrauch=S=>S.objs.reduce((n,o)=>o.on?n+POWER[o.type]:n,0);
export const wasserProTag=S=>S.objs.some(o=>o.type==='water'&&!o.aus)?EAT.wasser/2:EAT.wasser;
// luft(o): steht das Beet in einem Raum mit Atemluft? Gibt Ereignisse zurück.
export function tick(S,dt,sturm,luft){
  const ev=[],hell=licht(S.tod)>0,war=S.objs.some(o=>o.type==='atm'&&o.on);
  let e=solarKw(S,sturm)*dt+S.akku;
  for(const o of S.objs)if(o.type==='solar')o.staub=Math.min(.8,o.staub+dt*(DUST_DAY/DAY+DUST_STORM*sturm));
  for(const t of ORDER)for(const o of S.objs)if(o.type===t){
    const n=POWER[t]*dt,w=will[t](o,S);o.on=w&&e>=n;o.aus=w&&!o.on;if(!o.on)continue;e-=n;
    if(t==='ice'){o.p+=dt/ICE_TIME;while(o.p>=1&&o.eis<ICE_MAX){o.p--;o.eis++}}
    if(t==='water'){o.p+=dt/MELT_TIME;while(o.p>=1&&o.eis>0){o.p--;o.eis--;S.vorrat.wasser=Math.min(WATER_MAX,S.vorrat.wasser+ICE_WATER);S.st.wasser+=ICE_WATER}}
    if(t==='beet'&&luft(o))o.reif=Math.min(1,o.reif+dt/(CROPS[o.crop].tage*DAY));
  }
  S.akku=Math.min(akkuMax(S),e);
  const an=S.objs.some(o=>o.type==='atm'&&o.on);if(war&&!an)ev.push('strom');
  // Hält der Luftwandler von Sonnenuntergang bis Sonnenaufgang durch? nt: 0 Tag, 1 läuft, 2 ausgefallen
  if(!hell){if(!S.nt)S.nt=1;if(!an)S.nt=2}else if(S.nt){if(S.nt===1&&S.objs.some(o=>o.type==='beet'&&o.boden))S.st.nacht++;S.nt=0}
  const V=S.vorrat;
  for(const [k,n] of[['wasser',wasserProTag(S)],['nahrung',EAT.nahrung]]){const a=V[k];V[k]=Math.max(0,a-n*dt/DAY);if(a>n&&V[k]<=n)ev.push(k+'1');if(a>0&&V[k]<=0)ev.push(k+'0')}
  return ev;
}
export const ernten=(S,o)=>{const n=Math.min(FOOD_MAX-S.vorrat.nahrung,CROPS[o.crop].n);S.vorrat.nahrung+=n;S.st.ernte++;o.crop='';o.reif=0;return Math.round(n)};
// Leere Vorräte machen langsamer, sie töten nicht
export const tempo=S=>1-(S.vorrat.wasser<=0?.2:0)-(S.vorrat.nahrung<=0?.15:0);
