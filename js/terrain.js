// Endloses Marsgelände: Höhenfunktion plus Kacheln, die beim Laufen nachgeladen werden
import * as THREE from '../vendor/three.min.js';
import {clamp,lerp,smooth,hash2,noise} from './util.js';
import {WRECK} from './config.js';

export const CHUNK=96,GRID=2;
const VIEW=9;                       // Sichtweite in Kacheln
const LODS=[48,24,12,6];            // Unterteilungen je Detailstufe
const lodFor=d=>d<=1?0:d<=3?1:d<=5?2:3;

function crater(x,z){
  const C=340,ci=Math.floor(x/C),ck=Math.floor(z/C);let h=0;
  for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++){
    const a=ci+i,b=ck+k;if(hash2(a,b,71)>.55)continue;
    const r=18+hash2(a,b,72)*46,cx=(a+.2+hash2(a,b,73)*.6)*C,cz=(b+.2+hash2(a,b,74)*.6)*C;
    const d=Math.hypot(x-cx,z-cz)/r;if(d>1.9)continue;
    const depth=r*.2;
    h+=d<1?depth*(d*d*1.35-1)*1:depth*.35*Math.pow(1-(d-1)/.9,2);
  }
  return h;
}
// Rohe Höhe an einem Punkt
function raw(x,z){
  const wx=x+noise(x/170,z/170,5)*40,wz=z+noise(x/170,z/170,6)*40;
  let hills=noise(wx/260,wz/260,1)*15+noise(wx/95,wz/95,2)*4.5;
  const m=smooth(.02,.5,noise(x/780+.37,z/780+.71,3));
  const rid=1-Math.abs(noise(wx/210,wz/210,4));
  let mesa=smooth(.45,.8,rid)*62+rid*24+noise(wx/40,wz/40,8)*5;
  hills+=mesa*m+crater(x,z);
  // Landeplatz und Wrack liegen auf sanftem Boden
  const f=Math.min(smooth(45,230,Math.hypot(x,z)),smooth(25,110,Math.hypot(x-WRECK.x,z-WRECK.z)));
  hills=lerp(noise(x/120,z/120,9)*1.6,hills,f);
  return hills+noise(x/23,z/23,7)*.55*lerp(.35,1,f);
}
const cache=new Map();
function gridH(i,k){
  const key=(i+500000)*1000003+(k+500000);let v=cache.get(key);
  if(v===undefined){if(cache.size>60000)cache.clear();v=raw(i*GRID,k*GRID);cache.set(key,v)}
  return v;
}
// Höhe genau auf den sichtbaren Dreiecken der feinsten Stufe
export function groundH(x,z){
  const gx=x/GRID,gz=z/GRID,i=Math.floor(gx),k=Math.floor(gz),u=gx-i,v=gz-k;
  const b=gridH(i+1,k),c=gridH(i,k+1);
  if(u+v<=1){const a=gridH(i,k);return a+(b-a)*u+(c-a)*v}
  const d=gridH(i+1,k+1);return d+(c-d)*(1-u)+(b-d)*(1-v);
}
export function groundNormal(x,z,out){
  const e=1.2;return out.set(groundH(x-e,z)-groundH(x+e,z),2*e,groundH(x,z-e)-groundH(x,z+e)).normalize();
}

function tileNoise(n,seed,base,oct){
  const a=new Float32Array(n*n);
  for(let o=0,amp=1,f=base;o<oct;o++,amp*=.55,f*=2)
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x/n*f,v=y/n*f,xi=u|0,yi=v|0,uf=u-xi,vf=v-yi,su=uf*uf*(3-2*uf),sv=vf*vf*(3-2*vf);
      const g=(p,q)=>hash2(p%f,q%f,seed+o);
      a[y*n+x]+=amp*lerp(lerp(g(xi,yi),g(xi+1,yi),su),lerp(g(xi,yi+1),g(xi+1,yi+1),su),sv);
    }
  let lo=1e9,hi=-1e9;for(const v of a){if(v<lo)lo=v;if(v>hi)hi=v}
  for(let i=0;i<a.length;i++)a[i]=(a[i]-lo)/(hi-lo);return a;
}
function packTex(n,h,str,aniso){
  const d=new Uint8Array(n*n*4),w=n-1;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,dx=(h[y*n+((x-1)&w)]-h[y*n+((x+1)&w)])*str,dy=(h[((y-1)&w)*n+x]-h[((y+1)&w)*n+x])*str;
    d[i*4]=h[i]*255;d[i*4+1]=clamp(dx*.5+.5,0,1)*255;d[i*4+2]=clamp(dy*.5+.5,0,1)*255;d[i*4+3]=255;
  }
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;t.needsUpdate=true;return t;
}

export class Terrain{
  constructor(scene,aniso=4){
    this.group=new THREE.Group();scene.add(this.group);
    this.chunks=new Map();this.queue=[];this.cx=null;this.cz=null;
    const N=256,grit=packTex(N,tileNoise(N,11,8,5),5,aniso);
    const wn=tileNoise(N,31,3,3),rip=new Float32Array(N*N);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const p=(y/N*9+(wn[y*N+x]-.5)*2.1)*Math.PI*2;rip[y*N+x]=Math.pow(.5+.5*Math.sin(p),1.6)}
    this.grit=grit;const ripple=packTex(N,rip,3.2,aniso);
    this.mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.97,metalness:0});
    this.mat.onBeforeCompile=s=>{
      s.uniforms.tGrit={value:grit};s.uniforms.tRip={value:ripple};
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;vWN=normal;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vWP;varying vec3 vWN;uniform sampler2D tGrit;uniform sampler2D tRip;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
vec3 wn=normalize(vWN);float steep=smoothstep(.86,.66,wn.y);float dist=length(vWP-cameraPosition);
vec4 g1=texture2D(tGrit,vWP.xz*.31);vec4 g2=texture2D(tGrit,vWP.xz*.043+.37);vec4 g3=texture2D(tGrit,vWP.xz*.0071+.11);
vec4 rp=texture2D(tRip,(mat2(.8,-.6,.6,.8)*vWP.xz)*.12);
float nearF=1.-smoothstep(35.,150.,dist);
float ripA=nearF*smoothstep(.42,.62,g3.r)*(1.-steep)*smoothstep(.93,.985,wn.y);
vec2 side=abs(wn.x)>abs(wn.z)?vWP.zy:vWP.xy;vec4 rk=texture2D(tGrit,side*vec2(.05,.16));
float band=.5+.5*sin(vWP.y*1.15+g2.r*5.+rk.r*3.);
vec3 rockC=mix(vec3(.17,.082,.05),vec3(.38,.19,.115),band*.75+rk.r*.3);
diffuseColor.rgb*=.74+.34*g1.r*nearF+.17*(1.-nearF)+.32*(g2.r-.5)+.45*(g3.r-.5);
diffuseColor.rgb*=1.+ripA*(rp.r-.4)*.2;
diffuseColor.rgb=mix(diffuseColor.rgb,rockC*(.65+.6*rk.r),steep);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
vec2 dn=(g1.gb-.5)*.75*nearF+(g2.gb-.5)*.6+(rp.gb-.5)*mat2(.8,-.6,.6,.8)*ripA*1.1;dn+=(rk.gb-.5)*steep*1.6;
vec3 nn=normalize(wn+vec3(dn.x,0.,dn.y));normal=normalize((viewMatrix*vec4(nn,0.)).xyz);`);
    };
    this.index=LODS.map(n=>{const w=n+3,a=[];for(let k=0;k<w-1;k++)for(let i=0;i<w-1;i++){const p=k*w+i;a.push(p,p+w,p+1,p+1,p+w,p+w+1)}return new THREE.BufferAttribute(new Uint16Array(a),1)});
  }
  build(cx,cz,lod){
    const n=LODS[lod],st=CHUNK/n,w=n+3,x0=cx*CHUNK,z0=cz*CHUNK,W=n+3;
    const H=new Float32Array(W*W);
    for(let k=0;k<W;k++)for(let i=0;i<W;i++)H[k*W+i]=raw(cx*CHUNK+(i-1)*st,cz*CHUNK+(k-1)*st);
    const pos=new Float32Array(w*w*3),nor=new Float32Array(w*w*3),col=new Float32Array(w*w*3);
    let lo=1e9,hi=-1e9;
    for(let k=0;k<w;k++)for(let i=0;i<w;i++){
      const ci=clamp(i,1,n+1),ck=clamp(k,1,n+1),sk=ci!==i||ck!==k,p=(k*w+i)*3,h=H[ck*W+ci];
      const dx=H[ck*W+ci-1]-H[ck*W+ci+1],dz=H[(ck-1)*W+ci]-H[(ck+1)*W+ci],l=1/Math.hypot(dx,2*st,dz);
      const x=(ci-1)*st,z=(ck-1)*st;
      pos[p]=x;pos[p+1]=sk?h-1.5-st:h;pos[p+2]=z;nor[p]=dx*l;nor[p+1]=2*st*l;nor[p+2]=dz*l;
      const v=noise((x0+x)/150,(z0+z)/150,21)*.5+.5,q=smooth(-8,14,h)*.35+v*.65;
      col[p]=lerp(.40,.60,q);col[p+1]=lerp(.185,.315,q);col[p+2]=lerp(.105,.185,q);
      if(h<lo)lo=h;if(h>hi)hi=h;
    }
    const g=new THREE.BufferGeometry();g.setIndex(this.index[lod]);
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(CHUNK/2,(lo+hi)/2,CHUNK/2),Math.hypot(CHUNK*.71,(hi-lo)/2+4));
    const m=new THREE.Mesh(g,this.mat);m.position.set(x0,0,z0);m.receiveShadow=true;m.matrixAutoUpdate=false;m.updateMatrix();return m;
  }
  // budget: Millisekunden pro Bild fürs Nachladen
  update(x,z,budget=3){
    const cx=Math.floor(x/CHUNK),cz=Math.floor(z/CHUNK);
    if(cx!==this.cx||cz!==this.cz){
      this.cx=cx;this.cz=cz;this.queue=[];
      for(const [k,c] of this.chunks)if(Math.hypot(c.cx-cx,c.cz-cz)>VIEW+1.5){this.group.remove(c.mesh);c.mesh.geometry.dispose();this.chunks.delete(k)}
      for(let i=-VIEW;i<=VIEW;i++)for(let k=-VIEW;k<=VIEW;k++){
        const d=Math.hypot(i,k);if(d>VIEW+.3)continue;
        const lod=lodFor(Math.max(Math.abs(i),Math.abs(k))),c=this.chunks.get((cx+i)+','+(cz+k));
        if(!c||c.lod!==lod)this.queue.push({cx:cx+i,cz:cz+k,lod,d});
      }
      this.queue.sort((a,b)=>b.d-a.d);
    }
    const t=performance.now();
    while(this.queue.length&&performance.now()-t<budget){
      const q=this.queue.pop(),key=q.cx+','+q.cz,old=this.chunks.get(key);
      const mesh=this.build(q.cx,q.cz,q.lod);this.group.add(mesh);
      if(old){this.group.remove(old.mesh);old.mesh.geometry.dispose()}
      this.chunks.set(key,{cx:q.cx,cz:q.cz,lod:q.lod,mesh});
    }
    return this.queue.length;
  }
}
