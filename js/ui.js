// Anzeigen, Bauleiste und Fenster
import {NR} from './version.js';
import {solarKw,akkuMax,verbrauch,wasserProTag} from './station.js';
import {WASH,WATER_CROP,CROPS,ICE_MAX,WATER_MAX,EAT,LIFT_COST,ITEMS,RECIPES,BUILD,SMELT,SMELT_MAX,GEN_MAX,GEN_BURN,METALL_JE_EISEN,ersatz} from './config.js';
const $=id=>document.getElementById(id);
const I={bag:'<svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 0 1 12 0v11H6zM9 9V5a3 3 0 0 1 6 0v4M9 14h6v6H9z"/></svg>',build:'<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v9H4zM10 20v-6h4v6"/></svg>',menu:'<svg viewBox="0 0 24 24"><path d="M5 7h14M5 12h14M5 17h14"/></svg>',lamp:'<svg viewBox="0 0 24 24"><path d="M4 9h7l4-3v12l-4-3H4zM18 9l3-1M18 12h3M18 15l3 1"/></svg>',
  jump:'<svg viewBox="0 0 24 24"><path d="M12 19V6M6 12l6-6 6 6"/></svg>',pick:'<svg viewBox="0 0 24 24"><path d="M4 20 14 10M6 5c5-1 10 2 13 9M12 5l7 7"/></svg>',hand:'<svg viewBox="0 0 24 24"><path d="M7 13V6.500a1.500 1.500 0 0 1 3 0V11V4.500a1.500 1.500 0 0 1 3 0V11V5.500a1.500 1.500 0 0 1 3 0V13V9a1.500 1.500 0 0 1 3 0v6a6 6 0 0 1-6 6h-1c-3 0-4-2-6-5l-2-3c1-1.500 2-1 3 0z"/></svg>',ok:'<svg viewBox="0 0 24 24"><path d="m5 13 5 5L19 7"/></svg>'};
export const costHtml=(c,inv)=>Object.entries(c).map(([k,n])=>{
  const da=inv[k]||0,b=k==='metall'&&da<n?Math.ceil((n-da)/METALL_JE_EISEN):0,geht=b&&(inv.eisen||0)>=(c.eisen||0)+b;
  return`<span class="c${da<n&&!geht?' miss':''}">${ITEMS[k].n} ${Math.min(da,999)}/${n}${geht?` (dafür ${b} Eisenbarren)`:''}</span>`}).join('');
export class UI{
  constructor(g){this.g=g;this.open=null;this.foc=0;this.txt={};
    $('bBag').innerHTML=I.bag;$('bBuild').innerHTML=I.build;$('bMenu').innerHTML=I.menu;$('bLamp').innerHTML=I.lamp;$('bJump').innerHTML=I.jump;
    const tap=(id,f)=>$(id).addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();g.audio.ui();f()});
    tap('bBag',()=>g.cmd('bag'));tap('bBuild',()=>g.cmd('build'));tap('bMenu',()=>g.cmd('menu'));tap('bLamp',()=>g.cmd('lamp'));tap('bO2',()=>g.cmd('o2'));tap('bRot',()=>g.cmd('rot'));tap('bDemo',()=>g.cmd('demo'));tap('bDone',()=>g.cmd('build'));
    $('bJump').addEventListener('pointerdown',e=>{e.preventDefault();g.input.tJump=true});for(const v of['pointerup','pointercancel','pointerleave'])$('bJump').addEventListener(v,()=>g.input.tJump=false);
    // Nur schließen, wenn auch der Finger auf dem Hintergrund aufgesetzt hat
    $('panel').addEventListener('pointerdown',e=>this.bgDown=e.target===$('panel'));
    $('panel').addEventListener('click',e=>{if(e.target===$('panel')&&this.bgDown)this.close();this.bgDown=false});
    this.icon('hand');
    BUILD.forEach((b,i)=>{const n=document.createElement('button');n.textContent=b.n;n.onclick=()=>{g.audio.ui();g.selBuild(i)};$('bitems').append(n)});
  }
  t(id,v){if(this.txt[id]!==v){this.txt[id]=v;$(id).innerHTML=v}}
  icon(k){if(this.ic!==k){this.ic=k;$('bAct').innerHTML=I[k]}}
  toast(s,bad){const d=document.createElement('div');d.className='toast'+(bad?' bad':'');d.textContent=s;$('toasts').append(d);while($('toasts').children.length>5)$('toasts').firstChild.remove();setTimeout(()=>d.classList.add('out'),2400);setTimeout(()=>d.remove(),3000)}
  say(who,s,sec){$('radio').innerHTML=(who?`<b>${who}:</b> `:'')+s;$('radio').classList.add('on');clearTimeout(this.rt);this.rt=setTimeout(()=>$('radio').classList.remove('on'),(sec||Math.max(4,s.length*.075))*1000)}
  goal(t,d,fresh){if(fresh){$('goal').classList.remove('new');void $('goal').offsetWidth;$('goal').classList.add('new')}const h=`<small>Auftrag</small><b>${t}</b><p>${d}</p>`;if(this.gh!==h){this.gh=h;$('goal').innerHTML=h}}
  compass(yaw,marks){
    const w=$('compass').clientWidth,b=-yaw,px=w/2.4,out=[];const pos=a=>{let d=(a-b)%6.28318;if(d>Math.PI)d-=6.28318;if(d<-Math.PI)d+=6.28318;return d};
    [['N',0],['NO',.785],['O',1.571],['SO',2.356],['S',3.1416],['SW',-2.356],['W',-1.571],['NW',-.785]].forEach(([n,a])=>{const d=pos(a);if(Math.abs(d)<1.3&&!marks.some(m=>Math.abs(pos(m.a)-d)<.4))out.push(`<span style="left:${(w/2+d*px).toFixed(0)}px">${n}</span>`)});
    for(const m of marks){let d=pos(m.a);d=Math.max(-.74,Math.min(.74,d));out.push(`<span class="m ${m.c||''}" style="left:${(w/2+d*px).toFixed(0)}px">${m.n} ${m.d} m</span>`)}
    this.t('cstrip',out.join(''));
  }
  hud(s){
    $('o2').firstElementChild.nextElementSibling.firstElementChild.style.transform=`scaleX(${Math.max(0,s.o2)})`;this.t2('o2',s.o2t);$('o2').classList.toggle('low',s.o2<.2);
    $('hp').querySelector('i').style.transform=`scaleX(${s.hp})`;this.t('where',s.where);$('where').className=s.wc||'';
    this.t('bO2',`Luft<br>${s.ox}`);$('bO2').classList.toggle('none',!s.ox);$('bO2').classList.toggle('need',s.o2<.3&&s.ox>0);
    this.t('hint',s.hint||'');$('cross').classList.toggle('hot',!!s.hot);$('bAct').classList.toggle('hot',!!s.hot);$('hurt').style.opacity=s.hurt;$('bLamp').classList.toggle('on',s.lamp);
  }
  t2(id,v){if(this.txt[id+'b']!==v){this.txt[id+'b']=v;$(id).querySelector('b').textContent=v}}
  building(on,sel,demo,S,msg){
    $('bbar').classList.toggle('off',!on);$('hud').classList.toggle('building',on);$('bBuild').classList.toggle('on',on);if(!on)return;
    const d=BUILD[sel];this.t('binfo',demo?`<b>Abreißen</b> <span class="c">${msg||'Schau ein Bauteil an, du bekommst alles Material zurück.'}</span>`:`<b>${d.n}</b>${costHtml(d.cost,S.inv)}${msg?`<span class="c miss">${msg}</span>`:''}`);
    [...$('bitems').children].forEach((b,i)=>{b.className=(i===sel&&!demo?'sel ':'')+(ersatz(BUILD[i].cost,S.inv)<0?'no':'')});$('bDemo').classList.toggle('on',demo);
    if(this.ls!==sel){this.ls=sel;const c=$('bitems').children[sel],p=$('bitems');p.scrollTo({left:c.offsetLeft-p.offsetLeft-p.clientWidth/2+c.clientWidth/2,behavior:'smooth'})}
  }
  /* Fenster */
  show(kind,data){this.open=kind;this.data=data;this.bgDown=false;$('panel').classList.remove('off');this.render();$('pbox').scrollTop=0}
  close(){if(!this.open)return;this.open=null;$('panel').classList.add('off');this.g.onClose()}
  render(){
    const g=this.g,S=g.S,B=$('pbox'),k=this.open,o=this.data;if(!k)return;const scr=B.scrollTop;
    const inv=S.inv,has=Object.keys(ITEMS).filter(i=>inv[i]>0),head=t=>`<header><h2>${t}</h2><button class="btn" data-a="close">Schließen</button></header>`;
    const line=(i,n)=>`<div class="it"><i style="background:${ITEMS[i].c}"></i>${ITEMS[i].n}<b>${n}</b></div>`;
    const zahl=n=>n.toFixed(1).replace('.',','),tage=(n,v)=>{const t=n/v;return t<.05?'leer':t<1?'weniger als einen Tag':t<1.95?'gut einen Tag':`etwa ${Math.floor(t+.05)} Tage`},V=S.vorrat;
    const zeile=(c,t,w)=>`<div class="it"><i style="background:${c}"></i>${t}<b>${w}</b></div>`,vorrat=()=>zeile('#6fb7e0','Wasser',`${zahl(V.wasser)} l, ${tage(V.wasser,wasserProTag(S))}`)+zeile('#8fc45a','Nahrung',`${zahl(V.nahrung)} Rationen, ${tage(V.nahrung,EAT.nahrung)}`);
    let h='';
    if(k==='bag'){
      const rs=RECIPES.filter(r=>(!r.need||r.need(S))&&!(r.once&&r.once(S)));
      h=head('Rucksack')+`<div class="cols"><section><h3>${g.weight()} von ${g.cap()} belegt</h3>${has.map(i=>line(i,inv[i])).join('')||'<p>Noch leer. Heb lose Steine und Metallteile auf.</p>'}
      <h3 style="margin-top:22px">Ausrüstung</h3>${['Hände','Spitzhacke','Eisenspitzhacke'][S.tools.pick]}${S.tools.tank?', großer Tank':''}${S.tools.frame?', Tragegestell':''}
      <h3 style="margin-top:22px">Vorräte</h3>${vorrat()}</section>
      <section><h3>Herstellen</h3>${rs.map(r=>`<div class="rec"><div><b>${r.n}</b><p>${r.d}</p>${costHtml(r.cost,inv)}</div><button class="btn pri" data-a="craft" data-v="${r.id}" ${g.can(r.cost)?'':'disabled'}>Herstellen</button></div>`).join('')}</section></div>`;
    }else if(k==='gen'){
      const m=Math.floor((o.fuel*GEN_BURN-o.burn)/60);h=head('Sauerstofferzeuger')+`<p>Spaltet Oxit und füllt einen dichten Raum mit Luft.</p><div class="it"><i style="background:${ITEMS.oxit.c}"></i>Eingefüllt<b>${o.fuel} von ${GEN_MAX}</b></div><p style="margin:14px 0">${o.fuel?`Reicht noch etwa ${m} Minuten.`:'Leer. Ohne Oxit keine Luft.'}</p>
      <div class="row"><button class="btn pri" data-a="fuel" data-v="1" ${inv.oxit>0&&o.fuel<GEN_MAX?'':'disabled'}>1 Oxit einfüllen</button><button class="btn" data-a="fuel" data-v="99" ${inv.oxit>0&&o.fuel<GEN_MAX?'':'disabled'}>Alles (${inv.oxit||0})</button></div>`;
    }else if(k==='station'){
      const M=akkuMax(S),rein=solarKw(S,g.stormV),raus=verbrauch(S);
      h=head('Station')+`<h3>Strom</h3>${zeile('#ffd08a','Solarfelder liefern',zahl(rein)+' kW')}${zeile('#ff9a6a','Geräte brauchen',zahl(raus)+' kW')}${zeile('#5dffb0','Batterie',M?Math.round(S.akku/M*100)+' %':'keine')}
      <p style="margin:14px 0">Bei Mangel laufen zuerst Luft und Pflanzen weiter, Wasser und Bohrer warten. Staub auf den Solarfeldern kostet Leistung.</p><h3>Vorräte</h3>${vorrat()}`;
    }else if(k==='water'){
      h=head('Wasseraufbereiter')+`<p>Schmilzt Eis, filtert es und gewinnt gebrauchtes Wasser zurück. So brauchst du nur halb so viel.</p>${zeile(ITEMS.eis.c,'Eis eingelegt',`${o.eis} von ${ICE_MAX}`)}${zeile('#6fb7e0','Wasser im Tank',`${zahl(V.wasser)} von ${WATER_MAX} l`)}
      <p style="margin:14px 0">${o.aus?'Kein Strom.':o.eis?'Läuft weiter, während du unterwegs bist.':'Wartet auf Eis.'}</p><div class="row"><button class="btn pri" data-a="schmelzen" data-v="99" ${inv.eis>0&&o.eis<ICE_MAX?'':'disabled'}>Eis einlegen (${inv.eis||0})</button></div>`;
    }else if(k==='beet'){
      h=head('Pflanzbeet')+(!o.boden?`<p>Marsboden enthält giftige Salze. Wasch sie aus, bevor du etwas säst.</p><div class="rec"><div><b>Boden auswaschen</b><p>Braucht ${WASH} l Wasser, du hast ${zahl(V.wasser)} l</p></div><button class="btn pri" data-a="waschen" ${V.wasser>=WASH?'':'disabled'}>Auswaschen</button></div>`
      :!o.crop?`<p>Der Boden ist sauber. Angießen kostet ${WATER_CROP} l Wasser, du hast ${zahl(V.wasser)} l.</p>`+Object.entries(CROPS).map(([i,c])=>`<div class="rec"><div><b>${c.t}</b><p>${c.d}, ergibt ${c.n} Rationen</p></div><button class="btn pri" data-a="saeen" data-v="${i}" ${V.wasser>=WATER_CROP?'':'disabled'}>Säen</button></div>`).join('')
      :`<p>${o.reif>=1?'Reif. Zeit für die Ernte.':'Wächst mit Strom und Atemluft im Raum.'}</p><div class="rec"><div><b>${CROPS[o.crop].t}</b><p>${g.zustand(o)}</p></div><button class="btn pri" data-a="ernten" ${o.reif>=1?'':'disabled'}>Ernten</button></div>`)+`<h3 style="margin-top:22px">Vorräte</h3>${vorrat()}`;
    }else if(k==='smelter'){
      const outs=Object.entries(o.out).filter(e=>e[1]>0);h=head('Schmelzofen')+`<div class="cols"><section><h3>Einlegen</h3>${Object.keys(SMELT).map(i=>`<div class="rec"><div><b>${ITEMS[i].n}</b><p>wird zu ${ITEMS[SMELT[i]].n}, du hast ${inv[i]||0}</p></div><button class="btn" data-a="smelt" data-v="${i}" ${inv[i]>0&&o.q.length<SMELT_MAX?'':'disabled'}>Einlegen</button></div>`).join('')}</section>
      <section><h3>Im Ofen: ${o.q.length} von ${SMELT_MAX}</h3><p>${o.q.length?'Läuft weiter, während du unterwegs bist.':'Kalt.'}</p><h3 style="margin-top:20px">Fertig</h3>${outs.map(([i,n])=>line(i,n)).join('')||'<p>Noch nichts.</p>'}<div class="row"><button class="btn pri" data-a="takeout" ${outs.length?'':'disabled'}>Alles nehmen</button></div></section></div>`;
    }else if(k==='crate'){
      const c=Object.keys(ITEMS).filter(i=>o.inv[i]>0),bt=(a,i,n,t)=>`<div class="rec"><div><b>${ITEMS[i].n}</b><p>${n} Stück</p></div><button class="btn" data-a="${a}" data-v="${i}">${t}</button></div>`;
      h=head('Kiste')+`<div class="cols" style="grid-template-columns:1fr 1fr"><section><h3>Rucksack</h3>${has.map(i=>bt('store',i,inv[i],'Einlagern')).join('')||'<p>Leer.</p>'}</section><section><h3>In der Kiste</h3>${c.map(i=>bt('unstore',i,o.inv[i],'Nehmen')).join('')||'<p>Leer.</p>'}</section></div>`;
    }else if(k==='log'){h=head('Logbuch von I. Brandt')+`<div class="log"><p>Tag 212. Der Funk ist tot, die Paneele sind im Sturm gebrochen. Ich habe noch Luft für zwei Tage, wenn ich langsam atme.</p><p>Die Bohrung unter dem Krater hat keinen Fels getroffen. Der Kopf ist einfach durchgefallen, vierzig Meter ins Leere. Aus dem Loch kam warme Luft. Warme, <em>feuchte</em> Luft.</p><p>Ich lasse den Sender laufen. Wer das hört: Bau dir erst etwas auf, das bleibt. Dann komm nach unten. Ich gehe vor.</p></div>`;
    }else if(k==='log2'){h=head('Brandts zweites Logbuch')+`<div class="log"><p>Tag 214. Achtzehn Grad, alles tropft. Atmen kann man hier unten nicht, aber die Kristalle sind reines Oxit. Damit komme ich weiter, als ich dachte.</p><p>Im See steigen Blasen auf. Alle elf Sekunden, ganz gleichmäßig. Ich habe zwei Stunden mitgezählt. So etwas macht kein <em>Gestein</em>.</p><p>Unter dem Wasser geht es weiter. Das Seil ist fest, der Anzug hält. Wer das liest: Lass die Lampen brennen, damit ich zurückfinde.</p></div>`;
    }else if(k==='lift'){h=head('Brandts Aufzug')+`<p>Das Seil ist gerissen und die Steuerung durchgebrannt. Mit dem richtigen Material läuft er wieder.</p><div class="rec"><div><b>Aufzug reparieren</b>${costHtml(LIFT_COST,inv)}</div><button class="btn pri" data-a="lift" ${g.can(LIFT_COST)?'':'disabled'}>Reparieren</button></div>`;
    }else if(k==='menu'){const s=g.set;
      h=head('Pause')+`<p id="upd" role="status">Build ${NR}. „Neu laden“ speichert und holt die neueste Version.</p><label class="set"><span>Lautstärke</span><input type="range" data-s="vol" min="0" max="1" step=".05" value="${s.vol}"></label><label class="set"><span>Musik</span><input type="checkbox" data-s="music" ${s.music?'checked':''}></label><label class="set"><span>Blickgeschwindigkeit</span><input type="range" data-s="sens" min=".3" max="2.5" step=".1" value="${s.sens}"></label><label class="set"><span>Bildschärfe</span><input type="range" data-s="res" min=".5" max="1" step=".1" value="${s.res}"></label><label class="set"><span>Bildrate anzeigen</span><input type="checkbox" data-s="fps" ${s.fps?'checked':''}></label>
      <div class="row"><button class="btn" data-a="full">Vollbild</button><button class="btn" data-a="update">Neu laden</button><button class="btn" data-a="export">Spielstand sichern</button><button class="btn" data-a="import">Spielstand laden</button><button class="btn" data-a="new">Neues Spiel</button></div>
      <p style="color:var(--dim)">Controller: linker Stick laufen (drücken zum Rennen), rechter Stick umsehen, A springen, X benutzen, Y Rucksack, Steuerkreuz hoch bauen, links Luft, runter Lampe.<br>Tastatur: WASD, Umschalt, Leertaste, E, Q Luft, B bauen, I Rucksack, L Lampe.</p>`;
    }else if(k==='export'||k==='import'){h=head(k==='export'?'Spielstand sichern':'Spielstand laden')+`<p style="margin-bottom:12px">${k==='export'?'Kopiere diesen Text und heb ihn auf, zum Beispiel in einer Notiz.':'Füge hier einen gesicherten Text ein. Dein jetziger Stand wird ersetzt.'}</p><textarea id="stxt">${k==='export'?g.exportSave():''}</textarea><div class="row"><button class="btn pri" data-a="${k==='export'?'copy':'doimport'}">${k==='export'?'Kopieren':'Laden'}</button></div>`;
    }else if(k==='new'){h=head('Neues Spiel')+`<p>Deine Basis und dein ganzer Fortschritt werden gelöscht. Das lässt sich nicht rückgängig machen.</p><div class="row"><button class="btn" data-a="close">Behalten</button><button class="btn pri" data-a="donew">Löschen und neu landen</button></div>`}
    B.innerHTML=h;B.scrollTop=scr;
    B.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{g.audio.ui();b.dataset.a==='close'?this.close():g.panelAct(b.dataset.a,b.dataset.v,o)});
    B.querySelectorAll('[data-s]').forEach(b=>b.oninput=()=>g.setting(b.dataset.s,b.type==='checkbox'?b.checked:+b.value));
  }
  pad(e){
    const l=[...$('pbox').querySelectorAll('button:not(:disabled),input')];if(!l.length)return;let i=l.indexOf(document.activeElement);
    if(e==='close')return this.close();if(e==='ok'){if(i>=0){if(l[i].type==='checkbox')l[i].click();else l[i].click()}else{l[Math.min(1,l.length-1)].focus({focusVisible:true})}setTimeout(()=>{const n=[...$('pbox').querySelectorAll('button:not(:disabled),input')];if(this.open&&!n.includes(document.activeElement))n[Math.min(Math.max(i,0),n.length-1)]?.focus({focusVisible:true})});return}
    const el=l[i];if(el?.type==='range'&&(e==='left'||e==='right')){el.value=+el.value+(e==='right'?1:-1)*+el.step;el.oninput();return}
    i=i<0?Math.min(1,l.length-1):(i+(e==='down'||e==='right'?1:-1)+l.length)%l.length;l[i].focus({focusVisible:true});l[i].scrollIntoView({block:'nearest'});
  }
}
