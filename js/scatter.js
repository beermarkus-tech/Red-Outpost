// Steine und Erze: aus dem Startwert berechnet, nur Abgebautes wird gespeichert
import * as THREE from '../vendor/three.min.js';
import {rng,hash2} from './util.js';
import {CHUNK,groundH,groundNormal} from './terrain.js';
import {WRECK} from './config.js';
import {buildNature} from './models.js';

// hp in Schlägen; r = Radius bei Größe 1
export const KINDS={
  stein:{n:'Stein',item:'stein',loose:1,r:1},oxit:{n:'Oxit',item:'oxit',loose:1,r:1},metall:{n:'Metallteil',item:'metall',loose:1,r:1},
  boulder:{n:'Felsen',item:'stein',hp:5,per:2,r:1},boulder2:{n:'Felsen',item:'stein',hp:6,per:2,r:1},
  oxitader:{n:'Oxitader',item:'oxit',hp:6,per:1,r:1},eisenader:{n:'Eisenader',item:'eisenerz',hp:6,per:1,r:1},silikatader:{n:'Silikatader',item:'silikat',hp:6,per:1,r:1}
};
const R=2,MAX={boulder:900,boulder2:600,pebble:9000,stein:700,oxit:350,metall:60,oxitader:160,eisenader:160,silikatader:160};
const nv=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),mt=new THREE.Matrix4(),pv=new THREE.Vector3(),sv=new THREE.Vector3();

export class Scatter{
  constructor(scene,removed){
    this.removed=removed;this.cache=new Map();this.mesh={};this.key='';this.near=[];
    const geos=buildNature();
    for(const k in geos)this.mesh[k]=geos[k].map(([g,m])=>{const im=new THREE.InstancedMesh(g,m,MAX[k]);im.count=0;im.frustumCulled=false;im.castShadow=k!=='pebble';im.receiveShadow=true;scene.add(im);return im});
  }
  chunk(cx,cz){
    const key=cx+','+cz;let c=this.cache.get(key);if(c)return c;
    const r=rng((hash2(cx,cz,99)*4294967296)|0),items=[],peb=[];let n=0;
    const free=(x,z,m)=>Math.hypot(x,z)>m&&Math.hypot(x-WRECK.x,z-WRECK.z)>13;
    const put=(kind,x,z,s,m=8)=>{const id=key+':'+(n++);if(!free(x,z,m))return;groundNormal(x,z,nv);if(nv.y<.72)return;items.push({id,kind,x,z,y:groundH(x,z),s,ry:r()*6.28,nx:nv.x,ny:nv.y,nz:nv.z,hp:KINDS[kind].hp||1})};
    const px=()=>cx*CHUNK+r()*CHUNK,pz=()=>cz*CHUNK+r()*CHUNK,dens=.4+hash2(cx,cz,5)*1.1;
    for(let i=0;i<22*dens;i++){const s=.3+Math.pow(r(),3)*2.4;put(r()<.6?'boulder':'boulder2',px(),pz(),s,14)}
    for(let i=0;i<9;i++)put('stein',px(),pz(),.13+r()*.07);
    for(let i=0;i<3;i++)put('oxit',px(),pz(),.17+r()*.06);
    for(const [kind,p] of[['oxitader',.75],['eisenader',.6],['silikatader',.5]])if(r()<p){const x=px(),z=pz(),q=1+(r()*3|0);for(let i=0;i<q;i++)put(kind,x+(r()-.5)*7,z+(r()-.5)*7,.6+r()*.55,24)}
    if(cx>=-1&&cx<=0&&cz>=-1&&cz<=0){ // sicherer Start rund um die Kapsel
      const mine=(a,d)=>{const x=Math.sin(a)*d,z=-Math.cos(a)*d;return Math.floor(x/CHUNK)===cx&&Math.floor(z/CHUNK)===cz?[x,z]:null};
      const s=(kind,a,d,sz)=>{const p=mine(a,d);if(p)put(kind,p[0],p[1],sz,2.6)};
      for(let i=0;i<14;i++)s('stein',i*2.399+.3,7+i*1.7,.15);
      for(let i=0;i<9;i++)s('oxit',i*2.1+.8,9+i*3.1,.2);
      for(let i=0;i<12;i++)s('metall',i*2.7+.15,5+i*1.35,.3);
      s('oxitader',.7,36,.9);s('oxitader',.8,39,.7);s('eisenader',-.8,44,1);s('eisenader',-.72,47.5,.8);s('silikatader',2.4,40,.95);s('silikatader',2.5,43,.7);s('eisenader',.2,58,.9);
      s('boulder',-.35,19,1.1);s('boulder2',1.5,22,1);s('boulder',3.4,20,1.3);s('boulder',-1.6,24,1.2);
      for(let i=0;i<8;i++)s('metall',i*2.7+1.1,21+i*1.6,.3); // immer zuletzt: ältere Nummern bleiben gleich
    }
    for(let i=0;i<330;i++){const x=px(),z=pz();if(Math.hypot(x,z)<3)continue;peb.push([x,groundH(x,z),z,.03+Math.pow(r(),4)*.2,r()*6.28])}
    c={items,peb};this.cache.set(key,c);if(this.cache.size>140)this.cache.delete(this.cache.keys().next().value);return c;
  }
  update(x,z,force){
    const cx=Math.floor(x/CHUNK),cz=Math.floor(z/CHUNK),key=cx+','+cz;if(key===this.key&&!force)return;this.key=key;
    const cnt={};for(const k in this.mesh)cnt[k]=0;this.near=[];
    const set=(k)=>{if(cnt[k]>=MAX[k])return;for(const m of this.mesh[k])m.setMatrixAt(cnt[k],mt);cnt[k]++};
    for(let i=-R;i<=R;i++)for(let k=-R;k<=R;k++){
      const c=this.chunk(cx+i,cz+k),close=Math.abs(i)<2&&Math.abs(k)<2;
      for(const it of c.items){
        if(this.removed.has(it.id))continue;if(close)this.near.push(it);
        qa.setFromUnitVectors(up,nv.set(it.nx,it.ny,it.nz));qb.setFromAxisAngle(up,it.ry);qa.multiply(qb);
        const sink=KINDS[it.kind].loose?.25:.22;mt.compose(pv.set(it.x,it.y+it.s*sink,it.z),qa,sv.setScalar(it.s));set(it.kind);
      }
      if(close)for(const p of c.peb){qa.setFromAxisAngle(up,p[4]);mt.compose(pv.set(p[0],p[1]+p[3]*.2,p[2]),qa,sv.setScalar(p[3]));set('pebble')}
    }
    for(const k in this.mesh)for(const m of this.mesh[k]){m.count=cnt[k];m.instanceMatrix.needsUpdate=true}
  }
  remove(it){this.removed.add(it.id);const [a,b]=this.key.split(",");this.update((+a+.5)*CHUNK,(+b+.5)*CHUNK,true)}
}
