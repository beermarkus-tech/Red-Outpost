// Höhle unter dem Krater: Bohrturm, Aufzug, Höhlenraum, Licht. Das Gelände darüber bleibt unverändert.
import * as THREE from '../vendor/three.min.js';
import {clamp,lerp,smooth,noise,rng} from './util.js';
import {DRILL,CAVE_DEPTH,LIFT_TIME} from './config.js';
import {groundH} from './terrain.js';
import {KINDS} from './scatter.js';
import {spiegel} from './textures.js';
import {Builder,M,PIECES} from './models.js';

const W='#dedcd6',W2='#a8acae',OR='#d9692b',DK='#33343a',ST='#8d939a';
const G=.8,X0=-28,Z0=-12,NX=78,NZ=118; // Raster; Schachtkanten (±1,6) liegen genau auf Rasterlinien
const LAKE=[-8,65,8.5],CAMP=[7,54],WATER=-5.15;
// Gänge und Hallen als Kapseln: x1,z1,x2,z2,Radius (Meter ab Schachtmitte, +z ist Süden)
const PARTS=[[0,0,0,1,8.5],[0,4,14,22,3.6],[14,22,17,27,6.5],[17,27,3,47,4],[-2,60,0,61,17]];
// Brandts Lampenkette
const LAMPS=[[5.500,6],[9.6,20],[19.5,24],[13.6,37.5],[2.5,45.5],[10,55]];
const CRYST=[[-5.500,3.500,1.2],[21,30,1.5],[8.2,13.6,.8],[10,40.500,1],[-15,55,2.2],[-14.5,71,2.6],[2,73.5,2],[13,65,1.6]];
const ORE=[['oxit',3.5,-4,.2],['oxit',-3,6.3,.22],['oxitader',5.8,-2.8,.8],['oxit',11.5,24,.2],['oxitader',20.6,22.6,.75],['oxit',18.5,30,.22],['oxit',5.5,43,.2],['oxitader',-12,51,1],['oxitader',12,60,.95],['oxit',9,66,.22],['oxit',-1,53,.2],['silikatader',6.5,71,.9]];

// Abstand zur Wand, positiv im Hohlraum
function field(x,z){
  let f=-1e9;for(const [a,b,c,d,r] of PARTS){const u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);f=Math.max(f,r-Math.hypot(x-a-u*t,z-b-v*t))}
  return f+noise(x/6,z/6,41)*.9+noise(x/2.3,z/2.3,42)*.3;
}
function rawFloor(x,z,f){
  const flat=smooth(2.6,5,Math.hypot(x,z));
  return-4.7*smooth(8,48,z)+(noise(x/5,z/5,43)*.35+noise(x/1.7,z/1.7,44)*.09)*flat-1.3*smooth(LAKE[2],LAKE[2]-4.500,Math.hypot(x-LAKE[0],z-LAKE[1]))+smooth(1.6,-.2,f)*.7;
}
const rise=(x,z,f)=>f>0?3.1*Math.sqrt(f)+noise(x/3,z/3,45)*.9*smooth(.5,3,f):f*1.5;

export class Cave{
  constructor(scene){
    this.x=DRILL.x;this.z=DRILL.z;let hi=-1e9;for(let a=-2.6;a<=2.6;a+=.65)for(let b=-2.6;b<=2.6;b+=.65)hi=Math.max(hi,groundH(this.x+a,this.z+b));
    this.top=hi+.12;this.y0=this.top-CAVE_DEPTH;this.bot=this.y0+.1;this.cab=this.top;this.ride=null;this.near=[];this.k=0;
    this.F=new Float32Array((NX+1)*(NZ+1));this.H=new Float32Array(this.F.length);
    this.tower=new THREE.Group();this.tower.position.set(this.x,this.top,this.z);scene.add(this.tower);this.buildTower();
    this.car=new THREE.Group();this.car.position.copy(this.tower.position);scene.add(this.car);this.buildCar();
    this.g=new THREE.Group();this.g.position.set(this.x,this.y0,this.z);this.g.visible=false;scene.add(this.g);this.buildRock();this.buildShaft();this.buildDeco();
    // Alles hier steht still: Matrizen nur einmal rechnen
    for(const o of[this.g,this.tower])o.traverse(m=>{m.updateMatrix();m.matrixAutoUpdate=false});
  }
  /* ---------- Abfragen ---------- */
  under(p){return p.y<groundH(p.x,p.z)-6}                     // tief unter der Oberfläche?
  inCar(p,m=1.25){return Math.abs(p.x-this.x)<m&&Math.abs(p.z-this.z)<m}
  get camp(){return{x:this.x+CAMP[0],z:this.z+CAMP[1]}}
  get logPos(){return[this.x+CAMP[0]+1.6,this.y0+this.logY,this.z+CAMP[1]+1.4]}
  // Höhe genau auf den sichtbaren Dreiecken
  floorH(wx,wz){
    const gx=clamp((wx-this.x-X0)/G,0,NX-.001),gz=clamp((wz-this.z-Z0)/G,0,NZ-.001),i=Math.floor(gx),k=Math.floor(gz),u=gx-i,v=gz-k,w=NX+1,H=this.H,p=k*w+i,b=H[p+1],c=H[p+w];
    return this.y0+(u+v<=1?H[p]+(b-H[p])*u+(c-H[p])*v:H[p+w+1]+(c-H[p+w+1])*(1-u)+(b-H[p+w+1])*(1-v));
  }
  // Boden an Turm, Kabine und in der Höhle: [Höhe, Art] oder null
  floor(x,z,feet,deep){
    const dx=Math.abs(x-this.x),dz=Math.abs(z-this.z);
    if(dx<1.3&&dz<1.45&&feet>this.cab-.8)return[this.cab,1];
    if(deep)return[this.floorH(x,z),2];
    if(dx<2.6&&dz<2.6&&feet>this.top-.8)return[this.top,1];return null;
  }
  collide(p,r,deep){
    const x=this.x,z=this.z;
    if(deep&&!this.ride)for(let n=0;n<3;n++){const lx=p.x-x,lz=p.z-z,f=field(lx,lz),m=.95;if(f>=m)break;const e=.15,a=field(lx+e,lz)-field(lx-e,lz),b=field(lx,lz+e)-field(lx,lz-e),l=Math.hypot(a,b)||1;p.x+=a/l*(m-f);p.z+=b/l*(m-f)}
    if(this.ride){p.x=clamp(p.x,x-.85,x+.85);p.z=clamp(p.z,z-.85,z+.85);return}
    if(Math.abs(p.x-x)<4&&Math.abs(p.z-z)<4&&Math.abs(p.y-this.cab)<3){
      for(const [bx,bz,hx,hz] of[[-1.4,0,.2,1.6],[1.4,0,.2,1.6],[0,-1.4,1.6,.2],[-1.05,1.4,.55,.2],[1.05,1.4,.55,.2]])this.box(p,r,x+bx,z+bz,hx,hz);
      if(!deep)for(const a of[-2.3,2.3])for(const b of[-2.3,2.3])this.circle(p,x+a,z+b,.14+r);
    }
    if(deep)for(const [a,b,s] of this.solid)this.circle(p,x+a,z+b,s+r);
    else this.circle(p,x-3.9,z-1.2,.75+r);
  }
  box(p,r,cx,cz,hx,hz){const nx=clamp(p.x,cx-hx,cx+hx),nz=clamp(p.z,cz-hz,cz+hz),dx=p.x-nx,dz=p.z-nz,d=Math.hypot(dx,dz);if(d<r&&d>1e-4){p.x=nx+dx/d*r;p.z=nz+dz/d*r}}
  circle(p,cx,cz,R){const dx=p.x-cx,dz=p.z-cz,d=Math.hypot(dx,dz);if(d<R&&d>1e-4){p.x=cx+dx/d*R;p.z=cz+dz/d*R}}

  /* ---------- Aufzug ---------- */
  start(deep){this.ride={t:0,from:deep?this.bot:this.top,to:deep?this.top:this.bot}}
  rest(p){this.ride=null;this.cab=this.under(p)?this.bot:this.top;this.setDoor(1)}
  setDoor(o){this.leaf.position.x=.98*o}
  // Bewegt Kabine und Spieler; meldet 'go' beim Anfahren und 'end' bei Ankunft
  move(dt,p){
    const r=this.ride;if(!r)return'';const a=r.t;r.t+=dt;const t=r.t-1.1;this.setDoor(t<0?1-smooth(0,1,r.t):0);
    const y=lerp(r.from,r.to,smooth(0,LIFT_TIME,t)),d=y-this.cab;this.cab=y;if(this.inCar(p))p.y+=d;
    if(t>=LIFT_TIME){this.ride=null;this.cab=r.to;this.opening=1;return'end'}
    return a<1.1&&t>=0?'go':'';
  }

  /* ---------- Vorkommen ---------- */
  boot(S,removed,natur,p){
    this.removed=removed;for(const m of this.ores||[])this.g.remove(m);this.ores=[];this.near=[];
    ORE.forEach(([kind,x,z,s],i)=>{const id='hoehle:'+i;if(removed.has(id))return;const y=this.floorH(this.x+x,this.z+z),K=KINDS[kind],it={id,kind,x:this.x+x,z:this.z+z,y,s,hp:K.hp||1};
      const o=new THREE.Group();for(const m of natur[kind])o.add(new THREE.Mesh(m.geometry,m.material===M.crystal?this.glowM:m.material));o.position.set(x,y-this.y0+s*(K.loose?.25:.22),z);o.rotation.y=i*2.4;o.scale.setScalar(s);it.m=o;this.g.add(o);this.ores.push(o);this.near.push(it)});
    // Während der Fahrt gespeichert: oben aussteigen lassen
    if(this.under(p)&&this.inCar(p)&&p.y>this.bot+1.5)p.y=this.top;
    this.rest(p);
  }
  remove(it){this.removed.add(it.id);this.g.remove(it.m);this.near.splice(this.near.indexOf(it),1)}

  /* ---------- Licht und Stimmung ---------- */
  carLight(){return[this.x,this.cab+2.15,this.z,3.2,0xffdfb8]}
  light(lights,p,t){
    const L=[this.carLight(),...this.lamps.map(([x,y,z],i)=>[x,y,z,(i===3?4.5*(Math.sin(t*13)+Math.sin(t*7.3)>-1.1?1:.25):5.5),0xffc78a]),...this.blue];
    for(const l of L)l.d=Math.hypot(l[0]-p.x,l[1]-p.y-1,l[2]-p.z);L.sort((a,b)=>a.d-b.d);
    lights.forEach((l,i)=>{const s=L[i];l.position.set(s[0],s[1],s[2]);l.color.setHex(s[4]);l.distance=24;l.intensity=s[3]*1.7*smooth(30,20,s.d)});
  }
  // k: 0 draußen, 1 tief unten; nach sky.update aufrufen
  mood(sky,k){
    if(k<=0)return;const f=sky.scene.fog;f.color.lerp(FOG,k);f.density=lerp(f.density,.026,k);sky.sun.intensity*=1-k;
    spiegel.uHor.value.lerp(FOG,k);spiegel.uZen.value.lerp(FOG,k);spiegel.uBod.value.lerp(FOG,k);
    sky.hemi.color.lerp(HEMI,k);sky.hemi.intensity=lerp(sky.hemi.intensity,1.05,k);sky.du.c.value.lerp(MOTE,k);sky.du.a.value=lerp(sky.du.a.value,.2,k);
  }
  update(dt,time){
    if(this.opening>0){this.opening=Math.max(0,this.opening-dt);this.setDoor(1-smooth(0,1,this.opening))}
    this.car.position.y=this.cab;
    if(!this.g.visible)return;const N=this.water.geometry.attributes.normal,P=this.water.geometry.attributes.position;
    for(let i=0;i<N.count;i++){const x=P.getX(i),z=P.getZ(i);N.setXYZ(i,Math.sin(x*1.7+time*1.1+z*.6)*.07+Math.sin(z*2.9-time*.8)*.04,1,Math.cos(z*1.9-time*.9+x*.5)*.07)}N.needsUpdate=true;
  }

  /* ---------- Bau der Modelle ---------- */
  buildTower(){
    const b=new Builder();for(const s of[-1,1]){b.box('matte','#8d8178',5.2,1.6,.95,0,-.8,s*2.125);b.box('matte','#8d8178',.95,1.6,3.3,s*2.125,-.8,0)}
    for(const s of[-1,1]){b.box('matte',W2,.12,2.9,3.1,s*1.52,1.45,0);b.box('matte',W2,.9,2.9,.12,s*1.1,1.45,1.52)}b.box('matte',W2,3.1,2.9,.12,0,1.45,-1.52);
    b.box('matte',W2,1.4,.62,.12,0,2.6,1.52);b.box('metal',OR,1.5,.12,.2,0,2.3,1.54);b.box('matte',W2,3.16,.12,3.16,0,2.95,0);b.box('glow','#ffd9a0',.7,.07,.04,0,2.55,1.6);
    // Bohrturm
    const H=11,leg=(x1,z1,x2,z2,y1,y2,w)=>{const a=new THREE.Vector3(x1,y1,z1),c=new THREE.Vector3(x2,y2,z2),d=c.clone().sub(a),g=new THREE.BoxGeometry(w,d.length(),w);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize()));a.add(c).multiplyScalar(.5);b.add('metal',g,w>.1?OR:ST,a.x,a.y,a.z)};
    const w=y=>lerp(2.3,.55,y/H),C=[[-1,-1],[1,-1],[1,1],[-1,1]];
    C.forEach(([x,z],i)=>{const [X,Z]=C[(i+1)%4];leg(x*2.3,z*2.3,x*.55,z*.55,0,H,.17);for(let y=3.4;y<H-.5;y+=1.9){const y2=y+1.9;leg(x*w(y),z*w(y),X*w(y),Z*w(y),y,y,.08);leg(x*w(y),z*w(y),X*w(y2),Z*w(y2),y,y2,.06)}});
    b.box('metal',DK,1.5,.3,1.5,0,H,0);b.cyl('metal',ST,.35,.35,.3,0,H-.4,0,Math.PI/2);b.cyl('metal',DK,.025,.025,H-3.3,0,(H+2.6)/2,0);
    b.box('matte','#8e877d',1.1,.7,.8,-3.9,-.05,-1.2,0,.3);b.box('metal',OR,1.13,.08,.83,-3.9,.3,-1.2,0,.3);for(let i=0;i<4;i++)b.cyl('metal',ST,.1,.1,3.6,3.3+i*.23,-.12+(i%2)*.17,-.5,Math.PI/2);
    this.tower.add(b.mesh());const l=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),new THREE.MeshBasicMaterial({color:0xff4a30}));l.position.y=H+.35;this.tower.add(l);this.beacon=l;
  }
  buildCar(){
    const b=new Builder();b.box('metal','#5d6068',2.6,.12,2.7,0,-.06,.02);for(const x of[-.8,0,.8])b.box('metal',ST,.05,.02,2.3,x,.005,0);b.box('matte',W2,2.6,.1,2.6,0,2.5,0);b.box('glow','#ffe4bf',1.1,.03,.16,0,2.435,0);
    for(const s of[-1,1]){b.box('matte',W,.08,2.5,2.6,s*1.27,1.25,0);b.box('metal',OR,.1,.09,2.5,s*1.24,1.05,0);b.box('matte',W,.72,2.5,.08,s*.92,1.25,1.27);b.box('matte',W,.65,2.5,.08,s*.95,1.25,-1.27)}
    b.box('matte',W,1.2,.32,.08,0,2.34,1.27);b.box('matte',W,1.26,1.35,.08,0,.675,-1.27);b.box('matte',W,1.26,.35,.08,0,2.325,-1.27);b.box('glass','#fff',1.26,.8,.03,0,1.75,-1.27);b.box('metal',DK,1.3,.06,.12,0,1.35,-1.25);
    b.box('metal',DK,.5,.36,.12,0,1.08,-1.19,-.35);b.box('glow','#7fe0ff',.16,.1,.02,-.11,1.1,-1.12,-.35);b.box('glow','#ffb060',.1,.1,.02,.11,1.1,-1.12,-.35);
    this.car.add(b.mesh());const d=new Builder();d.box('metal',ST,1.14,2.16,.05,0,1.09,0);d.box('metal',OR,1.14,.09,.07,0,1.05,0);this.leaf=d.mesh();this.leaf.position.z=1.35;this.car.add(this.leaf);
  }
  buildRock(){
    const w=NX+1,F=this.F,H=this.H,C=new Float32Array(F.length);
    for(let k=0;k<=NZ;k++)for(let i=0;i<=NX;i++){const x=X0+i*G,z=Z0+k*G,p=k*w+i,f=F[p]=field(x,z);H[p]=rawFloor(x,z,f);C[p]=H[p]+rise(x,z,f)}
    const mk=(Y,up)=>{
      const pos=[],col=[],idx=[],c=new THREE.Color();
      for(let k=0;k<=NZ;k++)for(let i=0;i<=NX;i++){const p=k*w+i,x=X0+i*G,z=Z0+k*G;pos.push(x,Y[p],z);const n=noise(x/7,z/7,up?46:47)*.5+.5,wet=up?smooth(LAKE[2]+3,LAKE[2]-1,Math.hypot(x-LAKE[0],z-LAKE[1])):0;c.set(up?'#7a5244':'#5d4340').lerp(BLUE,n*.45+wet*.35);col.push(c.r,c.g,c.b)}
      for(let k=0;k<NZ;k++)for(let i=0;i<NX;i++){const a=k*w+i,b=a+1,d=a+w,e=d+1;if(Math.max(F[a],F[b],F[d],F[e])<-.9)continue;const x=X0+(i+.5)*G,z=Z0+(k+.5)*G;if(!up&&Math.abs(x)<1.6&&Math.abs(z)<1.6)continue; // Öffnung für den Schacht
        up?idx.push(a,d,b,b,d,e):idx.push(a,b,d,b,e,d)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,M.rock);this.g.add(m)};
    mk(H,true);mk(C,false);this.ceil=(x,z)=>{const f=field(x,z);return rawFloor(x,z,f)+rise(x,z,f)};
  }
  buildShaft(){
    const b=new Builder(),y1=this.ceil(0,0)-1,y2=CAVE_DEPTH-.3,h=y2-y1,m=(y1+y2)/2;
    for(const s of[-1,1]){b.box('rock','#6b4a3e',.3,h,3.8,s*1.78,m,0);b.box('rock','#6b4a3e',3.8,h,.3,0,m,s*1.78)}
    for(let y=y1+.4;y<y2;y+=2.2){for(const s of[-1,1]){b.box('metal',DK,3.3,.14,.1,0,y,s*1.6);b.box('metal',DK,.1,.14,3.3,s*1.6,y,0)}}
    for(let y=y1+1.5;y<y2;y+=4.4)b.box('glow','#ffd9a0',.7,.1,.05,0,y,-1.58);
    for(const s of[-1,1])b.box('metal',ST,.1,CAVE_DEPTH,.1,s*1.42,CAVE_DEPTH/2,-1.38);this.g.add(b.mesh());
  }
  buildDeco(){
    this.glowM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.25,flatShading:true,emissive:0x2c86b0,emissiveIntensity:.75});
    const r=rng(77),b=new Builder(),fy=(x,z)=>this.floorH(this.x+x,this.z+z)-this.y0,h=new Builder();this.solid=[];this.lamps=[];this.blue=[];
    // Tropfsteine, nie im Laufweg
    for(let n=0,i=0;n<70&&i<1500;i++){const x=X0+r()*NX*G,z=Z0+r()*NZ*G,f=field(x,z);if(f<.5||Math.hypot(x,z)<4)continue;const s=.5+r()*1.7,wd=.13+s*.13;
      b.add('rock',new THREE.ConeGeometry(wd*1.3,s*1.5,7),'#80655a',x,this.ceil(x,z)-s*.62,z,Math.PI);if(f<2.2&&r()<.6)b.add('rock',new THREE.ConeGeometry(wd*1.5,s,7),'#765548',x,fy(x,z)+s*.42,z,(r()-.5)*.2);n++}
    // Große Kristalle
    for(const [x,z,s] of CRYST){const y=fy(x,z);for(let i=0;i<7;i++){const a=i*.9+r(),l=s*(.6+r()*.9),q=i?.35+r()*.45:0;h.add('crystal',new THREE.CylinderGeometry(0,l*.17,l,6),i%2?'#8fdcff':'#c4f0ff',x+Math.cos(a)*s*.3*(i?1:0),y+l*.38,z+Math.sin(a)*s*.3*(i?1:0),Math.sin(a)*q,0,-Math.cos(a)*q)}
      this.solid.push([x,z,s*.45]);this.blue.push([this.x+x,this.y0+y+s*1.1,this.z+z,2.5+s*1.6,0x58c8f0])}
    const cr=new THREE.Mesh(h.geo('crystal'),this.glowM);this.g.add(cr);
    const put=(t,x,z,ry=0,s=0)=>{const m=PIECES[t]();m.traverse(o=>{const u=o.geometry?.attributes.aUv;if(u)for(let i=0;i<u.count;i++)u.setZ(i,Math.floor(u.getZ(i)+.1))}); // Brandts Sachen sind nicht neu: mit Staub
      m.position.set(x,fy(x,z),z);m.rotation.y=ry;this.g.add(m);if(s)this.solid.push([x,z,s]);return m};
    for(const [x,z] of LAMPS){put('lamp',x,z,0,.12);this.lamps.push([this.x+x,this.y0+fy(x,z)+1.75,this.z+z])}
    // Kabel von Lampe zu Lampe
    [[1.4,1.6],...LAMPS].reduce((p,q)=>{const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.8);let o=null;for(let i=0;i<=n;i++){const x=lerp(p[0],q[0],i/n),z=lerp(p[1],q[1],i/n)+Math.sin(i*1.3)*.12,v=new THREE.Vector3(x,fy(x,z)+.03,z);if(o){const d=v.clone().sub(o),g=new THREE.CylinderGeometry(.022,.022,d.length()+.02,5);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));b.add('matte',g,DK,(o.x+v.x)/2,(o.y+v.y)/2,(o.z+v.z)/2)}o=v}return q});
    // Brandts Lager
    const [cx,cz]=CAMP;put('bed',cx+3,cz+3.6,.5,.7);put('crate',cx-1.6,cz+3.4,.3,.55);put('crate',cx+4.2,cz+.8,1.2,.55);
    const lx=cx+1.6,lz=cz+1.4,ly=fy(lx,lz);b.box('matte',W2,.8,.72,.55,lx,ly+.36,lz,0,-.4);b.box('matte','#5c4632',.36,.04,.27,lx,ly+.75,lz,0,-.2);b.box('matte','#efe6d2',.32,.035,.24,lx,ly+.775,lz,0,-.2);b.box('glow','#ffcf8f',.07,.12,.07,lx+.3,ly+.78,lz-.1);this.solid.push([lx,lz,.5]);this.logY=ly+.78;
    // Leere Tauchhalterung und Seil ins Wasser
    const ex=-1.2,ez=61.5,ey=fy(ex,ez);b.cyl('metal',OR,.05,.05,1.3,ex,ey+.6,ez);this.solid.push([ex,ez,.1]);{const a=new THREE.Vector3(ex,ey+1.1,ez),c=new THREE.Vector3(LAKE[0]+1.5,WATER-.7,LAKE[1]),d=c.clone().sub(a),g=new THREE.CylinderGeometry(.025,.025,d.length(),5);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize()));a.add(c).multiplyScalar(.5);b.add('matte',g,'#d8c9a6',a.x,a.y,a.z)}
    this.g.add(b.mesh());
    const wg=new THREE.PlaneGeometry(21,21,26,26);wg.rotateX(-Math.PI/2);this.water=new THREE.Mesh(wg,new THREE.MeshStandardMaterial({color:0x1c7580,roughness:.12,metalness:.1,transparent:true,opacity:.72,emissive:0x0b4650,emissiveIntensity:.7,depthWrite:false}));this.water.position.set(LAKE[0],WATER,LAKE[1]);this.water.renderOrder=2;this.g.add(this.water);
  }
}
const FOG=new THREE.Color('#12292d'),HEMI=new THREE.Color('#7fb0b4'),MOTE=new THREE.Color('#9fd6da'),BLUE=new THREE.Color('#4a5a62');
