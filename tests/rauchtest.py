# Kurzer Durchlauf: landen, sammeln, bauen, Raum prüfen
import os,sys;D=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,os.path.join(os.path.dirname(D),'tools'));from build import stand
da,live,neu=stand();assert not neu or da>live,f'Build-Nummer {da} ist schon veröffentlicht. Erst: python3 tools/build.py'
exec(open(os.path.join(D,'helfer.py')).read())
p=page();p.evaluate("()=>{__ro.sim(.1);__ro.start();__ro.sim(24)}");assert p.evaluate("__ro.phase")=='play'
r=p.evaluate("""()=>{const g=__ro,I=['floor','wall','door','window','roof','gen'];g.S.inv={stein:60,metall:9,oxit:9};g.p.set(14,g.floor(14,-14,99)[0],-14);g.sim(.1);g.cmd('build');
const pl=(id,y,q=-.3)=>{g.selBuild(I.indexOf(id));g.yaw=y;g.pitch=q;g.sim(.1);g.cmd('act')};pl('floor',.6);const b=g.S.bases[0];
for(let a=0;a<4;a++){g.p.set(b.x,b.y,b.z);g.v.set(0,0,0);pl(a?'wall':'door',b.yaw+a*Math.PI/2)}g.p.set(b.x,b.y,b.z);pl('roof',b.yaw,.6);pl('gen',b.yaw+Math.PI,-.6);g.cmd('build');g.panelAct('fuel',9,g.S.objs[0]);g.sim(2);return g.room&&g.room.air}""")
assert r,'Raum hat keine Luft';print('Rauchtest bestanden');B.close();srv.shutdown()
