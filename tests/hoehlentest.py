# Höhlen-Kapitel: alter Spielstand, Weg zum Turm, Aufzug, Höhle zu Fuß, Logbuch, Rückweg, Ohnmacht, Speichern
import os,json;exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'helfer.py')).read())
WEG="""g.geh=(pts,max=120)=>{const C=g.cave;for(const [x,z] of pts){let t=0;for(;t<max;t+=1/30){const dx=C.x+x-g.p.x,dz=C.z+z-g.p.z;if(Math.hypot(dx,dz)<.5)break;g.yaw=Math.atan2(-dx,-dz);g.input.poll=()=>{g.input.mx=0;g.input.my=-1;g.input.run=true};g.step(1/30)}g.input.poll=()=>{g.input.mx=g.input.my=0};if(t>=max)return 'haengt vor '+x+','+z+' bei '+(g.p.x-C.x).toFixed(1)+','+(g.p.z-C.z).toFixed(1)}g.sim(.6);return 'ok'};
g.schau=(P)=>{const e=g.cam.position,dx=P[0]-e.x,dy=P[1]-e.y,dz=P[2]-e.z;g.yaw=Math.atan2(-dx,-dz);g.pitch=Math.atan2(dy,Math.hypot(dx,dz));g.sim(.3)};
g.fahr=()=>{const C=g.cave;g.schau([C.x,C.cab+1.1,C.z-1.15]);g.cmd('act');const r=!!C.ride;g.sim(16.5);return r}"""
def laden(p,s):
    p.evaluate("s=>{__ro.noSave=true;localStorage.setItem('red-outpost-save',JSON.stringify(s))}",s);p.reload();p.wait_for_function('window.__ro')
    p.evaluate("()=>{const g=__ro;g.sim=(s,d=1/30)=>{for(let i=0;i<s/d;i++)g.step(d)};"+WEG+";g.sim(.1);g.start();g.sim(.3)}")
def ist(a,b,t):assert a==b,f'{t}: {a!r} statt {b!r}'
p=page()
# Alter Spielstand vor dem Höhlen-Kapitel: Feld cave fehlt, letzter alter Auftrag
alt=json.loads(p.evaluate("()=>{__ro.sim(.1);__ro.start();__ro.sim(24);__ro.save();return JSON.stringify(__ro.S)}"))
[alt.pop(k) for k in('cave','qv','vorrat','akku','nt')];alt.update(q=9,p=[-85,0,-400],inv={'eisen':4,'metall':2,'glas':1,'oxit':5},o2=1);alt['tools']={'pick':1,'tank':True,'frame':False};alt['st']['log']=1
alt['p'][1]=p.evaluate("()=>__ro.floor(-85,-400,99)[0]")
laden(p,alt);ist(p.evaluate("__ro.S.inv.eisen"),4,'Inventar');ist(p.evaluate("()=>{__ro.sim(1);return __ro.S.q}"),16,'Auftrag nach dem Laden')
ist(p.evaluate("()=>__ro.geh([[0,6],[0,.2]])"),'ok','Weg in die Kabine')
ist(p.evaluate("()=>{const g=__ro,C=g.cave;g.schau([C.x,C.cab+1.1,C.z-1.15]);g.cmd('act');return g.ui.open}"),'lift','Reparaturfenster')
ist(p.evaluate("()=>{const g=__ro;g.panelAct('lift');g.sim(1);return[g.S.inv.eisen,g.S.inv.metall,g.S.inv.glas,g.S.cave.fixed,g.S.q]}"),[0,0,0,1,18],'Reparatur')
# Mitten in der Fahrt speichern und laden: oben aussteigen
mitte=json.loads(p.evaluate("()=>{const g=__ro,C=g.cave;g.schau([C.x,C.cab+1.1,C.z-1.15]);g.cool=0;g.cmd('act');g.sim(8);g.save();return JSON.stringify(g.S)}"))
laden(p,mitte);assert p.evaluate("()=>!__ro.deep&&Math.abs(__ro.p.y-__ro.cave.top)<.1"),'Laden während der Fahrt'
ist(p.evaluate("()=>__ro.fahr()"),True,'Abfahrt');ist(p.evaluate("()=>[__ro.deep,__ro.S.q,Math.round(__ro.cave.top-__ro.p.y)]"),[True,19,40],'Ankunft unten')
ist(p.evaluate("()=>{__ro.cmd('build');return __ro.build}"),False,'Bauen in der Höhle')
HIN=[[0,3],[4,8],[14,22],[16,28],[10,37],[3.5,46],[7.2,54]]
ist(p.evaluate("w=>__ro.geh(w)",HIN),'ok','Weg zum Lager')
ist(p.evaluate("()=>{const g=__ro;g.S.lamp=true;g.schau(g.cave.logPos);g.cmd('act');const o=g.ui.open;g.ui.close();g.sim(1);return[o,g.S.q]}"),['log2',20],'Zweites Logbuch')
# Oxit einsammeln, in der Höhle speichern und laden
n=p.evaluate("()=>{const g=__ro,it=g.cave.near.find(i=>i.id==='hoehle:10');g.geh([[it.x-g.cave.x+1.3,it.z-g.cave.z]]);g.schau([it.x,it.y+.1,it.z]);const a=g.S.inv.oxit;g.cool=0;g.cmd('act');g.sim(.3);return[g.S.inv.oxit-a,g.cave.near.length]}");ist(n,[1,11],'Oxit in der Höhle')
u=json.loads(p.evaluate("()=>{__ro.save();return JSON.stringify(__ro.S)}"));laden(p,u);ist(p.evaluate("()=>[__ro.deep,__ro.cave.near.length,__ro.hid]"),[True,11,True],'Laden in der Höhle')
# Ohnmacht: Rucksack bleibt unten, Spieler ist oben
p.evaluate("()=>{__ro.S.hp=0;__ro.S.o2=0;__ro.sim(.1)}");p.wait_for_timeout(1800);r=p.evaluate("()=>{const g=__ro;g.sim(.5);return[g.deep,g.hid,g.cave.under(g.S.bag),g.cave.cab===g.cave.top]}");ist(r,[False,False,True,True],'Ohnmacht')
# Wieder hinunter, Rucksack holen, zurück nach oben
u['bag']=p.evaluate("()=>__ro.S.bag");u['inv']={};laden(p,u);ist(p.evaluate("()=>{const g=__ro,b=g.S.bag;g.geh([[b.x-g.cave.x+1,b.z-g.cave.z]],20);g.schau([b.x,b.y+.3,b.z]);g.cool=0;g.cmd('act');return g.S.bag}"),None,'Rucksack')
ist(p.evaluate("w=>__ro.geh(w)",HIN[::-1][1:]+[[0,.2]]),'ok','Rückweg');ist(p.evaluate("()=>__ro.fahr()"),True,'Auffahrt')
ist(p.evaluate("()=>[__ro.deep,__ro.hid,__ro.geh([[0,7]])]"),[False,False,'ok'],'Oben aussteigen')
print('Hoehlentest bestanden');B.close();srv.shutdown()
