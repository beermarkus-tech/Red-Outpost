# Die ersten Tage: Raum, Strom, Luft, Eisen, Eis, Wasser, Beet, Ernte, Nacht, Antenne. Dazu Ausfälle und leere Vorräte
import os,json;exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'helfer.py')).read())
def ist(a,b,t):assert a==b,f'{t}: {a!r} statt {b!r}'
HILFE="""()=>{const g=__ro;g.S.storm.next=1e6;
g.hin=(x,z)=>{g.p.set(x,g.floor(x,z,99)[0],z);g.v.set(0,0,0);g.sim(.1)};
g.schau=o=>{const e=g.cam.position,dx=o.x-e.x,dy=o.y+.7-e.y,dz=o.z-e.z;g.yaw=Math.atan2(-dx,-dz);g.pitch=Math.atan2(dy,Math.hypot(dx,dz));g.sim(.1)};
g.nutze=o=>{g.hin(o.x+Math.sin(o.yaw)*1.5,o.z+Math.cos(o.yaw)*1.5);if(g.base.baseAt(o.x,o.z)){const b=g.S.bases[0];g.p.set(b.x,b.y,b.z);g.sim(.1)}g.schau(o);g.cool=0;g.cmd('act');return g.ui.open};
g.baue=(id,y,q=-.5)=>{const n=g.S.objs.length;if(!g.build)g.cmd('build');for(const s of document.querySelectorAll('#bitems button'))if(s.textContent===({floor:'Boden',wall:'Wand',door:'Tür',roof:'Dach',solar:'Solarfeld',battery:'Batterie',atm:'Luftwandler',ice:'Eisbohrer',water:'Wasseraufbereiter',beet:'Pflanzbeet',bed:'Bett',antenna:'Antenne',smelter:'Schmelzofen'})[id])s.click();g.yaw=y;g.pitch=q;g.sim(.1);const w=g.aim&&g.aim.why;g.cmd('act');g.cmd('build');g.sim(.5);return g.S.objs.length>n?g.S.objs[n]:w};
g.mitte=()=>{const b=g.S.bases[0];g.p.set(b.x,b.y,b.z);g.v.set(0,0,0);g.sim(.1)};
g.lauf=s=>{for(let i=0;i<s;i+=.25){g.S.o2=1;g.step(.05);g.step(.05);g.step(.05);g.step(.05);g.step(.05)}}}"""
p=page();p.evaluate("()=>{__ro.sim(.1);__ro.start();__ro.sim(24)}");p.evaluate(HILFE)
ist(p.evaluate("()=>[__ro.S.vorrat.wasser>15.9,__ro.S.vorrat.nahrung>11.9,__ro.S.qv]"),[True,True,2],'Startvorrat')
p.evaluate("()=>{const g=__ro;g.S.inv={stein:3,metall:2};g.hin(14,-14);g.sim(1);g.panelAct('craft','pick1');g.S.st.o2=1;g.sim(1.5)}");ist(p.evaluate("__ro.S.q"),4,'Auftrag Raum')
r=p.evaluate("""()=>{const g=__ro;g.S.inv={stein:900,metall:90,silikat:90,eisenerz:90,eisen:90,glas:90,oxit:9};g.baue('floor',.6,-.3);const b=g.S.bases[0];for(let a=0;a<4;a++){g.mitte();g.baue(a?'wall':'door',b.yaw+a*Math.PI/2,-.3)}g.mitte();g.baue('roof',b.yaw,.6);g.mitte();g.sim(1);return[g.room.sealed,g.room.air,g.S.q]}""");ist(r,[True,False,5],'Raum ohne Luft')
p.evaluate("()=>{const g=__ro,b=g.S.bases[0];g.hin(b.x+8,b.z);window.A=[g.baue('solar',-Math.PI/2),g.baue('battery',Math.PI)];g.sim(1)}");ist(p.evaluate("()=>[A.map(o=>o.type||o),__ro.S.q]"),[['solar','battery'],6],'Strom')
r=p.evaluate("()=>{const g=__ro,b=g.S.bases[0];g.mitte();window.L=g.baue('atm',b.yaw+Math.PI*.75);g.mitte();g.sim(2);return[L.type||L,L.on,g.room.air,g.S.q]}");ist(r,['atm',True,True,7],'Luftwandler')
ist(p.evaluate("()=>{const g=__ro;g.S.st.eisen=4;g.sim(1);return g.S.q}"),8,'Eisen')
r=p.evaluate("""async()=>{const g=__ro,b=g.S.bases[0];g.hin(b.x+8,b.z+6);const nein=g.baue('ice',0);const c=await import('./js/config.js');g.hin(c.ICE.x,c.ICE.z+2);window.E=g.baue('ice',0);g.lauf(130);const n=E.eis;g.S.inv={stein:9,metall:9,glas:9,eisen:9};g.cool=0;g.schau(E);g.cmd('act');g.sim(1);return[nein,E.type||E,n>=4,g.S.inv.eis>=4,g.S.q]}""");ist(r,['Nur auf dem hellen Eisfeld','ice',True,True,9],'Eis')
r=p.evaluate("""()=>{const g=__ro,b=g.S.bases[0];g.mitte();window.W=g.baue('water',b.yaw+Math.PI*1.25);const v=g.S.vorrat.wasser,o=g.nutze(W);g.panelAct('schmelzen',99,W);g.ui.close();g.lauf(40);return[W.type||W,o,W.eis,g.S.vorrat.wasser>v+7,g.S.q]}""");ist(r,['water','water',0,True,10],'Wasser')
r=p.evaluate("""()=>{const g=__ro,b=g.S.bases[0];g.mitte();window.B=g.baue('beet',b.yaw+Math.PI*1.75);if(!B.type)return B;const o=g.nutze(B);g.panelAct('waschen',0,B);g.panelAct('saeen','salat',B);g.ui.close();g.sim(1);return[o,B.boden,B.crop,g.S.q]}""");ist(r,['beet',1,'salat',11],'Beet')
p.evaluate("()=>{__ro.mitte();__ro.lauf(60)}");shot(p,'raum')
r=p.evaluate("()=>{const g=__ro;g.S.tod=.4;g.lauf(620);const z=g.zustand(B),n=g.S.vorrat.nahrung;g.nutze(B);g.panelAct('ernten',0,B);g.ui.close();g.sim(1);return[z,g.S.vorrat.nahrung-n>2.9,g.S.q]}");ist(r,['Salat reif',True,12],'Ernte')
# Nacht mit einem Solarfeld und einer Batterie, neues Beet läuft mit
r=p.evaluate("()=>{const g=__ro;g.nutze(B);g.panelAct('saeen','kartoffel',B);g.ui.close();const a=g.S.akku;while(g.S.q===12&&g.S.day<4)g.lauf(20);return[a,g.S.q,g.S.st.nacht]}");print('Ladung am Abend',round(r[0]));ist(r[1:],[13,1],'Nacht')
p.evaluate("()=>{__ro.save()}");s=json.loads(p.evaluate("()=>JSON.stringify(__ro.S)"))
# Metall: 20 Teile um die Kapsel, Eisenbarren springen beim Bauen und Herstellen ein
r=p.evaluate("""()=>{const g=__ro,alt=g.S.inv;let n=0;for(let x=-2;x<2;x++)for(let z=-2;z<2;z++)n+=g.scatter.chunk(x,z).items.filter(i=>i.kind==='metall').length;
const t=(inv,c)=>{g.S.inv={...inv};const k=g.can(c);if(k)g.pay(c);return[k,g.S.inv.eisen||0,g.S.inv.metall||0]};
const e=[n,t({eisen:1},{metall:2}),t({eisen:1,metall:1},{metall:2}),t({metall:3,eisen:1},{metall:2}),t({eisen:4},{eisen:4,metall:2}),t({eisen:5},{eisen:4,metall:2}),t({},{metall:1})];g.S.inv=alt;return e}""")
ist(r,[20,[True,0,0],[True,0,1],[True,1,1],[False,4,0],[True,0,0],[False,0,0]],'Metall und Barren')
# Ausfall: ohne Ladung bleibt nachts alles stehen, Sturm und Staub drücken die Leistung, Wischen hilft
r=p.evaluate("""()=>{const g=__ro;g.mitte();g.S.akku=0;g.S.tod=.9;g.sim(1);const aus=[L.on,g.room.air];g.S.tod=.5;g.S.o2=1;g.sim(1);const s=g.S.objs.find(o=>o.type==='solar');s.staub=.8;g.sim(1);const z=g.zustand(s);g.nutze(s);return[aus,L.on,z.includes('abwischen'),s.staub]}""");ist(r[:3],[[False,False],True,True],'Ausfall');assert r[3]<.01,r
r=p.evaluate("()=>{const g=__ro;g.hin(20,20);g.S.vorrat.wasser=g.S.vorrat.nahrung=0;g.S.o2=1;g.sim(100);return[g.S.hp,g.w]}");ist(r,[1,'Kein Wasser, du bist langsamer'],'Leere Vorräte')
# Schlafen: Station läuft weiter, Tag zählt genau einmal
r=p.evaluate("""()=>{const g=__ro,b=g.S.bases[0];Object.assign(g.S,{tod:.8,akku:700,o2:1});g.S.vorrat={wasser:10,nahrung:9};g.mitte();g.sim(1);const d=g.S.day,re=B.reif;g.sleep({x:b.x,y:b.y,z:b.z});return[d,re]}""");p.wait_for_timeout(2500)
q=p.evaluate("()=>[__ro.S.day,B.reif,__ro.S.vorrat.nahrung,L.on]");ist([q[0]-r[0],q[1]>r[1],q[2]<9,q[3]],[1,True,True,True],'Schlaf')
# Speichern und Laden
p.evaluate("s=>{__ro.noSave=true;localStorage.setItem('red-outpost-save',JSON.stringify(s))}",s);p.reload();p.wait_for_function('window.__ro')
ist(p.evaluate("()=>[__ro.S.q,__ro.S.objs.length,__ro.S.objs.find(o=>o.type==='beet').crop]"),[13,6,'kartoffel'],'Laden')
print('Stationstest bestanden');B.close();srv.shutdown()
