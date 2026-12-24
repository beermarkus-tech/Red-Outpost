// Basisbau: 3-m-Raster je Basis, Wände auf den Kanten, freie Geräte, Dichtheitsprüfung
import * as THREE from '../vendor/three.min.js';
import {ICE,BUILD,GEN_BURN,SMELT_TIME,SMELT,GEN_MAX} from './config.js';
import {PIECES,M} from './models.js';
import {groundH} from './terrain.js';
export const C3=3;
const DEF=Object.fromEntries(BUILD.map(b=>[b.id,b]));
const toL=(b,x,z)=>{const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);return[dx*c-dz*s,dx*s+dz*c]};
const toW=(b,x,z)=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw);return[b.x+x*c+z*s,b.z-x*s+z*c]};
const edgeKeys=(i,k)=>['x:'+(i-1)+','+k,'x:'+i+','+k,'z:'+i+','+(k-1),'z:'+i+','+k];
const edgeL=key=>{const [t,r]=key.split(':'),[i,k]=r.split(',').map(Number);return t==='x'?[(i+.5)*C3,k*C3,Math.PI/2]:[i*C3,(k+.5)*C3,0]};
const cells=k=>k.split(',').map(Number);

export class Base{
  constructor(scene,S){
    this.S=S;this.g=new THREE.Group();scene.add(this.g);this.meshes=new Map();this.ghost=null;this.ghostId='';
    this.lights=[0,1,2,3].map(()=>{const l=new THREE.PointLight(0xffd6a0,0,11,1.6);scene.add(l);return l});
    for(const b of S.bases){for(const k in b.cells)this.spawnCell(b,k);for(const k in b.edges)this.spawnEdge(b,k);for(const k in b.roofs)this.spawnRoof(b,k)}
    for(const o of S.objs)this.spawnObj(o);
  }
  put(id,type,x,y,z,yaw){const m=PIECES[type]();m.position.set(x,y,z);m.rotation.y=yaw;this.g.add(m);this.meshes.set(id,m);return m}
  bid(b){return this.S.bases.indexOf(b)}
  spawnCell(b,k){const [i,j]=cells(k),[x,z]=toW(b,i*C3,j*C3);this.put('c'+b.id+k,'floor',x,b.y,z,b.yaw)}
  spawnRoof(b,k){const [i,j]=cells(k),[x,z]=toW(b,i*C3,j*C3);this.put('r'+b.id+k,'roof',x,b.y,z,b.yaw)}
  spawnEdge(b,k){const [lx,lz,r]=edgeL(k),[x,z]=toW(b,lx,lz);this.put('e'+b.id+k,b.edges[k],x,b.y,z,b.yaw+r)}
  spawnObj(o){this.put('o'+o.id,o.type,o.x,o.y,o.z,o.yaw)}
  kill(id){const m=this.meshes.get(id);if(m){this.g.remove(m);m.traverse(o=>o.geometry&&o.geometry.dispose());this.meshes.delete(id)}}

  baseAt(x,z){for(const b of this.S.bases){const [lx,lz]=toL(b,x,z),k=Math.round(lx/C3)+','+Math.round(lz/C3);if(b.cells[k])return{b,k,lx,lz}}return null}
  floorH(x,z,feet){const h=this.baseAt(x,z);return h&&feet>=h.b.y-.85?h.b.y:-1e9}
  // Kreis gegen Wände und Geräte schieben
  collide(p,r,feet){
    for(const b of this.S.bases){
      if(feet>b.y+2.8||feet<b.y-2.5)continue;let [lx,lz]=toL(b,p.x,p.z);const ci=Math.round(lx/C3),ck=Math.round(lz/C3);let hit=false;
      for(let i=ci-1;i<=ci+1;i++)for(let k=ck-1;k<=ck+1;k++)for(const key of['x:'+i+','+k,'z:'+i+','+k]){
        const t=b.edges[key];if(!t)continue;const [ex,ez]=edgeL(key),ax=key[0]==='x';
        const parts=t==='door'?[[-1.04,.46],[1.04,.46]]:[[0,1.5]];
        for(const [o,hw] of parts){const cx=ax?ex:ex+o,cz=ax?ez+o:ez,hx=ax?.12:hw,hz=ax?hw:.12;
          const nx=Math.max(cx-hx,Math.min(cx+hx,lx)),nz=Math.max(cz-hz,Math.min(cz+hz,lz));let dx=lx-nx,dz=lz-nz,d=Math.hypot(dx,dz);
          if(d<r){if(d<1e-4){if(ax)dx=1;else dz=1;d=1;}lx=nx+dx/d*r;lz=nz+dz/d*r;hit=true}}
      }
      if(feet<b.y-.85)for(const c in b.cells){ // Sockel von unten
        const [i,k]=cells(c),nx=Math.max(i*C3-1.5,Math.min(i*C3+1.5,lx)),nz=Math.max(k*C3-1.5,Math.min(k*C3+1.5,lz)),dx=lx-nx,dz=lz-nz,d=Math.hypot(dx,dz);
        if(d<r&&d>1e-4){lx=nx+dx/d*r;lz=nz+dz/d*r;hit=true}}
      if(hit){const w=toW(b,lx,lz);p.x=w[0];p.z=w[1]}
    }
    for(const o of this.S.objs){if(Math.abs(o.y-feet)>1.5)continue;const R=DEF[o.type].r*.85+r,dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz);if(d<R&&d>1e-4){p.x=o.x+dx/d*R;p.z=o.z+dz/d*R}}
  }
  // Raum um einen Punkt; dicht nur mit Boden, Dach und Wänden rundum
  room(x,z,y){
    const h=this.baseAt(x,z);if(!h||y<h.b.y-.5||y>h.b.y+2.8)return null;const b=h.b,seen=new Set([h.k]),st=[h.k];let sealed=true;const holes=[];
    while(st.length){const k=st.pop(),[i,j]=cells(k);if(!b.roofs[k]){sealed=false;holes.push('Dach')}
      const n=[[i-1,j],[i+1,j],[i,j-1],[i,j+1]],ek=edgeKeys(i,j);
      for(let a=0;a<4;a++){if(b.edges[ek[a]])continue;const q=n[a].join(',');if(!b.cells[q]){sealed=false;holes.push('Wand')}else if(!seen.has(q)){seen.add(q);st.push(q)}}}
    const objs=this.S.objs.filter(o=>{const q=this.baseAt(o.x,o.z);return q&&q.b===b&&seen.has(q.k)});
    const gen=objs.find(o=>o.type==='gen'&&o.fuel>0||o.type==='atm'&&o.on);
    return{base:b,cells:seen,sealed,holes,objs,air:sealed&&!!gen,covered:!!b.roofs[h.k]};
  }

  /* ---------- Platzieren ---------- */
  aim(id,p,yaw,pitch,rot){
    const def=DEF[id],fx=-Math.sin(yaw),fz=-Math.cos(yaw);let best=null,bs=1e9;
    const consider=(d,o)=>{if(d<bs){bs=d;best=o}};
    const score=(x,z)=>{let m=1e9;for(let t=.6;t<=5.6;t+=.5){const d=Math.hypot(p.x+fx*t-x,p.z+fz*t-z)+t*.12;if(d<m)m=d}return m};
    if(def.k==='cell'){
      const px=p.x+fx*4,pz=p.z+fz*4;let near=null,nd=1e9;
      for(const b of this.S.bases)for(const c in b.cells){const [i,j]=cells(c);
        for(const [a,e] of[[1,0],[-1,0],[0,1],[0,-1]]){const k=(i+a)+','+(j+e);if(b.cells[k])continue;const [x,z]=toW(b,(i+a)*C3,(j+e)*C3),d=Math.hypot(x-px,z-pz);if(d<nd){nd=d;near={b,k,x,z}}}}
      if(near&&nd<4){const g=this.cellGround(near.b,near.k),ok=g.hi<=near.b.y+.02&&g.lo>near.b.y-3;
        return{id,b:near.b,key:near.k,x:near.x,y:near.b.y,z:near.z,yaw:near.b.yaw,ok,why:ok?'':g.hi>near.b.y?'Der Boden steht hier zu hoch':'Hier geht es zu steil hinab'}}
      const nb={x:px,z:pz,yaw:yaw+rot,y:0},g=this.cellGround(nb,'0,0');nb.y=g.hi+.08;
      const tooNear=this.S.bases.some(b=>Object.keys(b.cells).some(c=>{const [i,j]=cells(c),[x,z]=toW(b,i*C3,j*C3);return Math.hypot(x-px,z-pz)<4.4}))||Math.hypot(px,pz)<5.2;
      const ok=g.hi-g.lo<1.5&&!tooNear;return{id,nb,x:px,y:nb.y,z:pz,yaw:nb.yaw,ok,why:ok?'':tooNear?'Zu nah an etwas anderem':'Zu steil, such dir flacheres Gelände'};
    }
    if(def.k==='edge'){
      for(const b of this.S.bases)for(const c in b.cells){const [i,j]=cells(c);for(const k of edgeKeys(i,j)){if(b.edges[k])continue;const [lx,lz,r]=edgeL(k),[x,z]=toW(b,lx,lz);if(Math.hypot(x-p.x,z-p.z)>7)continue;consider(score(x,z),{id,b,key:k,x,y:b.y,z,yaw:b.yaw+r,ok:true,why:''})}}
      return best||{none:true,why:'Bau zuerst einen Boden'};
    }
    if(def.k==='roof'){
      for(const b of this.S.bases)for(const c in b.cells){if(b.roofs[c])continue;const [i,j]=cells(c),[x,z]=toW(b,i*C3,j*C3);if(Math.hypot(x-p.x,z-p.z)>7.5)continue;
        const held=edgeKeys(i,j).some(k=>b.edges[k])||[[1,0],[-1,0],[0,1],[0,-1]].some(([a,e])=>b.roofs[(i+a)+','+(j+e)]);
        consider(score(x,z)-(Math.hypot(x-p.x,z-p.z)<1.5?1:0),{id,b,key:c,x,y:b.y,z,yaw:b.yaw,ok:held,why:held?'':'Ein Dach braucht mindestens eine Wand'})}
      return best||{none:true,why:'Kein freier Boden für ein Dach'};
    }
    const D=Math.max(1.5,Math.min(4,1.55/Math.tan(Math.max(.12,-pitch))));let x=p.x+fx*D,z=p.z+fz*D,h=this.baseAt(x,z);
    if(!h){const me=this.baseAt(p.x,p.z);if(me&&me.b.roofs[me.k])for(let t=D;t>.4;t-=.2){h=this.baseAt(p.x+fx*t,p.z+fz*t);if(h)break}}
    if(h){const [ci,ck]=cells(h.k),m=1.5-def.r*.72-.16,E=h.b.edges;let u=h.lx-ci*C3,w=h.lz-ck*C3;if(E['x:'+(ci-1)+','+ck])u=Math.max(-m,u);if(E['x:'+ci+','+ck])u=Math.min(m,u);if(E['z:'+ci+','+(ck-1)])w=Math.max(-m,w);if(E['z:'+ci+','+ck])w=Math.min(m,w);h.lx=ci*C3+u;h.lz=ck*C3+w;[x,z]=toW(h.b,h.lx,h.lz)}
    let yw=yaw+rot,y=groundH(x,z);if(h){y=h.b.y;yw=h.b.yaw+Math.round((yaw+rot-h.b.yaw)/(Math.PI/4))*Math.PI/4}
    let ok=true,why='';const r=def.r;
    if(h){for(const k of edgeKeys(...cells(h.k)))if(h.b.edges[k]){const [ex,ez]=edgeL(k),d=k[0]==='x'?Math.abs(h.lx-ex):Math.abs(h.lz-ez);if(d<r*.72+.1){ok=false;why='Zu nah an der Wand'}}}
    if(this.S.objs.some(o=>Math.hypot(o.x-x,o.z-z)<(DEF[o.type].r+r)*.85)){ok=false;why='Hier steht schon etwas'}
    if(['gen','atm','water','beet'].includes(id)&&!h){ok=false;why='Gehört auf den Boden deiner Basis'}
    if((id==='antenna'||id==='solar')&&h&&h.b.roofs[h.k]){ok=false;why=(id==='solar'?'Das Solarfeld':'Die Antenne')+' braucht freien Himmel'}
    if(id==='ice'&&(h||Math.hypot(x-ICE.x,z-ICE.z)>ICE.r)){ok=false;why='Nur auf dem hellen Eisfeld'}
    if(id==='solar'&&!h){const e=[[1.1,0],[-1.1,0],[0,1.1],[0,-1.1]].map(([a,c])=>groundH(x+a,z+c));if(Math.max(...e)-Math.min(...e)>1){ok=false;why='Zu steil, such dir flacheres Gelände'}}
    if(Math.hypot(x,z)<2.6){ok=false;why='Zu nah an der Kapsel'}
    return{id,x,y,z,yaw:yw,ok,why};
  }
  cellGround(b,k){const [i,j]=cells(k);let hi=-1e9,lo=1e9;for(let a=-1.5;a<=1.5;a+=.75)for(let e=-1.5;e<=1.5;e+=.75){const [x,z]=toW(b,i*C3+a,j*C3+e),h=groundH(x,z);if(h>hi)hi=h;if(h<lo)lo=h}return{hi,lo}}
  showGhost(a){
    if(!a||a.none){if(this.ghost)this.ghost.visible=false;return}
    if(this.ghostId!==a.id){if(this.ghost)this.g.remove(this.ghost);this.ghost=PIECES[a.id]();this.ghostId=a.id;this.ghost.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});this.g.add(this.ghost);this.ghost.scale.setScalar(1.004)}
    this.ghost.visible=true;this.ghost.position.set(a.x,a.y,a.z);this.ghost.rotation.y=a.yaw;const m=a.ok?M.ghostOk:M.ghostNo;this.ghost.traverse(o=>{if(o.isMesh)o.material=m});
  }
  place(a){
    const S=this.S,k=DEF[a.id].k;
    if(k==='cell'){let b=a.b;if(!b){b={id:S.nid++,x:a.nb.x,y:a.nb.y,z:a.nb.z,yaw:a.nb.yaw,cells:{},edges:{},roofs:{}};S.bases.push(b);a.key='0,0'}b.cells[a.key]=1;this.spawnCell(b,a.key)}
    else if(k==='edge'){a.b.edges[a.key]=a.id;this.spawnEdge(a.b,a.key)}
    else if(k==='roof'){a.b.roofs[a.key]=1;this.spawnRoof(a.b,a.key)}
    else{const o={id:S.nid++,type:a.id,x:a.x,y:a.y,z:a.z,yaw:a.yaw};if(a.id==='gen'){o.fuel=0;o.burn=0}if(a.id==='smelter'){o.q=[];o.out={};o.p=0}if(a.id==='crate')o.inv={};if(a.id==='solar')o.staub=0;if(a.id==='ice'||a.id==='water'){o.eis=0;o.p=0}if(a.id==='beet'){o.boden=0;o.crop='';o.reif=0}S.objs.push(o);this.spawnObj(o);return o}
  }
  // Was würde der Abriss treffen?
  aimRemove(p,yaw){
    const fx=-Math.sin(yaw),fz=-Math.cos(yaw);let best=null,bs=1.5;
    const sc=(x,z,off=0)=>{let m=1e9;for(let t=.4;t<=4.5;t+=.4){const d=Math.hypot(p.x+fx*t-x,p.z+fz*t-z)+t*.1;if(d<m)m=d}return m+off};
    const c=(s,o)=>{if(s<bs){bs=s;best=o}};
    for(const o of this.S.objs)if(Math.hypot(o.x-p.x,o.z-p.z)<5)c(sc(o.x,o.z,-.35),{t:'obj',o,id:'o'+o.id,type:o.type});
    for(const b of this.S.bases){
      for(const k in b.edges){const [lx,lz]=edgeL(k),[x,z]=toW(b,lx,lz);if(Math.hypot(x-p.x,z-p.z)<6)c(sc(x,z),{t:'edge',b,k,id:'e'+b.id+k,type:b.edges[k]})}
      for(const k in b.cells){const [i,j]=cells(k),[x,z]=toW(b,i*C3,j*C3);if(Math.hypot(x-p.x,z-p.z)>6)continue;
        if(b.roofs[k])c(sc(x,z,.45),{t:'roof',b,k,id:'r'+b.id+k,type:'roof'});
        else if(!edgeKeys(i,j).some(q=>b.edges[q])&&!this.S.objs.some(o=>{const h=this.baseAt(o.x,o.z);return h&&h.b===b&&h.k===k}))c(sc(x,z,.5),{t:'cell',b,k,id:'c'+b.id+k,type:'floor'})}
    }
    return best;
  }
  remove(r){const S=this.S;this.kill(r.id);if(r.t==='obj')S.objs.splice(S.objs.indexOf(r.o),1);else if(r.t==='edge')delete r.b.edges[r.k];else if(r.t==='roof')delete r.b.roofs[r.k];else{delete r.b.cells[r.k];if(!Object.keys(r.b.cells).length)S.bases.splice(S.bases.indexOf(r.b),1)}}

  // Zustand der Versorgungsgeräte sichtbar machen
  zeige(o,dt){
    const u=this.meshes.get('o'+o.id)?.userData;if(!u)return;
    if(u.staub){u.staub.visible=o.staub>.05;u.staub.material.opacity=o.staub}
    if(u.licht)u.licht.material.color.setHex(o.on||o.type==='battery'&&this.S.akku>0?0x5dffb0:o.aus||o.type==='battery'?0xff5a3c:0x26313a);
    if(u.dreh&&o.on)u.dreh.rotation.y+=dt*5;
    if(u.erde){u.erde.visible=!!o.boden;for(const k in u.pflanzen){const g=u.pflanzen[k];g.visible=o.crop===k;if(g.visible)for(const t of g.children)t.children[0].scale.setScalar(.15+.85*o.reif)}}
  }
  update(dt,p,time,S,onDone,active=[]){ // active: Geräte im Raum des Spielers
    const wandler=active.some(o=>o.type==='atm'&&o.on); // dann bleibt das Oxit als Reserve
    for(const o of S.objs){
      this.zeige(o,dt);
      if(o.type==='gen'&&o.fuel>0&&!wandler&&active.includes(o)){o.burn+=dt;if(o.burn>=GEN_BURN){o.burn=0;o.fuel--}}
      if(o.type==='smelter'){const m=this.meshes.get('o'+o.id),on=o.q.length>0;
        if(on){o.p+=dt;if(o.p>=SMELT_TIME){o.p=0;const it=SMELT[o.q.shift()];o.out[it]=(o.out[it]||0)+1;onDone(it,o)}}
        if(m)m.userData.fire.material.color.setRGB(on?2.2+Math.sin(time*9)*.5:.05,on?.75+Math.sin(time*13)*.2:.02,on?.12:.01)}
    }
    // Türen gleiten auf, wenn du nah bist
    let moved=false;
    for(const b of S.bases)for(const k in b.edges)if(b.edges[k]==='door'){const m=this.meshes.get('e'+b.id+k);if(!m)continue;const d=Math.hypot(m.position.x-p.x,m.position.z-p.z)<2&&Math.abs(b.y-p.y)<2.5,u=m.userData,want=d?1:0;u.o=u.o||0;if(want!==u.w){if(u.w!==undefined)moved=true;u.w=want}u.o+=(want-u.o)*Math.min(1,dt*7);for(const [l,s] of u.leaf)l.position.x=s*(.29+.56*u.o)}
    // Die vier nächsten Lichtquellen bekommen echtes Licht
    const L=[[0,groundH(0,0)+2.3,0,Math.hypot(p.x,p.z)<30?4.5:0,0xffe0bd]];for(const o of S.objs){if(o.type==='lamp')L.push([o.x,o.y+1.75,o.z,5,0xffd6a0]);if(o.type==='smelter'&&o.q.length)L.push([o.x+Math.sin(o.yaw)*.9,o.y+.7,o.z+Math.cos(o.yaw)*.9,3.6+Math.sin(time*11)*.6,0xff7a30])}
    for(const b of S.bases)for(const k in b.roofs){const [i,j]=cells(k),[x,z]=toW(b,i*C3,j*C3);if(Math.hypot(x-p.x,z-p.z)<14)L.push([x,b.y+2.4,z,3.4,0xffe2c0])}
    if(this.extra)L.push(this.extra);
    L.sort((a,b)=>Math.hypot(a[0]-p.x,a[2]-p.z)-Math.hypot(b[0]-p.x,b[2]-p.z));
    this.lights.forEach((l,i)=>{const s=L[i];if(s){l.position.set(s[0],s[1],s[2]);l.intensity=s[3];l.distance=11;l.color.setHex(s[4])}else l.intensity=0});
    return moved;
  }
}
