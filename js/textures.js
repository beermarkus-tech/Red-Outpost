// Oberflächen der Bauwerke: alle Sorten liegen in zwei Texturstapeln, so bleibt es bei einem Material für alles
import * as THREE from '../vendor/three.min.js';

const SORTEN=['kunststoff','verbund','alu','noppen','beton','stoff','solar','keramik'],N=1024;
export const T=Object.fromEntries(SORTEN.map((n,i)=>[n,i]));
export const KACHEL=[.8,1.5,1,.6,2,.27,1.1,1.1]; // Meter je Kachel
// Himmel für Spiegelungen: Horizont, Zenit, Boden; x = Stärke draußen, y = Raumlicht
export const spiegel={uHor:{value:new THREE.Color('#c08a66')},uZen:{value:new THREE.Color('#806050')},uBod:{value:new THREE.Color('#6d3a26')},uRef:{value:new THREE.Vector2(1,0)}};

const stapel=(n,t,data)=>{const a=new THREE.DataArrayTexture(data,n,n,t);a.format=THREE.RGBAFormat;a.wrapS=a.wrapT=THREE.RepeatWrapping;a.magFilter=THREE.LinearFilter;a.minFilter=THREE.LinearMipmapLinearFilter;a.generateMipmaps=true;a.needsUpdate=true;return a};
// Bis die Bilder da sind (oder falls sie fehlen): glatte, neutrale Fläche. x/y Neigung, z Metall
const uT={tA:{value:stapel(1,1,new Uint8Array([180,180,180,170]))},tB:{value:stapel(1,1,new Uint8Array([128,128,0,255]))}};

export async function ladeTexturen(aniso){
  const A=new Uint8Array(N*N*4*SORTEN.length),B=new Uint8Array(A.length),c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
  const lies=async(n,g)=>{const r=await fetch(`tex/${n}.jpg`);if(!r.ok)throw Error(n);const b=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none'});c.width=c.height=g;x.drawImage(b,0,0,g,g);b.close();return x.getImageData(0,0,g,g).data};
  for(let s=0;s<SORTEN.length;s++){
    const o=s*N*N*4,f=await lies(SORTEN[s]+'-farbe',N),k=await lies(SORTEN[s]+'-karten',N*2),Z=N*8;
    // Karten: vier Felder, oben Neigung x und y, unten Rauheit und Metall
    for(let y=0;y<N;y++)for(let i=0;i<N;i++){const p=o+(y*N+i)*4,q=(y*N+i)*4,a=y*Z+i*4,b=(y+N)*Z+i*4;
      A[p]=f[q];A[p+1]=f[q+1];A[p+2]=f[q+2];A[p+3]=k[b];B[p]=k[a];B[p+1]=k[a+N*4];B[p+2]=k[b+N*4];B[p+3]=255}
  }
  for(const [u,d] of[[uT.tA,A],[uT.tB,B]]){const t=stapel(N,SORTEN.length,d);t.anisotropy=aniso;u.value.dispose();u.value=t}
}

// Material mit Texturstapel. aUv: Meter/Kachel und Sorte (+0,3 = ohne Marsstaub); aRand: Abstand zur Mitte und halbe Größe der Fläche in Metern
export function bauMaterial(){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uT,spiegel);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aUv;attribute vec4 aRand;varying vec3 vT;varying vec4 vE;varying vec3 vO;varying float vUp;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
vT=aUv;vE=aRand;vO=position;vUp=normal.y;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
precision highp sampler2DArray;
uniform sampler2DArray tA,tB;uniform vec3 uHor,uZen,uBod;uniform vec2 uRef;
varying vec3 vT;varying vec4 vE;varying vec3 vO;varying float vUp;
vec3 roHimmel(vec3 d,float r){float w=.06+r*.75;vec3 c=mix(uHor,uZen,smoothstep(0.,1.,d.y));c=mix(uBod,c,smoothstep(-w,w,d.y));return c*uRef.x+mix(vec3(.10,.085,.07),vec3(1.,.86,.68),smoothstep(.2-r*.3,1.,d.y))*uRef.y;}`)
      .replace('#include <color_fragment>',`float roL=floor(vT.z+.1);bool roSauber=fract(vT.z+.1)>.25;vec4 roA=texture(tA,vec3(vT.xy,roL)),roB=texture(tB,vec3(vT.xy,roL));
vec3 roW=texture(tA,vec3(vO.xz*.23+vO.y*vec2(.19,.27),4.)).rgb;float roN=clamp((roW.g-.5)*3.,0.,1.);
vec3 roC=roA.rgb*roA.rgb;float roM=roB.z,roR=roA.a;
bool roAlu=abs(roL-2.)<.5,roHart=roL<3.5||roL>6.5;
vec2 roE=vE.zw-abs(vE.xy);float roD=min(roE.x,roE.y);
// Schrauben und Leiterbahnen zeigen ihr eigenes Metall, sonst gilt die Farbe des Bauteils
vec3 roF=vColor.rgb*roC*2.;if(!roAlu)roF=mix(roF,roC,roM);
roF*=mix(.90,1.,smoothstep(0.,.03,roD));if(!roSauber)roF*=.93+.14*roN;
// Marsstaub: unten an den Wänden und auf allem, was nach oben zeigt
float roS=vUp>.5?smoothstep(.55,.95,vUp)*.34*smoothstep(.2,.85,roN):smoothstep(.55,-.05,vO.y+(roN-.5)*.6)*.32;if(roL>4.5&&roL<6.5||abs(roL-3.)<.5)roS*=.35;if(roSauber)roS=0.;
roF=mix(roF,vec3(.40,.17,.085)*(.75+.5*roN),roS);roM*=1.-roS;roR=mix(roR,.95,roS);
diffuseColor.rgb*=roF;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=roR;').replace('#include <metalnessmap_fragment>','float metalnessFactor=roM;')
      .replace('#include <normal_fragment_maps>',`{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec2 tx=dFdx(vT.xy),ty=dFdy(vT.xy);
vec3 a=cross(dy,normal),b=cross(normal,dx),t=a*tx.x+b*ty.x,u=a*tx.y+b*ty.y;float l=max(dot(t,t),dot(u,u));
vec2 n=(roB.xy-.50196)*2.*(1.-roS*.6);
if(roHart)n+=sign(vE.xy)*smoothstep(vec2(min(.012,.3*min(vE.z,vE.w))),vec2(0.),roE)*.55; // Kanten wirken abgerundet
if(l>0.)normal=normalize(normal*sqrt(max(.05,1.-dot(n,n)))+(t*n.x-u*n.y)*inversesqrt(l)*faceDirection);}`)
      .replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
{vec3 r=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);radiance+=roHimmel(r,material.roughness);}`);
  };
  return m;
}

// Texturkoordinaten in Metern für ein Dreiecksnetz ohne Index. g: Grundform, P: fertige Punkte, p: Maße der Grundform
export function vermesse(g,P,sorte,out,rand,p,saat,sauber){
  const U=g.attributes.uv.array,n=U.length/2,k=KACHEL[sorte],typ=g.type,box=typ==='BoxGeometry',gross=sorte===T.verbund;
  let r=0,h=0;if(typ==='SphereGeometry'){r=p.radius*Math.PI*2;h=r/2}else if(typ==='TorusGeometry'){r=p.radius*Math.PI*2;h=p.tube*Math.PI*2}else if(typ==='CapsuleGeometry'){r=p.radius*Math.PI*2;h=p.height+p.radius*Math.PI}
  const len=Math.hypot,su=gross?0:(saat*.618)%1,sv=gross?0:(saat*.377)%1;
  for(let i=0;i<n;i+=3){
    let w=r,v=h;
    if(!r){ // Länge je u- und v-Einheit aus dem Dreieck selbst
      const a=i*2,q=i*3,u1=U[a+2]-U[a],v1=U[a+3]-U[a+1],u2=U[a+4]-U[a],v2=U[a+5]-U[a+1],D=u1*v2-u2*v1;
      if(Math.abs(D)>1e-9){const e=j=>P[q+3+j]-P[q+j],f=j=>P[q+6+j]-P[q+j],du=j=>(e(j)*v2-f(j)*v1)/D,dv=j=>(f(j)*u1-e(j)*u2)/D;w=len(du(0),du(1),du(2));v=len(dv(0),dv(1),dv(2))}
    }
    if(typ==='CylinderGeometry'&&[1,3,5].every(j=>U[i*2+j]%1===0))w=Math.PI*(p.radiusTop+p.radiusBottom); // Mantel: überall gleich breit, sonst Sprünge bei Kegeln
    // Kleine Paneele so schieben, dass keine Fuge durch die Mitte läuft
    const ou=gross&&w<=k*1.3?.5:su,ov=gross&&v<=k*1.3?.5:sv;
    for(let j=i;j<i+3;j++){const a=(U[j*2]-.5)*w,b=(U[j*2+1]-.5)*v;out.push(a/k+ou,-b/k+ov,sauber?sorte+.3:sorte);box?rand.push(a,b,w/2,v/2):rand.push(0,0,9,9)}
  }
}
