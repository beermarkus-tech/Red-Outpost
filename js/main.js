// Red Outpost: Spielablauf
import * as THREE from '../vendor/three.min.js';
import {clamp,lerp,smooth,rng} from './util.js';
import {ICE,ICE_MAX,WASH,WATER_CROP,CROPS,START,CAP_O2,WRECK,DRILL,LIFT_COST,DAY,O2_TIME,OXIT_O2,CAP,CAP_BIG,GEN_MAX,GEN_BURN,SMELT_MAX,ITEMS,RECIPES,BUILD,METALL_JE_EISEN,ersatz} from './config.js';
import {Terrain,groundH,groundNormal} from './terrain.js';
import {Scatter,KINDS} from './scatter.js';
import {Sky} from './sky.js';
import {ladeTexturen} from './textures.js';
import {capsule,wreck,eisfeld,viewModel,rockDetail,CAPS} from './models.js';
import {Base} from './base.js';
import {Cave} from './cave.js';
import {tick,ernten,tempo,solarKw,akkuMax} from './station.js';
import {Input} from './input.js';
import {Audio} from './audio.js';
import {UI} from './ui.js';
import {reload,initUpdate} from './update.js';
const $=id=>document.getElementById(id),SAVE='red-outpost-save',SET='red-outpost-set';
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch{return false}},del(k){try{localStorage.removeItem(k)}catch{}}};
const fresh=()=>({v:1,tod:.315,day:1,time:0,p:[0,0,.35],yaw:0,pitch:0,o2:.75,hp:1,inv:{},tools:{pick:0,tank:false,frame:false},removed:[],hits:{},bases:[],objs:[],nid:1,bag:null,q:0,st:{o2:0,eisen:0,log:0,eis:0,wasser:0,ernte:0,nacht:0},cap:CAP_O2,akku:0,vorrat:{...START},nt:0,qv:2,storm:{next:620,left:0,len:0},landed:false,lamp:false,cave:{fixed:0,log:0}});
const valid=s=>s&&s.v===1&&Array.isArray(s.p)&&s.p.every(Number.isFinite)&&Array.isArray(s.bases)&&Array.isArray(s.objs)&&Array.isArray(s.removed)&&s.inv&&s.tools;
// Ergänzt fehlende Felder auch in Unterobjekten (tools, st, storm); Vorhandenes bleibt
const obj=o=>o&&typeof o==='object'&&!Array.isArray(o);
const fill=(d,s)=>{for(const k in d)if(obj(d[k])&&obj(s[k]))fill(d[k],s[k]);else if(s[k]==null)s[k]=d[k];return s};
// Sitzung 8 hat Aufträge in der Mitte eingefügt: alte Nummern umrechnen
const umstellen=s=>{if(!s.qv){if(s.q>=8)s.q+=6;else if(s.q>5)s.q=5;s.qv=2}return s};
const load=()=>{try{const s=JSON.parse(store.get(SAVE));return valid(s)?fill(fresh(),umstellen(s)):null}catch{return null}};

const hat=(g,t)=>g.S.objs.some(o=>o.type===t);
// Aufträge: done() prüft, text() zeigt den Stand
const GOALS=[
  {t:'Raus aus der Kapsel',d:()=>'Geh über die Rampe auf den Marsboden.',done:g=>Math.hypot(g.p.x,g.p.z)>4},
  {t:'Trümmer und Steine',d:g=>`Sammle lose Teile rund um die Kapsel.<br>Stein ${Math.min(3,g.S.inv.stein||0)}/3, Metallteil ${Math.min(2,g.S.inv.metall||0)}/2`,done:g=>(g.S.inv.stein||0)>=3&&(g.S.inv.metall||0)>=2||g.S.tools.pick>0,say:'Beim Aufprall sind Verkleidungsteile abgerissen. Sammle ein, was du findest.'},
  {t:'Dein erstes Werkzeug',d:()=>'Öffne den Rucksack und stelle eine Spitzhacke her.',done:g=>g.S.tools.pick>0,say:'Stein und Metall. Daraus wird eine Spitzhacke.'},
  {t:'Luft aus Gestein',d:()=>'Heb hellblaues Oxit auf und tippe auf „Luft“.',done:g=>g.S.st.o2>0,say:'Siehst du das hellblaue Gestein? Oxit. Dein Anzug kann den Sauerstoff herauslösen.'},
  {t:'Ein Dach über dem Kopf',d:g=>g.roomHint(),done:g=>g.S.bases.some(b=>Object.keys(b.cells).some(k=>g.sealedAt(b,k))),say:'Die Kapsel hat nur eine kleine Reserve. Du brauchst etwas, das bleibt. Bau dir einen dichten Raum.'},
  {t:'Strom für die Station',d:g=>!hat(g,'solar')?'Stell draußen ein Solarfeld auf. Silikat und Eisenerz findest du als Adern, der Rucksack zeigt dir, was du hast.':'Jetzt eine Batterie. Ohne sie steht nachts alles still.',done:g=>hat(g,'solar')&&hat(g,'battery'),say:'Dicht. Aber ohne Strom läuft hier nichts. Die Sonne ist schwächer als zu Hause, sie reicht trotzdem.'},
  {t:'Luft vom Mars',d:g=>hat(g,'atm')?(g.S.objs.some(o=>o.type==='atm'&&o.on)?'Geh in den Raum und warte, bis die Anzeige „Atemluft“ meldet.':'Der Luftwandler braucht Strom. Prüfe Solarfeld und Batterie.'):'Stell einen Luftwandler in deinen Raum.',done:g=>g.room?.air&&hat(g,'atm'),say:'Die Marsluft ist fast reines Kohlendioxid. Darin steckt Sauerstoff, man muss ihn nur herausholen.'},
  {t:'Feuer und Eisen',d:g=>g.S.objs.some(o=>o.type==='smelter')?`Baue dunkles Eisenerz ab und schmilz es.<br>Eisenbarren ${Math.min(4,g.S.st.eisen)}/4`:'Baue einen Schmelzofen.',done:g=>g.S.st.eisen>=4,say:'Helm ab. Du atmest Marsluft, sauber umgewandelt. Für alles Weitere brauchst du Eisen und Glas.'},
  {t:'Eis unter dem Staub',d:g=>hat(g,'ice')?`Hol das Eis aus dem Bohrer, sobald er etwas gefunden hat.<br>Eis ${Math.min(4,g.S.st.eis)}/4`:'Bau einen Eisbohrer auf das helle Feld bei der Kapsel. Er braucht 2 Eisenbarren und 1 Metallteil.',done:g=>g.S.st.eis>=4,mark:ICE,mn:'Eis',say:'Das Wasser aus der Kapsel reicht noch ein paar Tage. Siehst du das helle Feld? Dort liegt Eis dicht unter dem Staub.'},
  {t:'Wasser',d:g=>hat(g,'water')?`Leg das Eis in den Wasseraufbereiter.<br>Wasser ${Math.min(8,g.S.st.wasser)}/8 Liter`:'Stell einen Wasseraufbereiter in deinen Raum. Glas schmilzt du aus Silikat.',done:g=>g.S.st.wasser>=8,mark:ICE,mn:'Eis',say:'Schmutziges Eis, aber Eis. Jetzt muss Trinkwasser daraus werden.'},
  {t:'Grün auf Rot',d:g=>!hat(g,'beet')?'Bau ein Pflanzbeet in einen Raum mit Atemluft. Wird es eng, bau eine Zelle an.':'Wasch den Marsboden im Beet aus und säe etwas.',done:g=>g.S.objs.some(o=>o.type==='beet'&&o.crop),say:'Im Marsboden stecken giftige Salze. Mit Wasser lassen sie sich auswaschen, dann wächst darin etwas.'},
  {t:'Die erste Ernte',d:g=>{const o=g.S.objs.filter(o=>o.type==='beet'&&o.crop).sort((a,b)=>b.reif-a.reif)[0];return o?(o.reif>=1?'Die Pflanzen sind reif. Ernte sie.':`Noch ${Math.round(100-o.reif*100)} % bis zur Ernte. Bau solange aus: ein zweites Solarfeld oder ein Bett.`):'Säe etwas in dein Beet.'},done:g=>g.S.st.ernte>0,say:'Jetzt braucht es Strom, Luft und Geduld.'},
  {t:'Eine Nacht aus eigener Kraft',d:g=>'Der Luftwandler muss vom Abend bis zum Morgen durchlaufen. Wisch die Solarfelder ab, lade die Batterie und schlaf im Bett.',done:g=>g.S.st.nacht>0,say:'Frisch geerntet, auf dem Mars. Fehlt nur noch eine Nacht, in der alles von allein läuft.'},
  {t:'Ist da jemand?',d:()=>'Schmilz Silikat zu Glas und baue eine Antenne im Freien.',done:g=>g.S.objs.some(o=>o.type==='antenna'),say:'Die Station trägt sich selbst. Und auf dem Notkanal rauscht etwas. Mit einer Antenne könntest du es orten.'},
  {t:'Das fremde Signal',d:()=>'Folge der Markierung im Kompass. Nimm genug Oxit mit.',done:g=>g.S.st.log>0,mark:WRECK,say:'Das ist kein Echo. Da sendet jemand, keine fünfhundert Meter entfernt.'},
  {t:'Dein Außenposten',d:()=>'Bereite dich auf den Abstieg vor: Stell den großen Sauerstofftank her.',done:g=>g.S.tools.tank,say:'Warme Luft unter dem Krater. Darauf musst du dich vorbereiten.'},
  {t:'Die Bohrstelle',d:()=>'Folge der Markierung zum Krater. Nimm 4 Eisenbarren, 2 Metallteile und 1 Glas mit.',done:g=>Math.hypot(g.p.x-DRILL.x,g.p.z-DRILL.z)<14||g.S.cave.fixed,mark:DRILL,mn:'Bohrturm',say:'Mit dem großen Tank reicht die Luft. Brandts Bohrstelle liegt in einem Krater im Norden.'},
  {t:'Brandts Aufzug',d:()=>'Geh in die Kabine und repariere die Steuerung.',done:g=>g.S.cave.fixed,mark:DRILL,mn:'Bohrturm',say:'Der Aufzug hängt noch im Turm. Brandt muss ihn von unten zurückgeschickt haben.'},
  {t:'Vierzig Meter tiefer',d:()=>'Fahr mit dem Aufzug nach unten.',done:g=>g.deep&&!g.cave.ride,mark:DRILL,mn:'Bohrturm',say:'Strom ist da. Prüf deine Luft, bevor du fährst.'},
  {t:'Unter dem Krater',d:g=>g.deep?'Folge Brandts Lampen durch die Höhle. Schalte deine Helmlampe ein.':'Fahr mit dem Aufzug nach unten und such Brandts Lager.',done:g=>g.S.cave.log>0,cave:1,mark:DRILL,mn:'Bohrturm',say:'Achtzehn Grad, hohe Luftfeuchte, kein Sauerstoff. Den Helm lässt du besser auf.'},
  {t:'Kapitel geschafft',d:()=>'Der Mars gehört dir. Erkunde, baue aus, bleib am Leben.',done:()=>false,say:'Brandt ist weiter hinuntergegangen. Lass die Lampen brennen.'}
];

class Game{
  constructor(){
    this.set=Object.assign({vol:.8,music:true,sens:1,res:.8,fps:false},(()=>{try{return JSON.parse(store.get(SET))||{}}catch{return{}}})());
    const c=this.canvas=$('view');this.r=new THREE.WebGLRenderer({canvas:c,antialias:true,powerPreference:'high-performance'});
    this.r.toneMapping=THREE.ACESFilmicToneMapping;this.r.toneMappingExposure=1.02;this.r.shadowMap.enabled=true;this.r.shadowMap.type=THREE.PCFShadowMap;
    this.scene=new THREE.Scene();this.cam=new THREE.PerspectiveCamera(70,1,.07,1200);this.cam.rotation.order='YXZ';this.scene.add(this.cam);
    this.audio=new Audio(this.set);this.input=new Input(c,this.set);this.ui=new UI(this);
    this.sky=new Sky(this.scene);this.terrain=new Terrain(this.scene,Math.min(8,this.r.capabilities.getMaxAnisotropy()));
    rockDetail(this.terrain.grit);ladeTexturen(Math.min(4,this.r.capabilities.getMaxAnisotropy())).then(()=>{this.texDa=true},e=>console.warn('Texturen fehlen',e));this.capY=groundH(0,0)+.05;this.caps=capsule();this.scene.add(this.caps);this.caps.position.y=this.capY;
    this.wr=wreck();this.wr.position.set(WRECK.x,groundH(WRECK.x,WRECK.z),WRECK.z);this.eis=eisfeld(ICE,groundH);this.scene.add(this.wr,this.eis);this.cave=new Cave(this.scene);this.deep=false;this.dk=0;
    this.vm=viewModel();this.cam.add(this.vm);this.vm.visible=false;
    this.head=new THREE.SpotLight(0xfff0dc,0,38,.52,.6,1.3);this.head.position.set(.1,.14,-.75);this.cam.add(this.head,this.head.target);this.head.target.position.set(0,-.1,-2);
    this.p=new THREE.Vector3();this.v=new THREE.Vector3();this.wind=new THREE.Vector3(1.6,-.15,.7);this.fxInit();
    this.phase='title';this.t=0;this.build=false;this.sel=0;this.rot=0;this.demo=false;this.swing=0;this.cool=0;this.bob=0;this.inside=0;this.stormV=0;this.shake=0;this.dead=0;this.room=null;this.pr=1;this.ft=16;this.grow=0;this.prMax=9;
    const s=load();this.has=!!s;this.boot(s||fresh());
    if(s){$('bGo').textContent='Weiterspielen';$('bNew').classList.remove('off')}
    $('bGo').onclick=()=>this.start();$('bNew').onclick=()=>this.ui.show('new');$('skip').onclick=()=>{this.dT=DT-1.2};
    addEventListener('resize',()=>this.size());document.addEventListener('visibilitychange',()=>{if(document.hidden){this.save();this.audio.c?.suspend()}else{this.audio.c?.resume();this.lock()}});addEventListener('pagehide',()=>this.save());
    this.size();
  }
  boot(S){
    this.S=S;this.removed=new Set(S.removed);if(this.scatter){for(const k in this.scatter.mesh)for(const m of this.scatter.mesh[k]){this.scene.remove(m);m.dispose()}}
    if(this.base){this.scene.remove(this.base.g);this.base.lights.forEach(l=>this.scene.remove(l))}
    this.scatter=new Scatter(this.scene,this.removed);this.base=new Base(this.scene,S);
    this.p.set(...S.p);this.cave.boot(S,this.removed,this.scatter.mesh,this.p);this.hid=null;this.dk=this.cave.under(this.p)?1:0;this.v.set(0,0,0);this.yaw=S.yaw;this.pitch=S.pitch;this.door(S.landed?1:0);this.bagMesh();this.room=null;this.build=false;this.demo=false;this.tools();
  }
  size(){const w=innerWidth,h=innerHeight;this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.setPR(this.pr)}
  setPR(p){this.pr=p;this.r.setPixelRatio(Math.min(devicePixelRatio||1,2)*this.set.res*p);this.r.setSize(innerWidth,innerHeight,false)}
  async lock(){try{this.wl=await navigator.wakeLock?.request('screen')}catch{}}
  start(){
    this.audio.start();this.audio.vol();this.lock();
    if(matchMedia('(pointer:coarse)').matches&&!document.fullscreenElement)document.documentElement.requestFullscreen?.({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{});
    $('title').classList.add('gone');$('visor').classList.add('on');
    if(this.S.landed)this.play();else{this.phase='descent';this.dT=0;this.yaw=0;this.pitch=-.05;this.input.enabled=true;$('skip').classList.remove('off');this.said={}}
  }
  play(){this.phase='play';this.input.enabled=true;$('hud').classList.remove('off');$('skip').classList.add('off');this.vm.visible=true;this.showGoal(true)}
  showGoal(f){const g=GOALS[Math.min(this.S.q,GOALS.length-1)];this.ui.goal(g.t,g.d(this),f)}
  door(o){this.caps.userData.door.rotation.x=-o*(Math.PI/2+.18);this.doorO=o}
  tools(){const u=this.vm.userData;u.p1.visible=this.S.tools.pick===1;u.p2.visible=this.S.tools.pick===2}
  /* Inventar */
  weight(){let n=0;for(const k in this.S.inv)n+=this.S.inv[k];return n}
  cap(){return this.S.tools.frame?CAP_BIG:CAP}
  can(c){return ersatz(c,this.S.inv)>=0}
  pay(c){const v=this.S.inv,n=ersatz(c,v);if(n>0){v.eisen-=n;v.metall=(v.metall||0)+n*METALL_JE_EISEN}for(const k in c)v[k]=(v[k]||0)-c[k]}
  give(k,n,quiet){const f=Math.min(n,this.cap()-this.weight());if(f<=0){if(this.t-(this.fullT||-9)>2){this.ui.toast('Rucksack ist voll',1);this.audio.no();this.fullT=this.t}return 0}this.S.inv[k]=(this.S.inv[k]||0)+f;if(!quiet)this.ui.toast(`+${f} ${ITEMS[k].n}`);return f}
  /* Räume */
  sealedAt(b,k){const [i,j]=k.split(',').map(Number),c=Math.cos(b.yaw),s=Math.sin(b.yaw),r=this.base.room(b.x+i*3*c+j*3*s,b.z-i*3*s+j*3*c,b.y);return!!r?.sealed}
  roomHint(){const S=this.S,b=S.bases[0];if(!b)return'Tippe auf das Haus und setze einen Boden. Dann vier Seiten (eine davon mit Tür) und ein Dach. Felsen liefern viel Stein.';
    const n=Object.keys(b.cells).length,e=Object.values(b.edges);if(!e.includes('door'))return`Wände: ${e.length}/4. Vergiss die Tür nicht.`;if(e.length<4)return`Wände: ${e.length}/4`;return Object.keys(b.roofs).length<n?'Jetzt noch das Dach.':'Irgendwo ist noch eine Lücke. Geh hinein, unten steht, was fehlt.'}
  /* Speichern */
  save(){if(!this.S.landed||this.noSave)return;const S=this.S;S.p=[this.p.x,this.p.y,this.p.z];S.yaw=this.yaw;S.pitch=this.pitch;S.removed=[...this.removed];if(!store.set(SAVE,JSON.stringify(S))&&!this.sw){this.sw=1;this.ui.toast('Speichern nicht möglich',1)}}
  exportSave(){this.save();return btoa(unescape(encodeURIComponent(JSON.stringify(this.S))))}
  onClose(){this.input.reset();this.audio.vol();store.set(SET,JSON.stringify(this.set));if(this.phase==='play')this.save()}
  setting(k,v){this.set[k]=v;if(k==='res')this.setPR(this.pr);this.audio.vol()}

  /* Befehle aus Touch, Tastatur und Controller */
  cmd(c){
    if(this.phase!=='play'||this.dead)return;const S=this.S;
    if(c==='bag'||c==='menu'||c==='unlock'){if(this.build&&c==='unlock')return;this.setBuild(false);this.input.reset();document.exitPointerLock?.();this.ui.show(c==='bag'?'bag':'menu')}
    else if(c==='build')this.setBuild(!this.build);else if(c==='back')this.setBuild(false);
    else if(c==='lamp'){S.lamp=!S.lamp}
    else if(c==='o2')this.useO2();else if(c==='rot')this.rot+=Math.PI/4;else if(c==='demo'){if(this.build)this.demo=!this.demo}
    else if((c==='prev'||c==='next')&&this.build)this.selBuild((this.sel+(c==='next'?1:-1)+BUILD.length)%BUILD.length);
    else if(c==='act'){if(this.build)this.doBuild();else this.use(true)}
  }
  setBuild(o){if(this.build===o)return;if(o&&(this.deep||this.cave.ride)){this.ui.toast('Hier unten kannst du nicht bauen',1);this.audio.no();return}this.build=o;this.demo=false;this.base.showGhost(null);this.mark(null);this.ui.building(o,this.sel,this.demo,this.S,'')}
  selBuild(i){this.sel=i;this.demo=false}
  useO2(){const S=this.S;if(!(S.inv.oxit>0)){this.ui.toast('Kein Oxit im Rucksack',1);this.audio.no();return}if(S.o2>.97){this.ui.toast('Tank ist voll');return}S.inv.oxit--;S.o2=Math.min(1,S.o2+OXIT_O2/(S.tools.tank?1.75:1));S.st.o2++;this.audio.o2();this.ui.toast('Sauerstoff aufgefüllt')}
  doBuild(){
    if(this.demo){const r=this.rem;if(!r)return this.audio.no();const c=BUILD.find(b=>b.id===r.type).cost;
      if(r.t==='obj'){const o=r.o,ex={};if(o.inv)Object.assign(ex,o.inv);if(o.fuel)ex.oxit=o.fuel;if(o.eis)ex.eis=o.eis;if(o.out)for(const k in o.out)ex[k]=(ex[k]||0)+o.out[k];if(o.q)for(const k of o.q)ex[k]=(ex[k]||0)+1;const n=Object.values(ex).reduce((a,b)=>a+b,0);
        if(n){this.ui.toast('Erst leeren, dann abreißen',1);return this.audio.no()}}
      this.mark(null);this.base.remove(r);for(const k in c)this.S.inv[k]=(this.S.inv[k]||0)+c[k];this.rem=null;this.audio.brk();this.save();return}
    const a=this.aim,d=BUILD[this.sel];if(!a||a.none||!a.ok){this.audio.no();return}if(!this.can(d.cost)){this.ui.toast('Material fehlt',1);this.audio.no();return}
    this.pay(d.cost);this.base.place(a);this.audio.build();navigator.vibrate?.(18);this.puff(a.x,a.y+.2,a.z,5,1.1);this.save();
    if(d.id==='gen')this.ui.toast('Jetzt Oxit einfüllen');if(d.id==='beet')this.ui.toast('Jetzt Boden auswaschen');
  }
  mark(r){if(this.mk===r?.id)return;for(const [id,on] of[[this.mk,0],[r?.id,1]]){const m=id&&this.base.meshes.get(id);if(m)m.traverse(o=>{if(!o.isMesh)return;if(on){o.userData.m=o.material;o.material=this.redM||(this.redM=new THREE.MeshStandardMaterial({color:0xff6a55,emissive:0x661108}))}else if(o.userData.m)o.material=o.userData.m})}this.mk=r?.id}
  panelAct(a,v,o){
    const S=this.S,inv=S.inv;
    if(a==='craft'){const r=RECIPES.find(r=>r.id===v);if(!this.can(r.cost))return;this.pay(r.cost);if(v==='pick1')S.tools.pick=1;if(v==='pick2')S.tools.pick=2;if(v==='tank'){S.tools.tank=true;S.o2/=1.75}if(v==='frame')S.tools.frame=true;if(v==='metall')inv.metall=(inv.metall||0)+METALL_JE_EISEN;this.tools();this.audio.craft();this.ui.toast(r.n+' fertig')}
    if(a==='lift'){if(!this.can(LIFT_COST)||S.cave.fixed)return;this.pay(LIFT_COST);S.cave.fixed=1;this.audio.craft();this.ui.toast('Aufzug repariert');this.save();return this.ui.close()}
    if(a==='fuel'){const n=Math.min(+v,inv.oxit||0,GEN_MAX-o.fuel);o.fuel+=n;inv.oxit-=n;this.audio.o2()}
    if(a==='schmelzen'){const n=Math.min(+v,inv.eis||0,ICE_MAX-o.eis);o.eis+=n;inv.eis-=n;this.audio.pick()}
    if(a==='waschen'){if(o.boden||S.vorrat.wasser<WASH)return;S.vorrat.wasser-=WASH;o.boden=1;this.audio.o2()}
    if(a==='saeen'){if(o.crop||!o.boden||S.vorrat.wasser<WATER_CROP)return;S.vorrat.wasser-=WATER_CROP;o.crop=v;o.reif=0;this.audio.pick()}
    if(a==='ernten'){if(!o.crop||o.reif<1)return;const t=CROPS[o.crop].t;this.ui.toast(`${t} geerntet: +${ernten(S,o)} Rationen`);this.audio.craft()}
    if(a==='smelt'){const n=Math.min(inv[v]||0,SMELT_MAX-o.q.length);for(let i=0;i<n;i++)o.q.push(v);inv[v]-=n;this.audio.pick()}
    if(a==='takeout')for(const k in o.out){const n=this.give(k,o.out[k]);o.out[k]-=n}
    if(a==='store'){o.inv[v]=(o.inv[v]||0)+inv[v];inv[v]=0}if(a==='unstore'){o.inv[v]-=this.give(v,o.inv[v],1)}
    if(a==='full'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()}
    if(a==='export'||a==='import'||a==='new')return this.ui.show(a);
    if(a==='copy'){const t=$('stxt');t.select();navigator.clipboard?.writeText(t.value).then(()=>this.ui.toast('Kopiert')).catch(()=>document.execCommand('copy'));return}
    if(a==='doimport'){try{const s=JSON.parse(decodeURIComponent(escape(atob($('stxt').value.trim()))));if(!valid(s))throw 0;store.set(SAVE,JSON.stringify(s));this.noSave=true;location.reload()}catch{this.ui.toast('Der Text ist kein gültiger Spielstand',1)}return}
    if(a==='update'){this.save();reload($('upd'));return}
    if(a==='donew'){store.del(SAVE);this.noSave=true;location.reload();return}
    this.save();this.ui.render();
  }
  /* Was schaut man gerade an? */
  find(){
    const e=this.cam.position,cp=Math.cos(this.pitch),d=[-Math.sin(this.yaw)*cp,Math.sin(this.pitch),-Math.cos(this.yaw)*cp];let best=null,bs=1;
    const test=(x,y,z,r,o,ext=.3,reach=2.5)=>{const a=x-e.x,b=y-e.y,c=z-e.z,l=Math.hypot(a,b,c);if(l-r>reach)return;const pr=a*d[0]+b*d[1]+c*d[2];if(pr<0)return;const pe=Math.sqrt(Math.max(0,l*l-pr*pr));const s=pe/(r+ext);if(s<1&&s+l*.05<bs){bs=s+l*.05;best=o}};
    for(const it of this.deep?this.cave.near:this.scatter.near){if(Math.abs(it.x-e.x)>6||Math.abs(it.z-e.z)>6)continue;const K=KINDS[it.kind];test(it.x,it.y+it.s*.3,it.z,it.s*(K.loose?1:.95),{t:'n',it,K},K.loose?.38:.1,K.loose?2.7:1.9)}
    for(const o of this.S.objs)if(!['lamp','antenna'].includes(o.type))test(o.x,o.y+(o.type==='bed'?.4:.7),o.z,.55,{t:'o',o},.15);
    if(this.S.bag){const b=this.S.bag;test(b.x,b.y+.3,b.z,.35,{t:'b'},.3)}
    const T=this.wr.userData.term;test(WRECK.x+T[0],this.wr.position.y+T[1],WRECK.z+T[2],.5,{t:'l'},.3);
    const C=this.cave;if(!C.ride)test(C.x,C.cab+1.1,C.z-1.15,.3,{t:'d'},.25);if(this.deep)test(...C.logPos,.3,{t:'l2'},.3);
    return best;
  }
  use(tap){
    const f=this.tgt;if(!f||this.cool>0)return;const S=this.S;
    if(f.t==='n'&&f.K.loose){if(this.give(f.K.item,1)){this.take(f.it);this.audio.pick();navigator.vibrate?.(8)}this.cool=.26;this.tgt=null;return}
    if(f.t==='n'){if(!S.tools.pick){if(tap){this.ui.toast('Dafür brauchst du eine Spitzhacke',1);this.audio.no()}return}if(this.swing<=0){this.swing=1;this.hitDone=false}return}
    if(!tap)return;
    if(f.t==='o'){if(f.o.type==='bed')return this.sleep(f.o);
      if(f.o.type==='solar'){this.ui.toast(f.o.staub>.03?'Solarfeld sauber gewischt':'Das Solarfeld ist sauber');if(f.o.staub>.03){f.o.staub=0;this.audio.noise(.5,.12,1500,.7);this.puff(f.o.x,f.o.y+.8,f.o.z,4,.6);this.save()}return}
      if(f.o.type==='ice'){if(!f.o.eis){this.ui.toast(f.o.aus?'Dem Bohrer fehlt Strom':'Noch kein Eis, der Bohrer läuft');return}const n=this.give('eis',f.o.eis);f.o.eis-=n;S.st.eis+=n;if(n)this.audio.pick();this.save();return}
      if(f.o.type==='battery'||f.o.type==='atm'){this.input.reset();document.exitPointerLock?.();return this.ui.show('station')}this.input.reset();document.exitPointerLock?.();this.ui.show(f.o.type,f.o)}
    if(f.t==='l'){this.input.reset();document.exitPointerLock?.();S.st.log=1;this.ui.show('log')}
    if(f.t==='l2'){this.input.reset();document.exitPointerLock?.();S.cave.log=1;this.ui.show('log2')}
    if(f.t==='d'){if(!S.cave.fixed){this.input.reset();document.exitPointerLock?.();return this.ui.show('lift')}
      if(!this.cave.inCar(this.p,1.05)){this.ui.toast('Geh ganz in die Kabine');return}this.setBuild(false);this.cave.start(this.deep);this.audio.door();this.save()}
    if(f.t==='b'){const b=S.bag;for(const k in b.inv)b.inv[k]-=this.give(k,b.inv[k]);if(!Object.values(b.inv).some(n=>n>0)){S.bag=null;this.bagMesh()}this.audio.pick();this.save()}
  }
  take(it){(it.m?this.cave:this.scatter).remove(it)}
  strike(){
    const f=this.tgt;if(!f||f.t!=='n'||f.K.loose)return;const S=this.S,it=f.it,dmg=S.tools.pick,max=this.maxHp(it),hp=(S.hits[it.id]??max)-dmg;
    if(!this.give(f.K.item,f.K.per*Math.min(dmg,hp+dmg)))return;
    this.audio.hit();navigator.vibrate?.(22);this.shake=Math.max(this.shake,.12);
    const e=this.cam.position,a=it.x-e.x,b=it.y+it.s*.4-e.y,c=it.z-e.z,l=Math.hypot(a,b,c),k=(l-it.s*.85)/l;const col={boulder:0x8d6551,boulder2:0x7d5a4a,oxitader:0x9fe3ff,eisenader:0x8a5a50,silikatader:0xbfe6c8}[it.kind];
    this.debris(e.x+a*k,e.y+b*k,e.z+c*k,hp<=0?22:7,col);this.puff(e.x+a*k,e.y+b*k,e.z+c*k,hp<=0?5:1,hp<=0?1.2:.4);
    if(hp<=0){delete S.hits[it.id];this.take(it);this.audio.brk();this.tgt=null}else S.hits[it.id]=hp;
  }
  maxHp(it){return Math.max(2,Math.round(it.hp*Math.min(2.2,it.s)))}
  sleep(bed){
    const S=this.S;if(!this.room?.air){this.ui.toast('Schlafen geht nur mit Atemluft im Raum',1);return this.audio.no()}
    S.home=[bed.x,bed.y,bed.z];if(S.tod>.24&&S.tod<.72){this.ui.toast('Hier wachst du künftig auf. Schlafen kannst du ab dem Abend.');return}
    this.dead=1;$('fade').style.opacity=1;setTimeout(()=>{const n=((1.27-S.tod)%1)*DAY;const an=S.objs.some(o=>o.type==='atm'&&o.on);S.storm.left=0;let lang=0;
      for(let i=0;i<n;i+=2){S.tod+=2/DAY;if(S.tod>=1){S.tod-=1;S.day++}for(const e of tick(S,2,0,o=>this.beetLuft(o)))if(e==='strom')lang=1} // Station läuft weiter
      if(!an||lang)for(const o of S.objs)if(o.type==='gen'&&o.fuel>0)o.fuel=Math.max(1,Math.round(o.fuel-n/GEN_BURN));for(let i=0;i<n;i++)this.base.update(1,this.p,0,{objs:S.objs.filter(o=>o.type==='smelter'),bases:[]},k=>{if(k==='eisen')S.st.eisen++});
      S.tod=.27;S.hp=1;S.o2=1;S.storm.left=0;S.storm.next=Math.max(S.storm.next,240);this.save();$('fade').style.opacity=0;this.dead=0;this.ui.say('',`Tag ${S.day}. Die Sonne geht auf.${lang?' In der Nacht ist der Strom ausgegangen.':''}`)},1100)}
  faint(){
    const S=this.S;this.dead=1;this.setBuild(false);$('fade').style.opacity=1;this.input.reset();
    setTimeout(()=>{const inv={...(S.bag?.inv||{})};let n=0;for(const k in S.inv){inv[k]=(inv[k]||0)+S.inv[k];n+=S.inv[k]}
      if(n)S.bag={x:this.p.x,y:this.deep?this.cave.floorH(this.p.x,this.p.z):groundH(this.p.x,this.p.z),z:this.p.z,inv};S.inv={};this.bagMesh();
      if(S.home&&this.S.objs.some(o=>o.type==='bed'&&o.x===S.home[0]&&o.z===S.home[2]))this.p.set(S.home[0]+.9,S.home[1]+.1,S.home[2]);else this.p.set(0,this.capY+CAPS.floor,.35);
      this.cave.rest(this.p);this.v.set(0,0,0);S.hp=.7;S.o2=.7;S.cap=Math.max(S.cap,1);this.dead=0;$('fade').style.opacity=0;this.save();this.ui.say('Anzug','Notfallprotokoll hat dich zurückgebracht. Dein Rucksack liegt noch draußen, der Kompass zeigt ihn an.')},1400)}
  bagMesh(){if(this.bm)this.scene.remove(this.bm);this.bm=null;const b=this.S.bag;if(!b)return;const m=new THREE.Mesh(new THREE.BoxGeometry(.45,.55,.3),new THREE.MeshStandardMaterial({color:0xd9692b,roughness:.8}));m.position.set(b.x,b.y+.25,b.z);m.rotation.set(.2,.6,.1);m.castShadow=true;this.scene.add(m);this.bm=m}
  /* Splitter und Staubwolken */
  fxInit(){
    this.db=new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1),new THREE.MeshStandardMaterial({roughness:.9,flatShading:true}),90);this.db.frustumCulled=false;this.db.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(270).fill(1),3);this.scene.add(this.db);this.dp=Array.from({length:90},()=>({l:0,p:new THREE.Vector3(),v:new THREE.Vector3(),s:0}));this.di=0;
    const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff9');g.addColorStop(.5,'#fff3');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64);const tx=new THREE.CanvasTexture(c);
    this.pf=Array.from({length:44},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,color:0xb9764f,transparent:true,depthWrite:false,opacity:0}));s.visible=false;this.scene.add(s);return{s,l:0,v:new THREE.Vector3(),z:1}});this.pi=0;
  }
  debris(x,y,z,n,col){const c=new THREE.Color(col);for(let i=0;i<n;i++){const k=this.di++%90,d=this.dp[k];d.l=1+Math.random()*.8;d.s=.018+Math.random()*.035;d.p.set(x,y,z);d.v.set((Math.random()-.5)*3,1+Math.random()*2.6,(Math.random()-.5)*3);this.db.setColorAt(k,c)}this.db.instanceColor.needsUpdate=true}
  puff(x,y,z,n,s,spread=.6){for(let i=0;i<n;i++){const f=this.pf[this.pi++%44];f.l=f.m=1.1+Math.random()*1.4;f.z=s*(.7+Math.random()*.8);const a=Math.random()*6.28;f.v.set(Math.cos(a)*spread,.15+Math.random()*.4,Math.sin(a)*spread);f.s.position.set(x,y,z);f.s.visible=true}}
  fx(dt){
    const m=this._m||(this._m=new THREE.Matrix4()),q=this._q||(this._q=new THREE.Quaternion()),e=this._e||(this._e=new THREE.Euler()),s=this._s||(this._s=new THREE.Vector3());
    let any=false;this.dp.forEach((d,i)=>{if(d.l>0){any=true;d.l-=dt;d.v.y-=3.7*dt;d.p.addScaledVector(d.v,dt);const g=(this.deep?this.cave.floorH(d.p.x,d.p.z):groundH(d.p.x,d.p.z))+d.s;if(d.p.y<g){d.p.y=g;d.v.multiplyScalar(.4);d.v.y*=-.5}}m.compose(d.p,q.setFromEuler(e.set(d.l*9+i,d.l*7,i)),s.setScalar(d.l>0?d.s*Math.min(1,d.l*3):0));this.db.setMatrixAt(i,m)});if(any||this.dbA)this.db.instanceMatrix.needsUpdate=true;this.dbA=any;
    for(const f of this.pf)if(f.l>0){f.l-=dt;const k=1-f.l/f.m;f.s.position.addScaledVector(f.v,dt);f.v.multiplyScalar(1-dt*.9);f.s.scale.setScalar(f.z*(.5+k*2.2));f.s.material.opacity=Math.max(0,(1-k)*.55);f.s.material.color.copy(this.scene.fog.color).multiplyScalar(.95);if(f.l<=0)f.s.visible=false}
  }
  /* Bodenhöhe inklusive Kapsel, Rampe und Basisböden */
  floor(x,z,feet){
    const f=this.cave.floor(x,z,feet,this.deep);if(f)return f;
    let h=groundH(x,z),k=0;const b=this.base.floorH(x,z,feet);if(b>h){h=b;k=1}
    const d=Math.hypot(x,z),cy=this.capY+CAPS.floor;if(d<CAPS.r+.15&&feet>cy-.6&&cy>h){h=cy;k=1}
    else if(Math.abs(x)<.52&&z<-CAPS.r&&z>-CAPS.r-2.4){const r=cy+.05-(-CAPS.r-z)*.19;if(r>h&&feet>r-.6){h=r;k=1}}
    return[h,k];
  }
  collide(p){
    const r=.34;this.cave.collide(p,r,this.deep);if(!this.deep&&!this.cave.ride)this.base.collide(p,r,p.y);
    const d=Math.hypot(p.x,p.z);if(d<3.2&&p.y<this.capY+2.7){const a=Math.atan2(p.x,-p.z);
      for(let i=0;i<30;i++){const A=i/30*Math.PI*2;if(A<.3||A>Math.PI*2-.3)continue;const x=Math.sin(A)*1.86,z=-Math.cos(A)*1.86,dx=p.x-x,dz=p.z-z,l=Math.hypot(dx,dz);if(l<r+.13&&l>1e-4){p.x=x+dx/l*(r+.13);p.z=z+dz/l*(r+.13)}}
      const sx=p.x,sz=p.z-1.05,sl=Math.hypot(sx,sz);if(sl<r+.3&&sl>1e-4){p.x=sx/sl*(r+.3);p.z=1.05+sz/sl*(r+.3)}}
    for(const it of this.deep?this.cave.near:this.scatter.near){if(it.s<.42||KINDS[it.kind].loose)continue;const R=it.s*.82+r,dx=p.x-it.x,dz=p.z-it.z;if(Math.abs(dx)>R||Math.abs(dz)>R)continue;const l=Math.hypot(dx,dz);if(l<R&&l>1e-4&&p.y<it.y+it.s*.75){p.x=it.x+dx/l*R;p.z=it.z+dz/l*R}}
    if(Math.abs(p.x-WRECK.x)<12&&Math.abs(p.z-WRECK.z)<12)for(const [x,z,s] of this.wr.userData.solid){const X=WRECK.x+x,Z=WRECK.z+z,dx=p.x-X,dz=p.z-Z,l=Math.hypot(dx,dz);if(l<s+r&&l>1e-4){p.x=X+dx/l*(s+r);p.z=Z+dz/l*(s+r)}}
  }
  move(dt){
    const I=this.input,p=this.p,v=this.v,s=Math.sin(this.yaw),c=Math.cos(this.yaw);
    const sp=(I.run?5.4:3.1)*tempo(this.S),wx=(I.mx*c+I.my*s)*sp,wz=(-I.mx*s+I.my*c)*sp,k=1-Math.exp(-dt*(this.ground?11:1.6));
    v.x+=(wx-v.x)*k;v.z+=(wz-v.z)*k;
    if(I.jumpKey&&this.ground){v.y=3.35;this.ground=false;this.audio.step(this.onF===1)}
    v.y-=3.71*dt;
    const n=Math.max(1,Math.ceil(Math.hypot(v.x,v.z)*dt/.12));
    for(let i=0;i<n;i++){const ox=p.x,oz=p.z;p.x+=v.x*dt/n;p.z+=v.z*dt/n;this.collide(p);
      const g=this.floor(p.x,p.z,p.y)[0];if(g-p.y>.75){p.x=ox;p.z=oz} // zu hohe Kante
      else if(!this.floor(p.x,p.z,p.y)[1]){const N=groundNormal(p.x,p.z,this._n||(this._n=new THREE.Vector3()));if(N.y<.66&&p.y<g+.3){p.x+=N.x*dt/n*5;p.z+=N.z*dt/n*5;if(groundH(p.x,p.z)>groundH(ox,oz)){p.x=ox;p.z=oz}}}}
    p.y+=v.y*dt;const [g,k2]=this.floor(p.x,p.z,p.y+.02);const was=this.ground;
    if(p.y<=g||(was&&v.y<=0&&p.y-g<.32)){const imp=-v.y;if(g-p.y>.02&&was)this.stepY=(this.stepY||0)+Math.min(.7,g-p.y);p.y=g;if(!was&&imp>1.5){this.audio.step(k2===1);this.puff(p.x,p.y+.05,p.z,k2?0:3,.5);this.dip=Math.min(.16,imp*.04)}v.y=0;this.ground=true;this.onF=k2}else this.ground=false;
    this.stepY=Math.max(0,(this.stepY||0)*Math.exp(-dt*12));this.dip=(this.dip||0)*Math.exp(-dt*9);
    const spd=Math.hypot(v.x,v.z);this.mv=spd;if(this.ground&&spd>.4){const o=this.bob;this.bob+=dt*(1.15+spd*.36)*Math.PI;if(Math.floor(o/Math.PI)!==Math.floor(this.bob/Math.PI)){this.audio.step(k2===1);if(!k2&&I.run)this.puff(p.x,p.y+.05,p.z,1,.3)}}
  }
  descent(dt){
    this.dT+=dt;const u=clamp(this.dT/(DT-3),0,1),h=640*Math.pow(1-u,2.3),C=this.caps;const jet=u>.3&&u<1?smooth(.3,.5,u):0;
    C.position.y=this.capY+h;const sh=(u<1?.012+jet*.02+(1-u)*.012:0);C.rotation.z=Math.sin(this.t*1.7)*.02*(1-u);C.rotation.x=Math.sin(this.t*1.1+1)*.015*(1-u);
    C.userData.flame.visible=jet>0;C.userData.flame.scale.set(1,.8+Math.random()*.4,1);this.jet=jet*.5+(u<1?.14:0);
    const say=(k,at,s)=>{if(this.dT>at&&!this.said[k]&&this.dT<at+4){this.said[k]=1;this.audio.radio();this.ui.say('Orbiter',s,4.6)}};
    say(1,1,'Abkopplung bestätigt. Ab hier bist du auf dich gestellt.');say(2,7,'Der Hauptfallschirm klemmt. Bremstriebwerke übernehmen.');say(3,13.500,'Verlieren dich gleich hinter dem Horizont. Such nach Oxit. Viel Glück.');
    if(h<16&&u<1&&Math.random()<dt*28)this.puff((Math.random()-.5)*3,this.capY+.3,(Math.random()-.5)*3,1,3.2,6);
    if(u>=1&&!this.said.td){this.said.td=1;this.audio.thud();this.shake=1.3;navigator.vibrate?.([90,40,50]);this.puff(0,this.capY+.4,0,30,3.4,6)}
    if(u>=1){const o=smooth(DT-1.5,DT,this.dT);if(o>0&&!this.said.d){this.said.d=1;this.audio.door();this.audio.noise(1.2,.3,2600,.5,0,500)}this.door(o)}
    this.p.set(0,C.position.y+CAPS.floor,-.62);this.cshake=sh;
    if(this.dT>=DT){C.position.y=this.capY;C.rotation.set(0,0,0);this.door(1);this.jet=0;this.cshake=0;this.S.landed=true;this.p.y=this.capY+CAPS.floor;this.v.set(0,0,0);this.ground=true;this.play();this.save();this.audio.radio();this.ui.say('Anzug','Außendruck sechs Millibar. Sauerstoff wird knapp. Bewegung empfohlen.')}
  }
  beetLuft(o){return!!this.base.room(o.x,o.z,o.y)?.air}
  melde(e){
    const T={strom:'Der Strom reicht nicht, der Luftwandler steht still. Oxit im Sauerstofferzeuger hilft über die Nacht.',wasser1:'Das Wasser reicht noch einen Tag.',nahrung1:'Die Rationen reichen noch einen Tag.',wasser0:'Das Wasser ist aufgebraucht. Ohne Wasser wirst du langsamer.',nahrung0:'Die Rationen sind aufgebraucht. Ohne Essen wirst du langsamer.'},M=this.gem||(this.gem={});
    if(this.t-(M[e]??-1e3)<180)return;M[e]=this.t;this.audio.radio();this.ui.say('Anzug',T[e]);
  }
  survive(dt){
    const S=this.S,p=this.p;S.time+=dt;S.tod+=dt/DAY;if(S.tod>=1){S.tod-=1;S.day++}
    // Sturm
    const st=S.storm;if(st.left>0){st.left-=dt;if(st.left<=0){st.next=420+Math.random()*420;if(!this.deep)this.ui.say('Anzug','Der Sturm zieht ab.')}}else{const o=st.next;st.next-=dt;if(o>40&&st.next<=40&&!this.deep){this.audio.alarm();this.ui.say('Anzug','Staubfront nähert sich. Such dir einen Unterschlupf.')}if(st.next<=0){st.left=st.len=70+Math.random()*45}}
    this.sa=(this.sa||0)+dt;if(this.sa>=.25){const d=this.sa;this.sa=0;for(const e of tick(S,d,this.stormV,o=>this.beetLuft(o)))this.melde(e)}
    this.rt=(this.rt||0)-dt;if(this.rt<=0){this.rt=.2;this.room=this.base.room(p.x,p.z,p.y)}
    const R=this.room,inCap=Math.hypot(p.x,p.z)<CAPS.r+.1&&p.y>this.capY+.2,storm=this.stormV>.35&&!R?.covered&&!inCap&&!this.deep,big=S.tools.tank?1.75:1;
    this.inside+=((R?.sealed||inCap||this.deep?1:0)-this.inside)*Math.min(1,dt*2.5);
    let w='',wc='';
    if(R?.air){S.o2=Math.min(1,S.o2+dt/7);w='Atemluft';wc='good'}
    else if(inCap&&S.cap>0){const n=Math.min(1-S.o2,dt/9,S.cap);S.o2+=n;S.cap-=n;w=S.cap>.02?`Notreserve der Kapsel: ${Math.ceil(S.cap/CAP_O2*100)} %`:'Notreserve leer';wc='good'}
    else{S.o2-=dt/(O2_TIME*big)*(this.input.run&&this.mv>3.5?1.35:1)*(storm?1.3:1);
      if(R){if(R.sealed){w=R.objs.some(o=>o.type==='atm')?'Luftwandler ohne Strom':'Raum ist dicht, aber ohne Luft';wc='bad'}else if(Object.keys(R.base.edges).length){w='Undicht, es fehlt: '+[...new Set(R.holes)].join(' und ');wc='bad'}}
      else if(storm){w='Staubsturm, höherer Verbrauch';wc='bad'}else if(inCap)w='Notreserve leer';else if(this.deep)w='Warm und feucht, nicht atembar'}
    S.o2=Math.max(0,S.o2);if(S.o2<=0)S.hp-=dt/24;else S.hp=Math.min(1,S.hp+dt/70);
    if(S.o2<.2&&!R?.air){this.al=(this.al||0)-dt;if(this.al<=0){this.al=S.o2<.08?3:9;this.audio.alarm();if(!this.warn){this.warn=1;this.ui.say('Anzug',S.inv.oxit>0?'Sauerstoff kritisch. Oxit im Rucksack verfügbar.':'Sauerstoff kritisch. Such Oxit oder kehr um.')}}}else if(S.o2>.3)this.warn=0;
    if(S.hp<=0){S.hp=0;this.faint()}
    if(R?.air!==this.wasAir){if(R?.air)this.audio.o2();this.wasAir=R?.air}
    if(!w&&tempo(S)<1){w=S.vorrat.wasser<=0?'Kein Wasser, du bist langsamer':'Nichts zu essen, du bist langsamer';wc='bad'}
    this.w=w;this.wc=wc;
    this.gt=(this.gt||0)-dt;if(this.gt<=0){this.gt=.3;const g=GOALS[S.q];if(g&&g.done(this)&&S.q<GOALS.length-1){S.q++;this.audio.goal();const n=GOALS[S.q];this.showGoal(true);if(n.say)setTimeout(()=>{this.audio.radio();this.ui.say('Anzug',n.say)},900);this.save()}else this.showGoal()}
    this.sv=(this.sv||0)+dt;if(this.sv>15){this.sv=0;this.save()}
  }
  zustand(o){
    const S=this.S,p=n=>Math.round(n*100)+' %',lauf=o.on?'läuft':'kein Strom';
    if(o.type==='gen')return o.fuel?o.fuel+' Oxit':'leer';
    if(o.type==='solar')return`${(solarKw({tod:S.tod,objs:[o]},this.stormV)).toFixed(1).replace('.',',')} kW${o.staub>.1?`, Staub ${p(o.staub)}, abwischen`:''}`;
    if(o.type==='battery')return'Ladung '+p(S.akku/Math.max(1,akkuMax(S)));
    if(o.type==='atm')return lauf;
    if(o.type==='ice')return`${o.eis} Eis${o.eis<ICE_MAX?', '+lauf:', voll'}`;
    if(o.type==='water')return o.eis?`${o.eis} Eis, ${o.aus?'kein Strom':'schmilzt'}`:'leer';
    if(o.type==='beet')return!o.boden?'Boden auswaschen':!o.crop?'bereit zum Säen':o.reif>=1?CROPS[o.crop].t+' reif':`${CROPS[o.crop].t} ${p(o.reif)}${o.aus?', kein Strom':this.beetLuft(o)?'':', keine Luft'}`;
    return'';
  }
  hud(){
    const S=this.S,p=this.p,f=this.tgt;let hint='',ic='hand';
    if(this.build)ic='ok';
    else if(f){if(f.t==='n'){if(f.K.loose)hint=f.K.n+' aufheben';else{ic='pick';const m=this.maxHp(f.it),h=S.hits[f.it.id]??m;hint=S.tools.pick?`${f.K.n}<div class="hpb"><i style="width:${h/m*100}%"></i></div>`:`${f.K.n}<small>Spitzhacke nötig</small>`}}
      else if(f.t==='o')hint=BUILD.find(b=>b.id===f.o.type).n+`<small>${this.zustand(f.o)}</small>`;else hint=f.t==='b'?'Dein Rucksack':f.t==='d'?(S.cave.fixed?(this.deep?'Nach oben fahren':'Nach unten fahren'):'Aufzug<small>defekt</small>'):'Logbuch lesen'}
    this.ui.icon(ic);const sec=S.o2*O2_TIME*(S.tools.tank?1.75:1);
    this.ui.hud({o2:S.o2,o2t:Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0'),hp:S.hp,where:this.w||'',wc:this.wc,ox:S.inv.oxit||0,hint,hot:!!f&&!this.build,hurt:clamp((.55-S.hp)*1.8,0,.9),lamp:S.lamp});
    const M=[],mk=(n,x,z,c)=>{const d=Math.hypot(x-p.x,z-p.z);if(d>8)M.push({n,d:Math.round(d),a:Math.atan2(x-p.x,-(z-p.z)),c})},b=S.bases[0];
    const g=GOALS[S.q],bu=S.bag&&this.cave.under(S.bag),C=this.cave;
    if(this.deep){mk('Aufzug',C.x,C.z,'home');if(bu)mk('Rucksack',S.bag.x,S.bag.z,'bag');if(g?.cave)mk('Lager',C.camp.x,C.camp.z)}
    else{if(b)mk('Basis',b.x,b.z,'home');else mk('Kapsel',0,0,'home');if(S.bag)mk('Rucksack',bu?C.x:S.bag.x,bu?C.z:S.bag.z,'bag');if(g?.mark)mk(g.mn||'Signal',g.mark.x,g.mark.z)}
    this.ui.compass(this.yaw,M);
  }
  step(dt){ // ein Simulationsschritt
    this.t+=dt;const S=this.S,I=this.input;I.poll(dt,!!this.ui.open);const [ev,l]=I.take();
    if(this.ui.open){for(const e of ev)if(['ok','close','up','down','left','right'].includes(e))this.ui.pad(e);else if(e==='menu'||e==='bag'||e==='act'&&this.ui.open==='log')this.ui.close();return}
    if(this.phase==='title'){if(ev.includes('jump')||(I.padOn&&(navigator.getGamepads()[0]?.buttons[0]?.pressed)))this.start()}
    if(this.phase!=='title'&&!this.dead){this.yaw-=l[0];this.pitch=clamp(this.pitch-l[1],-1.45,1.45)}
    if(this.phase==='descent'){this.descent(dt);const L=this.base.lights[3];L.position.set(0,this.p.y+1.9,0);L.intensity=4.5}
    if(this.phase==='play'){
      for(const e of ev)this.cmd(e);if(this.ui.open)return;
      if(!this.dead){const r=this.cave.move(dt,this.p);if(r==='go')this.audio.noise(1.2,.2,300,.6);if(r==='end'){this.audio.door();this.save()}this.deep=this.cave.under(this.p);this.move(dt);this.survive(dt)}
      this.jet=this.cave.ride?.22:0;this.cshake=this.cave.ride?.007:0;
      this.base.extra=Math.hypot(this.p.x-DRILL.x,this.p.z-DRILL.z)<30?this.cave.carLight():null;
      if(this.base.update(dt,this.p,this.t,S,(k)=>{if(k==='eisen')S.st.eisen++},this.room?.sealed?this.room.objs:[]))this.audio.door();
      if(this.deep||this.cave.ride?.t>1.1)this.cave.light(this.base.lights,this.p,this.t);
      this.cool-=dt;this.camera(dt);this.tgt=this.build||this.dead?null:this.find();
      if(I.act&&!this.build&&!this.dead)this.use(false);
      if(this.swing>0){this.swing-=dt/(S.tools.pick>1?.5:.64);if(!this.hitDone&&this.swing<.56){this.hitDone=true;this.strike()}}
      if(this.build){if(this.demo){this.base.showGhost(null);this.rem=this.base.aimRemove(this.p,this.yaw);this.mark(this.rem);this.ui.building(true,this.sel,true,S,this.rem?BUILD.find(b=>b.id===this.rem.type).n:'')}
        else{this.mark(null);const a=this.aim=this.base.aim(BUILD[this.sel].id,this.p,this.yaw,this.pitch,this.rot);if(a&&!a.none)a.ok=a.ok;if(a&&a.ok&&!a.none&&['cell','obj'].includes(BUILD[this.sel].k)&&Math.hypot(a.x-DRILL.x,a.z-DRILL.z)<7){a.ok=false;a.why='Zu nah am Bohrturm'}this.base.showGhost(a);this.ui.building(true,this.sel,false,S,a?.why||'')}}
      this.hud();
    }else this.camera(dt);
    const st=S.storm,sv=st.left>0?smooth(0,14,st.len-st.left)*smooth(0,12,st.left):0;this.stormV+=(sv-this.stormV)*Math.min(1,dt);
    this.wind.set(1.6,-.12,.7).multiplyScalar(1+this.stormV*9);
    this.sky.update(this.phase==='title'?(this.has?S.tod:.3):S.tod,this.stormV,this.inside,this.cam.position,dt,this.t,this.wind);
    // Unter der Erde (ab geschlossener Kabinentür) ist die Oberfläche ausgeblendet
    const hid=this.phase==='play'&&(this.deep||this.cave.ride?.t>1.1);if(hid!==this.hid)this.surface(!hid);
    this.dk=this.phase==='play'?clamp(this.dk+(hid?dt:-dt)/1.5,0,1):0;this.cave.mood(this.sky,this.dk);this.cave.update(dt,this.t);
    this.scatter.update(this.cam.position.x,this.cam.position.z);this.fx(dt);
    this.head.intensity=S.lamp&&this.phase==='play'?26:0;this.wr.userData.beacon.material.color.setRGB(Math.sin(this.t*3)>.3?3:.15,Math.sin(this.t*3)>.3?.5:.02,.05);
    this.audio.update(dt,{storm:this.deep?0:this.stormV,inside:this.phase==='descent'?.7:this.inside,run:I.run&&this.mv>3,o2:S.o2,phase:this.phase,jet:this.jet,gen:this.room?.air,air:this.room?.air,day:this.sky.day});
  }
  surface(on){this.hid=!on;for(const o of[this.terrain.group,this.caps,this.wr,this.eis,this.base.g,this.sky.dome])o.visible=on;for(const k in this.scatter.mesh)for(const m of this.scatter.mesh[k])m.visible=on;this.cave.g.visible=!on}
  camera(dt){
    const c=this.cam,p=this.p;this.shake=Math.max(0,this.shake-dt*1.4);
    if(this.phase==='title'){const a=.9+this.t*.02;c.position.set(Math.sin(a)*13,this.capY+3.2,Math.cos(a)*13);c.lookAt(0,this.capY+3.4,0);c.rotateY(.3);return}
    const sh=(this.shake*.05+(this.cshake||0))*(1),r=()=>(Math.random()-.5)*sh,b=this.ground?Math.min(1,(this.mv||0)/3):0;
    c.position.set(p.x+Math.cos(this.yaw)*Math.cos(this.bob)*.022*b+r(),p.y+1.66-(this.stepY||0)-(this.dip||0)+Math.abs(Math.sin(this.bob))*.045*b+r(),p.z-Math.sin(this.yaw)*Math.cos(this.bob)*.022*b+r());
    c.rotation.set(this.pitch+r()*.4,this.yaw+r()*.4,Math.cos(this.bob)*.0025*b);
    const V=this.vm,s=this.swing>0?1-this.swing:0,w=s<.3?smooth(0,.3,s)*.55:lerp(.55,-1.15,smooth(.3,.46,s))*(1-smooth(.55,1,s));
    V.position.set(.27+Math.cos(this.bob)*.008*b-(s?.05*Math.sin(s*Math.PI):0),-.27-Math.abs(Math.sin(this.bob))*.01*b-(this.dip||0)*.4+Math.sin(this.t*1.3)*.002,-.4-(s>.3?.05*Math.sin(s*Math.PI):0));V.scale.setScalar(.47);
    V.rotation.set((this.S.tools.pick?-.25:.3)+w,.2,-.06);V.visible=this.phase==='play'&&!this.build;
  }
  frame(now){
    requestAnimationFrame(n=>this.frame(n));const el=now-(this.lastF||now-16);if(el<14.5)return;this.lastF=now;
    this.terrain.update(this.cam.position.x,this.cam.position.z,this.phase==='title'?14:3);
    this.step(Math.min(.05,el/1000));if(!this.ui.open||this.dirty!==false){this.r.render(this.scene,this.cam)}
    // Auflösung an die Leistung des Geräts anpassen
    if(!this.ui.open&&el<200){this.ft+=(el-this.ft)*.04;this.grow+=el;if(this.ft>20.5&&this.grow>1200&&this.pr>.5){this.prMax=this.pr*.97;this.setPR(this.pr*.9);this.grow=0;this.ft=17}else if(this.ft<17.6&&this.grow>7000&&this.pr<Math.min(1.25,this.prMax)){this.setPR(Math.min(1.25,this.pr*1.06));this.grow=0}}
    if(this.set.fps){this.fn=(this.fn||0)+1;if(now-(this.fl||0)>1000){$('goal').dataset.f=this.fn;this.ui.toast(`${this.fn} Bilder/s, ${this.r.domElement.width}×${this.r.domElement.height}`);this.fn=0;this.fl=now}}
  }
}
const DT=23;
try{
  const g=new Game();const dbg=new URLSearchParams(location.search).has('debug');if(dbg)window.__ro=g;
  if(!dbg||!location.search.includes('halt'))requestAnimationFrame(n=>g.frame(n));
  initUpdate();
  if('serviceWorker'in navigator&&!dbg)navigator.serviceWorker.register('sw.js').catch(()=>{});
}catch(e){console.error(e);$('title').querySelector('p').textContent='Das Spiel konnte die 3D-Grafik nicht starten. Bitte öffne es in Chrome.';$('bGo').remove()}
