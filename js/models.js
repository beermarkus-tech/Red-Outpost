// Alle 3D-Modelle, komplett im Code gebaut
import * as THREE from '../vendor/three.min.js';
import {noise,rng} from './util.js';
import {T,bauMaterial,vermesse} from './textures.js';

export const M={
  bau:bauMaterial(), // alles Gebaute, Oberfläche je Teil aus textures.js
  rock:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96}),
  crystal:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.25,metalness:.1,flatShading:true}),
  glow:new THREE.MeshBasicMaterial({vertexColors:true}),
  glass:new THREE.MeshStandardMaterial({color:0x9fb9c4,roughness:.08,metalness:.2,transparent:true,opacity:.2,depthWrite:false}),
  ghostOk:new THREE.MeshBasicMaterial({color:0x7dffb0,transparent:true,opacity:.32,depthWrite:false}),
  ghostNo:new THREE.MeshBasicMaterial({color:0xff5a4a,transparent:true,opacity:.32,depthWrite:false})
};
// Körnung für Felsen, dieselbe Textur wie beim Boden
export function rockDetail(tex){
  M.rock.onBeforeCompile=s=>{
    s.uniforms.tGrit={value:tex};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRP;varying vec3 vRN;').replace('#include <begin_vertex>',`#include <begin_vertex>
vec4 rp4=vec4(position,1.);vec3 rn3=normal;
#ifdef USE_INSTANCING
rp4=instanceMatrix*rp4;rn3=mat3(instanceMatrix)*rn3;
#endif
vRP=(modelMatrix*rp4).xyz;vRN=normalize(rn3);`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRP;varying vec3 vRN;uniform sampler2D tGrit;').replace('#include <color_fragment>',`#include <color_fragment>
vec3 rw=abs(normalize(vRN));rw=pow(rw,vec3(3.));rw/=rw.x+rw.y+rw.z;
vec4 ra=texture2D(tGrit,vRP.zy*.42)*rw.x+texture2D(tGrit,vRP.xz*.42)*rw.y+texture2D(tGrit,vRP.xy*.42)*rw.z;
vec4 rb=texture2D(tGrit,vRP.zy*1.7)*rw.x+texture2D(tGrit,vRP.xz*1.7)*rw.y+texture2D(tGrit,vRP.xy*1.7)*rw.z;
diffuseColor.rgb*=.42+.75*ra.r+.38*rb.r;`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
vec2 rd=(ra.gb-.5)*2.1+(rb.gb-.5)*1.3;normal=normalize(normal+(viewMatrix*vec4(rd.x,(rd.x+rd.y)*.5,rd.y,0.)).xyz);`);
  };
}
const m4=new THREE.Matrix4(),e=new THREE.Euler(),q=new THREE.Quaternion();
// Welche Oberfläche passt zu welchem Teil? art 'matte' oder 'metal', dazu Farbe und Größe
const FEST={'#3b3e44':T.keramik,'#8d8178':T.beton,'#7c6f66':T.beton,'#55565c':T.noppen,'#5d6068':T.noppen,'#27304a':T.solar};
const STOFF=['#33343a','#5f6f7d','#d9d3c8','#54555c','#5d5e66','#4a4b52','#c9bfb2','#5c4632','#efe6d2','#d8c9a6'];
function sorte(art,farbe,g,sx,sy,sz){
  if(farbe in FEST)return FEST[farbe];
  if(art==='metal')return farbe===OR||farbe===W2?T.kunststoff:T.alu;
  if(STOFF.includes(farbe))return T.stoff;
  g.computeBoundingBox();const b=g.boundingBox,d=[(b.max.x-b.min.x)*sx,(b.max.y-b.min.y)*sy,(b.max.z-b.min.z)*sz].sort((a,c)=>c-a);
  return d[0]>1.2&&d[1]>.6?T.verbund:T.kunststoff;
}
// Sammelt Teile und verschmilzt sie je Material zu einem Netz
export class Builder{
  constructor(){this.p={};this.t=null;this.n=0;this.sauber=false} // t: Oberfläche fest vorgeben, sauber: ohne Marsstaub
  add(mat,geo,color,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
    const g=geo.index?geo.toNonIndexed():geo.clone();
    m4.compose(new THREE.Vector3(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),new THREE.Vector3(sx,sy,sz));g.applyMatrix4(m4);
    const bau=mat==='matte'||mat==='metal',t=bau?this.t??sorte(mat,color,geo,sx,sy,sz):0;if(bau)mat='bau';
    const b=this.p[mat]||(this.p[mat]={pos:[],nor:[],col:[],uv:[],rand:[]}),n=g.attributes.position.count,c=new THREE.Color(color);
    const P=g.attributes.position.array,N=g.attributes.normal.array;
    for(let i=0;i<n*3;i++){b.pos.push(P[i]);b.nor.push(N[i])}
    for(let i=0;i<n;i++)b.col.push(c.r,c.g,c.b);
    if(bau)vermesse(g,P,t,b.uv,b.rand,geo.parameters,++this.n,this.sauber);
    return this;
  }
  box(mat,c,w,h,d,x,y,z,rx=0,ry=0,rz=0){return this.add(mat,new THREE.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz)}
  cyl(mat,c,r1,r2,h,x,y,z,rx=0,ry=0,rz=0,seg=14){return this.add(mat,new THREE.CylinderGeometry(r1,r2,h,seg),c,x,y,z,rx,ry,rz)}
  geo(mat){const b=this.p[mat],g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(b.col,3));
    if(mat==='bau'){g.setAttribute('aUv',new THREE.Float32BufferAttribute(b.uv,3));g.setAttribute('aRand',new THREE.Float32BufferAttribute(b.rand,4))}return g}
  mesh(){const G=new THREE.Group();for(const k in this.p){const m=new THREE.Mesh(this.geo(k),M[k]);m.castShadow=k!=='glass'&&k!=='glow';m.receiveShadow=k!=='glow';if(k==='glass')m.renderOrder=3;G.add(m)}return G}
}
const W='#dedcd6',W2='#a8acae',OR='#d9692b',DK='#33343a',ST='#8d939a';

function rockGeo(seed,detail,sy=1,rough=.35){
  const g=new THREE.IcosahedronGeometry(1,detail),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const n=1+noise(x*1.3+seed*7.1+z*.7,y*1.3-z*1.1,seed)*rough*1.5+noise(x*3+y*2,z*3+seed,seed+3)*rough*.4;
    p.setXYZ(i,x*n,y*n*sy,z*n);
  }
  g.computeVertexNormals();
  // Kanten nur halb weichzeichnen: natürlicher als reine Facetten
  const N=g.attributes.normal,sum=new Map(),key=i=>p.getX(i).toFixed(3)+p.getY(i).toFixed(3)+p.getZ(i).toFixed(3);
  for(let i=0;i<p.count;i++){const k=key(i),v=sum.get(k)||new THREE.Vector3();v.x+=N.getX(i);v.y+=N.getY(i);v.z+=N.getZ(i);sum.set(k,v)}
  for(let i=0;i<p.count;i++){const v=sum.get(key(i)).clone().normalize();v.multiplyScalar(1.5);v.x+=N.getX(i);v.y+=N.getY(i);v.z+=N.getZ(i);v.normalize();N.setXYZ(i,v.x,v.y,v.z)}
  return g;
}
function paintRock(b,geo,top,bot){ // oben staubig, unten dunkel
  const g=geo,P=g.attributes.position.array,N=g.attributes.normal.array,t=new THREE.Color(top),o=new THREE.Color(bot),c=new THREE.Color();
  const r=b.p.rock||(b.p.rock={pos:[],nor:[],col:[]});
  for(let i=0;i<P.length;i+=3){r.pos.push(P[i],P[i+1],P[i+2]);r.nor.push(N[i],N[i+1],N[i+2]);c.copy(o).lerp(t,Math.max(0,Math.min(1,N[i+1]*.7+.35)));r.col.push(c.r,c.g,c.b)}
}
function vein(seed,colors,n,glow,spiky){
  const b=new Builder(),r=rng(seed*991);paintRock(b,rockGeo(seed,2,.72,.3),'#80594a','#3f2c26');
  for(let i=0;i<n;i++){
    const a=r()*6.28,h=.12+r()*.62,rad=Math.sqrt(1-h*h)*.86,s=.13+r()*.17,x=Math.cos(a)*rad,z=Math.sin(a)*rad,y=h*.72;
    const g=spiky?new THREE.CylinderGeometry(0,s*.62,s*3.4,5):new THREE.DodecahedronGeometry(s*1.15,0);
    b.add('crystal',g,colors[i%colors.length],x,y,z,Math.sin(a)*.9+(r()-.5)*.5,0,-Math.cos(a)*.9+(r()-.5)*.5);
  }
  if(glow){const c=b.p.crystal.col;for(let i=0;i<c.length;i++)c[i]*=glow}
  return b;
}
// Sorten in der Landschaft: je Sorte eine Liste [Geometrie,Material]
function natureGeos(){
  const single=(f)=>{const b=new Builder();f(b);return Object.keys(b.p).map(k=>[b.geo(k),M[k]])};
  return {
    boulder:single(b=>paintRock(b,rockGeo(3,2,.8,.4),'#8d6551','#46322a')),
    boulder2:single(b=>paintRock(b,rockGeo(8,2,1.15,.5),'#7d5a4a','#3b2b26')),
    pebble:single(b=>paintRock(b,rockGeo(5,0,.65,.3),'#875c48','#4c342a')),
    stein:single(b=>paintRock(b,rockGeo(6,1,.7,.35),'#b98d72','#694a3b')),
    oxit:single(b=>{const r=rng(5);for(let i=0;i<6;i++)b.add('crystal',new THREE.CylinderGeometry(0,.3,1.5,5),i%2?'#8fdcff':'#d2f3ff',(r()-.5)*.8,.35,(r()-.5)*.8,(r()-.5)*1.3,0,(r()-.5)*1.3)}),
    metall:single(b=>{b.box('metal','#aeb6bd',1.5,.09,.9,0,.12,0,.12,.3,.1);b.box('metal',OR,.7,.07,.5,.3,.26,.1,.3,1,-.2);b.cyl('metal',ST,.09,.09,1.7,-.2,.2,-.2,0,.4,1.45)}),
  };
}
export function buildNature(){
  const g=natureGeos();
  const mk=v=>Object.keys(v.p).map(k=>[v.geo(k),M[k]]);
  g.oxitader=mk(vein(11,['#7fd6ff','#c9f1ff','#a5e4ff'],15,1.25,true));
  g.eisenader=mk(vein(12,['#5b2a26','#8a5a50','#b9a7a0'],17,1.2,false));
  g.silikatader=mk(vein(14,['#a8dcb4','#e4f7e6','#8cc79c'],14,1.05,true));
  return g;
}

/* ---------- Landekapsel ---------- */
export const CAPS={r:1.72,floor:.42,door:.62};
export function capsule(){
  const G=new THREE.Group(),b=new Builder(),n=12,R=CAPS.r+.1,H=2.35,sw=2*R*Math.tan(Math.PI/n)+.03;
  b.cyl('metal',DK,R+.12,R-.25,.4,0,.2,0,0,0,0,24);b.cyl('matte','#55565c',CAPS.r,CAPS.r,.03,0,CAPS.floor-.005,0,0,0,0,24);
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,x=-Math.sin(a)*R,z=-Math.cos(a)*R;if(i===0)continue;
    b.box('matte',i%3===0?OR:W,sw,H,.1,x,CAPS.floor+H/2,z,0,a,0);
    b.box('metal',ST,.07,H,.16,-Math.sin(a+Math.PI/n)*(R+.03),CAPS.floor+H/2,-Math.cos(a+Math.PI/n)*(R+.03),0,a+Math.PI/n,0);
    b.box('matte',W2,sw*.72,.75,.07,x*.955,CAPS.floor+.55,z*.955,0,a,0);
    if(i%2===0){b.box('metal',DK,sw*.6,.42,.12,x*.93,CAPS.floor+1.45,z*.93,0,a,0);b.box('glow',i===6?'#7fe0ff':'#ffb25e',sw*.42,.05,.02,x*.885,CAPS.floor+1.52,z*.885,0,a,0)}
  }
  // Türrahmen
  for(const s of[-1,1])b.box('metal',ST,.12,H,.18,s*(sw/2+.02),CAPS.floor+H/2,-R);
  b.add('matte',new THREE.CylinderGeometry(.75,R+.14,1.05,24,1),W,0,CAPS.floor+H+.52,0);b.cyl('metal',OR,.76,.76,.12,0,CAPS.floor+H+1.1,0);
  b.cyl('metal',DK,.05,.05,1.1,.3,CAPS.floor+H+1.6,.1);b.cyl('matte',W2,CAPS.r+.02,CAPS.r+.02,.04,0,CAPS.floor+H,0,0,0,0,24);b.cyl('glow','#ffe6c6',.34,.34,.03,0,CAPS.floor+H-.03,0);b.cyl('metal',OR,.42,.42,.02,0,CAPS.floor+H-.02,0);
  // Sitz
  b.box('matte',DK,.7,.14,.6,0,CAPS.floor+.42,.95);b.box('matte',DK,.7,.95,.14,0,CAPS.floor+.95,1.28,-.15);b.box('metal',ST,.2,.4,.4,0,CAPS.floor+.2,1);
  // Beine
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,x=Math.sin(a),z=Math.cos(a);b.box('metal',ST,.1,1.1,.1,x*2.1,.45,z*2.1,z*.7,0,-x*.7);b.cyl('metal',DK,.32,.36,.09,x*2.45,.03,z*2.45)}
  G.add(b.mesh());
  // Tür mit Bullauge, klappt nach außen als Rampe
  const d=new Builder(),w=sw-.04;
  d.box('matte',W,w,.78,.09,0,.39,0);d.box('matte',W,w,.42,.09,0,2.12,0);for(const s of[-1,1])d.box('matte',W,.14,1.2,.09,s*(w/2-.07),1.34,0);
  d.box('metal',OR,w,.07,.12,0,.8,0);d.box('metal',OR,w,.07,.12,0,1.9,0);d.box('glass','#fff',w-.26,1.1,.03,0,1.35,0);
  const door=new THREE.Group();door.add(d.mesh());door.position.set(0,CAPS.floor,-R);G.add(door);G.userData.door=door;
  // Triebwerksflamme
  const fl=new THREE.Mesh(new THREE.ConeGeometry(.8,5,14,1,true),new THREE.MeshBasicMaterial({color:0xffc27a,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
  fl.rotation.x=Math.PI;fl.position.y=-2.4;fl.visible=false;G.add(fl);G.userData.flame=fl;return G;
}

/* ---------- Bauteile (Raster 3 m) ---------- */
const sockel=(b,w,d,x,y,z)=>b.box('metal',W2,w,.12,d,x,y,z); // Abschlussleiste am Boden
// Kleine Betriebsanzeige: grün läuft, rot fehlt Strom
function anzeige(G,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(.09,.05,.02),new THREE.MeshBasicMaterial({color:0x26313a}));m.position.set(x,y,z);G.add(m);G.userData.licht=m;return G}
export const PIECES={
  floor(){const b=new Builder();b.sauber=true;b.t=T.noppen;b.box('matte','#777c80',2.98,.2,2.98,0,-.1,0);b.t=null;b.box('metal',ST,2.7,.02,.05,0,.005,.75);b.box('metal',ST,2.7,.02,.05,0,.005,-.75);b.box('metal',ST,.05,.02,2.7,.75,.005,0);b.box('metal',ST,.05,.02,2.7,-.75,.005,0);
    b.sauber=false;b.box('matte','#7c6f66',2.9,1.6,2.9,0,-1,0);for(const x of[-1,1])for(const z of[-1,1])b.box('metal',DK,.22,3,.22,x*1.4,-1.6,z*1.4);return b.mesh()},
  wall(){const b=new Builder();b.box('matte',W,2.96,2.8,.14,0,1.4,0);for(const x of[-1.42,-.5,.5,1.42])b.box('metal',W2,.1,2.8,.22,x,1.4,0);b.box('metal',OR,2.96,.09,.19,0,2.3,0);sockel(b,2.98,.2,0,.06,0);return b.mesh()},
  window(){const b=new Builder();b.box('matte',W,2.96,1,.14,0,.5,0);b.box('matte',W,2.96,.55,.14,0,2.525,0);for(const x of[-1,1])b.box('matte',W,.4,1.3,.14,x*1.28,1.62,0);
    b.box('metal',DK,2.2,.08,.24,0,1.02,0);b.box('metal',DK,2.2,.08,.24,0,2.23,0);for(const x of[-1.06,0,1.06])b.box('metal',DK,.07,1.2,.2,x,1.62,0);b.box('glass','#fff',2.1,1.2,.04,0,1.62,0);sockel(b,2.98,.2,0,.06,0);return b.mesh()},
  door(){const b=new Builder();for(const x of[-1,1]){b.box('matte',W,.88,2.8,.14,x*1.04,1.4,0);b.box('metal',OR,.1,2.2,.3,x*.62,1.1,0)}b.box('matte',W,1.3,.62,.14,0,2.49,0);b.box('metal',OR,1.34,.1,.3,0,2.2,0);b.box('glow','#8dffc4',.3,.06,.32,0,2.35,0);
    const G=b.mesh();for(const s of[-1,1]){const l=new Builder();l.box('metal',ST,.58,2.14,.08,0,1.09,0);l.box('metal',DK,.05,1.7,.1,-s*.22,1.09,0);const p=l.mesh();p.position.set(s*.29,0,0);G.add(p);(G.userData.leaf||(G.userData.leaf=[])).push([p,s])}return G},
  roof(){const b=new Builder();b.box('matte',W,3.02,.16,3.02,0,2.88,0);b.box('matte',W2,2.5,.1,2.5,0,3,0);b.box('metal',DK,.12,.1,2.96,.9,2.78,0);b.box('metal',DK,.12,.1,2.96,-.9,2.78,0);b.box('glow','#ffe9cf',.9,.02,.12,0,2.795,0);return b.mesh()},
  gen(){const b=new Builder();b.sauber=true;b.box('matte',W,.85,.25,.7,0,.13,0);b.cyl('metal','#c6d6de',.3,.3,1,0,.75,0,0,0,0,18);b.cyl('metal',OR,.32,.32,.1,0,1.2,0);b.cyl('metal',DK,.12,.12,.3,0,1.4,0);b.box('metal',DK,.3,.35,.1,0,.75,.32);b.box('glow','#7fe0ff',.2,.05,.02,0,.82,.38);b.cyl('metal',ST,.05,.05,.9,.38,.6,.1);b.cyl('metal',ST,.05,.05,.9,-.38,.6,.1);return b.mesh()},
  smelter(){const b=new Builder(),K2='#3b3e44';b.sauber=true;b.box('matte',DK,1.1,.1,.9,0,.05,0);b.box('matte',W,1.2,.8,1,0,.5,0);b.box('matte',K2,.96,.62,.04,-.04,.47,.5);for(const s of[-1,1])for(let i=0;i<4;i++)b.box('metal',DK,.02,.03,.5,s*.6,.3+i*.09,0);b.box('metal',OR,1.22,.04,1.02,0,.8,0);b.box('metal',ST,1.24,.07,1.04,0,.93,0);
    b.cyl('matte',K2,.34,.44,.5,0,1.21,0,0,0,0,24);b.cyl('metal',ST,.36,.36,.05,0,1.48,0,0,0,0,24);b.cyl('metal',ST,.13,.13,.7,0,1.85,0,0,0,0,18);b.cyl('metal',DK,.17,.17,.06,0,2.2,0,0,0,0,18);
    b.box('metal',DK,.62,.42,.08,0,.5,.5);b.box('glow','#7fe0ff',.16,.05,.02,.51,.68,.505);
    const G=b.mesh(),g=new THREE.Mesh(new THREE.BoxGeometry(.5,.3,.02),new THREE.MeshBasicMaterial({color:0x2a0d05}));g.position.set(0,.5,.55);G.add(g);G.userData.fire=g;return G},
  solar(){const b=new Builder();b.sauber=true;for(const x of[-.8,.8]){b.cyl('metal',ST,.035,.035,.95,x,.4,-.35);b.cyl('metal',ST,.035,.035,.55,x,.2,.4);b.box('metal',DK,.3,.05,1.1,x,.02,0)}
    b.box('metal',ST,2.3,.05,1.5,0,.72,0,.35);b.box('metal','#27304a',2.2,.03,1.4,0,.755,.012,.35);
    const G=b.mesh(),d=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.4),new THREE.MeshStandardMaterial({color:0xa8674a,roughness:1,transparent:true,opacity:0,depthWrite:false}));d.rotation.x=-Math.PI/2+.35;d.position.set(0,.785,.022);d.visible=false;G.add(d);G.userData.staub=d;return G},
  battery(){const b=new Builder();b.sauber=true;b.box('metal',DK,.8,.08,.5,0,.04,0);b.box('matte',W,.76,1,.46,0,.58,0);for(const y of[.36,.62,.88])b.box('matte',W2,.6,.2,.03,0,y,.235);b.box('metal',OR,.78,.05,.48,0,1.05,0);b.cyl('metal',DK,.05,.05,.12,.2,1.13,0);b.cyl('metal',DK,.05,.05,.12,-.2,1.13,0);return anzeige(b.mesh(),.24,1,.24)},
  atm(){const b=new Builder();b.sauber=true;b.box('matte',W,.85,.2,.7,0,.1,0);b.box('matte',W,.7,.95,.55,0,.67,0);for(let i=0;i<6;i++)b.box('metal',DK,.5,.04,.03,0,.38+i*.09,.28);b.box('metal',OR,.72,.06,.57,0,1.12,0);b.cyl('metal','#c6d6de',.1,.1,.75,.42,.6,0,0,0,0,16);b.cyl('metal',ST,.16,.16,.35,0,1.3,0,0,0,0,18);b.cyl('metal',DK,.19,.19,.05,0,1.48,0,0,0,0,18);return anzeige(b.mesh(),.2,1,.285)},
  ice(){const b=new Builder();b.sauber=true;for(let i=0;i<3;i++){const a=i*2.094,x=Math.sin(a),z=Math.cos(a);b.cyl('metal',ST,.035,.045,2.1,x*.3,1,z*.3,-z*.27,0,x*.27);b.cyl('metal',DK,.13,.15,.05,x*.58,.03,z*.58)}
    b.box('matte',W,.42,.5,.42,0,1.75,0);b.box('metal',OR,.44,.06,.44,0,1.95,0);b.box('matte','#c4c8c8',.5,.35,.4,.5,.2,.35,0,.6);
    const G=b.mesh(),d=new Builder();d.sauber=true;d.cyl('metal',ST,.045,.045,1.6,0,.75,0);for(let i=0;i<7;i++)d.box('metal',DK,.24,.02,.07,0,.1+i*.17,0,.3,i*.8,0);const m=d.mesh();G.add(m);G.userData.dreh=m;return anzeige(G,0,1.75,.215)},
  water(){const b=new Builder();b.sauber=true;b.box('matte',W,.8,.75,.6,0,.38,0);b.box('metal',OR,.82,.05,.62,0,.75,0);b.cyl('glass','#fff',.2,.2,.6,-.16,1.08,0,0,0,0,20);b.cyl('crystal','#8fc6de',.17,.17,.38,-.16,.97,0,0,0,0,20);b.cyl('metal',ST,.21,.21,.05,-.16,1.4,0,0,0,0,20);b.cyl('metal',ST,.03,.03,.6,.22,1.05,0);b.box('metal',ST,.4,.05,.05,.03,1.36,0);b.box('metal',DK,.3,.22,.03,.15,.45,.3);return anzeige(b.mesh(),-.2,.6,.305)},
  beet(){const b=new Builder();b.sauber=true;b.box('matte',W,1.2,.42,.8,0,.21,0);b.box('metal',OR,1.22,.05,.82,0,.4,0);for(const x of[-.57,.57])for(const z of[-.37,.37])b.cyl('metal',ST,.018,.018,1.1,x,.95,z);b.box('metal',ST,1.2,.05,.8,0,1.5,0);b.box('glow','#ffd9f2',1,.02,.12,0,1.47,.15);b.box('glow','#ffd9f2',1,.02,.12,0,1.47,-.15);b.box('glass','#fff',1.12,1,.02,0,.95,-.38);
    const G=b.mesh(),r=rng(41),e=new Builder();e.sauber=true;e.box('rock','#5b3c2e',1.12,.04,.72,0,.43,0);const E=e.mesh();E.visible=false;G.add(E);G.userData.erde=E;G.userData.pflanzen={};
    for(const k of['salat','kartoffel']){const g=new THREE.Group();for(let i=0;i<8;i++){const p=new Builder(),n=k==='salat'?9:12;for(let j=0;j<n;j++){const a=j*2.4,h=k==='salat'?.04+j*.008:.08+j*.022,w=k==='salat'?.075:.045;p.add('rock',new THREE.SphereGeometry(1,6,4),j%2?(k==='salat'?'#7fb84a':'#4f8238'):(k==='salat'?'#9acb5c':'#639a45'),Math.sin(a)*.065,h,Math.cos(a)*.065,-.5*Math.cos(a),0,.5*Math.sin(a),w,.014,w)}
        const q=p.mesh();q.position.set(-.42+(i%4)*.28,.45,i<4?-.17:.17);q.rotation.y=r()*6;const t=new THREE.Group();t.add(q);g.add(t)}g.visible=false;G.add(g);G.userData.pflanzen[k]=g}
    return G},
  crate(){const b=new Builder();b.sauber=true;b.box('matte','#c4c8c8',1,.6,.65,0,.32,0);for(const y of[.14,.24,.34])for(const s of[-1,1]){b.box('matte','#b3b8b9',.62,.045,.02,0,y,s*.33);b.box('matte','#b3b8b9',.02,.045,.5,s*.505,y,0)}b.box('matte',OR,.14,.06,.01,.25,.47,.328);b.box('metal',OR,1.03,.07,.68,0,.62,0);for(const x of[-.4,.4])b.box('metal',DK,.08,.66,.69,x,.33,0);b.box('metal',ST,.2,.12,.04,0,.45,.35);return b.mesh()},
  bed(){const b=new Builder();b.sauber=true;b.box('metal',ST,.95,.12,2,0,.32,0);for(const x of[-.4,.4])for(const z of[-.9,.9])b.box('metal',DK,.07,.32,.07,x,.16,z);b.box('matte','#5f6f7d',.88,.16,1.9,0,.45,0);b.box('matte','#d9d3c8',.6,.12,.36,0,.57,-.7);b.box('matte',OR,.9,.06,.9,0,.55,.4);return b.mesh()},
  lamp(){const b=new Builder();b.sauber=true;b.cyl('metal',DK,.16,.2,.06,0,.03,0);b.cyl('metal',ST,.03,.03,1.5,0,.78,0);b.cyl('glow','#ffe2b4',.11,.15,.26,0,1.62,0);b.cyl('metal',DK,.17,.12,.07,0,1.78,0);return b.mesh()},
  antenna(){const b=new Builder();b.sauber=true;b.box('matte',W,.6,.4,.5,0,.2,0);b.cyl('metal',ST,.05,.08,3.6,0,2,0);b.add('metal',new THREE.SphereGeometry(.7,16,8,0,6.3,0,1.1),'#c9ced2',0,3.3,.35,-1.9,0,0);b.box('metal',DK,.05,.05,.7,0,3.35,.5,.35);b.box('glow','#ff5a3c',.09,.09,.09,0,3.86,0);return b.mesh()}
};

/* ---------- Verlassene Station (Signal) ---------- */
export function wreck(){
  const b=new Builder(),G=new THREE.Group();
  const seg=new THREE.CylinderGeometry(2.1,2.1,8,20,1,true);
  b.add('matte',seg,'#b5a698',0,1.1,0,0,0,Math.PI/2);for(const x of[-4,-1.4,1.4,4])b.add('metal',new THREE.TorusGeometry(2.14,.1,6,24),ST,x,1.1,0,0,Math.PI/2,0);
  b.add('matte',new THREE.SphereGeometry(2.08,18,10,0,6.3,0,1.57),'#a39585',-4,1.1,0,0,0,Math.PI/2);
  b.box('matte',OR,1.6,.3,.06,-1,2.35,1.68,-.65);
  b.box('metal','#27304a',2.6,.05,1.4,2,.12,4.4,.12,.5,.1);b.box('metal','#27304a',3,.05,1.5,-3,.7,5,.9,.25,.1);b.box('metal','#27304a',3,.05,1.5,-6.2,.35,4.2,.25,.7,-.12);b.cyl('metal',ST,.05,.05,2,-3,.5,5.3);
  b.box('matte','#8e877d',1,.7,.7,6.3,.3,2.2,.1,.6,.15);b.box('matte','#8e877d',.8,.6,.6,7,.25,1,-.1,.2,0);
  b.cyl('metal',ST,.06,.1,7,5.6,3.4,-2.2,.06,0,.05);b.box('metal',DK,1.4,.05,.05,5.4,6,-2.1);
  // Terminal
  b.box('matte',W2,.7,1,.45,5.2,.5,.9,0,-.5);b.box('metal',DK,.62,.42,.08,5.1,1.2,.98,-.35,-.5);b.box('glow','#6fdcff',.5,.3,.02,5.075,1.21,1.03,-.35,-.5);
  G.add(b.mesh());
  const l=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),new THREE.MeshBasicMaterial({color:0xff4a30}));l.position.set(5.4,7,-2.1);G.add(l);G.userData.beacon=l;
  G.userData.solid=[[-5,0,2],[-3.5,0,2],[-2,0,2],[-.5,0,2],[1,0,2],[2.5,0,2],[3.4,0,2],[6.3,2.2,.6],[7,1,.5],[5.2,.9,.45],[5.6,-2.2,.2],[-3,5,.9]];
  G.userData.term=[5.2,1.1,.9];return G;
}

/* ---------- Eisfeld bei der Kapsel ---------- */
export function eisfeld(ice,H){
  const b=new Builder(),r=rng(77),y0=H(ice.x,ice.z);
  for(let i=0;i<110;i++){const a=r()*6.28,d=Math.sqrt(r())*ice.r,x=Math.sin(a)*d,z=Math.cos(a)*d,s=.12+r()*.5*(1-d/ice.r*.6);b.add('crystal',new THREE.DodecahedronGeometry(1,0),i%3?'#dcebf0':'#b9d6e2',x,H(ice.x+x,ice.z+z)-y0,z,r()*.2,r()*6,r()*.2,s,.05+r()*.05,s*(.6+r()*.4))}
  b.cyl('metal',ST,.03,.03,2.4,0,1.2,-5);b.box('matte',OR,.7,.4,.02,.36,2.15,-5);
  const G=b.mesh();G.position.set(ice.x,y0,ice.z);return G;
}

/* ---------- Hand mit Werkzeug ---------- */
export function viewModel(){
  const G=new THREE.Group(),tool=new THREE.Group();
  const hand=()=>{const b=new Builder();b.sauber=true;b.cyl('matte','#c9bfb2',.056,.085,.55,0,-.02,.36,Math.PI/2);b.cyl('metal',OR,.066,.066,.035,0,-.02,.13,Math.PI/2);b.cyl('metal',ST,.06,.06,.03,0,-.02,.095,Math.PI/2);b.add('matte',new THREE.SphereGeometry(1,12,9),'#54555c',0,-.005,.02,0,0,0,.056,.042,.075);for(let i=0;i<4;i++){const x=-.039+i*.026;b.add('matte',new THREE.CapsuleGeometry(.0145,.05,3,8),'#5d5e66',x,.004,-.05,1.2);b.add('matte',new THREE.CapsuleGeometry(.0135,.035,3,8),'#4a4b52',x,-.028,-.072,.1)}b.add('matte',new THREE.CapsuleGeometry(.0165,.05,3,8),'#5d5e66',-.052,-.012,-.02,1.1,0,.5);return b.mesh()};
  const h=hand();tool.add(h);
  const pick=c=>{const b=new Builder();b.sauber=true;b.cyl('matte','#6b5648',.02,.024,.82,0,.2,-.03);b.cyl('metal',ST,.034,.034,.09,0,.56,-.03);
    b.add('metal',new THREE.CylinderGeometry(.006,.036,.33,6),c,0,.55,-.2,-1.72,0,0);b.add('metal',new THREE.CylinderGeometry(.012,.036,.24,6),c,0,.555,.1,1.72,0,0);const m=b.mesh();return m};
  const p1=pick('#7d5a49'),p2=pick('#dfe6ea');tool.add(p1,p2);G.add(tool);
  G.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false}});
  G.userData={tool,p1,p2};return G;
}
