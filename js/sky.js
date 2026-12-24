// Himmel, Sonne, Tageszeit, Staub und Sturm
import * as THREE from '../vendor/three.min.js';
import {spiegel} from './textures.js';
import {clamp,lerp,smooth,rng} from './util.js';
const C=h=>new THREE.Color(h);
const KEY=[ // Sonnenhöhe, Horizont, Zenit, Sonnenfarbe, Sonnenstärke, Umgebungslicht
  [-.25,C('#14121b'),C('#05050b'),C('#7f8fb5'),.7,.95],
  [-.06,C('#2a2229'),C('#0d0d18'),C('#8a9ab8'),.6,.95],
  [.03,C('#7c6259'),C('#2c2a38'),C('#ffb98a'),1.1,.9],
  [.18,C('#bd8a66'),C('#6e5648'),C('#ffd2a8'),2.7,1.25],
  [.6,C('#cf9d76'),C('#8d6c55'),C('#ffeedd'),3.5,1.5]];
export class Sky{
  constructor(scene){
    this.scene=scene;scene.fog=new THREE.FogExp2(0xc08a66,.0021);
    this.hor=C('#c08a66');this.zen=C('#806050');this.sunC=C('#fff');this.dir=new THREE.Vector3(0,1,0);
    this.sun=new THREE.DirectionalLight(0xffffff,3);const s=this.sun.shadow;this.sun.castShadow=true;s.mapSize.set(2048,2048);
    const c=s.camera;c.left=c.bottom=-34;c.right=c.top=34;c.near=1;c.far=220;s.bias=-.0004;s.normalBias=.05;scene.add(this.sun,this.sun.target);
    this.hemi=new THREE.HemisphereLight(0xd8a78a,0x6d3a26,1);scene.add(this.hemi);
    this.u={h:{value:this.hor},z:{value:this.zen},sd:{value:this.dir},night:{value:0},storm:{value:0},t:{value:0}};
    this.dome=new THREE.Mesh(new THREE.SphereGeometry(1000,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:this.u,
      vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader:`varying vec3 d;uniform vec3 h,z,sd;uniform float night,storm,t;
float H(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(h,z,1.-exp(-y*3.4));
float m=max(dot(v,sd),0.);float low=smoothstep(.35,-.02,sd.y)*smoothstep(-.3,-.02,sd.y);
vec3 halo=mix(vec3(1.,.86,.7),vec3(.42,.68,1.),low);float clear=1.-storm*.92;
c+=halo*(pow(m,7.)*.16+pow(m,60.)*.28+pow(m,900.)*.8)*clear*smoothstep(-.22,.02,sd.y);
c+=vec3(1.,.95,.88)*smoothstep(.99988,.99994,m)*6.*clear;
if(night>0.){vec3 q=v*170.;vec3 i=floor(q);float r=H(i);float s=step(.9972,r)*smoothstep(.5,.1,length(fract(q)-.5));
c+=s*night*clear*(.5+.5*sin(t*2.+r*900.)*.35)*vec3(.9,.95,1.)*smoothstep(.02,.2,v.y);
vec3 a=normalize(vec3(-.4,.55,-.6)),b=normalize(vec3(.6,.35,.5));float o=smoothstep(.99962,.99972,dot(v,a))+smoothstep(.99991,.99995,dot(v,b))*.7;c+=o*night*clear*vec3(.75,.68,.6)*(.7+.3*H(floor(v*300.)));}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));
    this.dome.frustumCulled=false;this.dome.renderOrder=-1;scene.add(this.dome);
    // Staub in der Luft
    const N=1400,p=new Float32Array(N*3),r=rng(3);for(let i=0;i<N*3;i++)p[i]=r()*40;
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
    this.du={o:{value:new THREE.Vector3()},w:{value:new THREE.Vector3()},c:{value:C('#fff')},a:{value:.3},s:{value:1}};
    this.dust=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:this.du,
      vertexShader:'uniform vec3 o,w;uniform float s;varying float f;void main(){vec3 p=mod(position+w-o,40.)-20.;f=smoothstep(20.,8.,length(p))*smoothstep(.4,1.5,length(p));vec4 v=viewMatrix*vec4(p+o,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(s*26./max(.3,-v.z),1.,9.);}',
      fragmentShader:'uniform vec3 c;uniform float a;varying float f;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(c,a*f*smoothstep(.5,.1,r));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
    this.dust.frustumCulled=false;scene.add(this.dust);
  }
  // tod: 0..1 (0,25 = Aufgang), storm 0..1, inside 0..1
  update(tod,storm,inside,pos,dt,time,wind){
    const a=(tod-.25)*Math.PI*2,el=Math.sin(a)*.8+.1;this.elev=el;
    this.dir.set(Math.cos(a)*.9,el,.42).normalize();
    let i=0;while(i<KEY.length-2&&el>KEY[i+1][0])i++;
    const A=KEY[i],B=KEY[i+1],k=clamp((el-A[0])/(B[0]-A[0]),0,1);
    this.hor.copy(A[1]).lerp(B[1],k);this.zen.copy(A[2]).lerp(B[2],k);this.sunC.copy(A[3]).lerp(B[3],k);
    const day=smooth(-.1,.2,el);
    if(storm>0){const st=C('#8a4a2c').multiplyScalar(.12+day*.75);this.hor.lerp(st,storm*.92);this.zen.lerp(this.hor,smooth(0,.35,storm))}
    this.sun.color.copy(this.sunC);this.sun.intensity=lerp(A[4],B[4],k)*(1-storm*.85);
    const d=el>-.03?this.dir:new THREE.Vector3(-.4,.55,-.6).normalize(); // nachts leuchtet Phobos
    this.sun.position.copy(pos).addScaledVector(d.y<.09?new THREE.Vector3(d.x,.09,d.z).normalize():d,110);
    const tx=68/2048;this.sun.target.position.set(Math.round(pos.x/tx)*tx,pos.y,Math.round(pos.z/tx)*tx);this.sun.position.add(this.sun.target.position).sub(pos);
    this.hemi.color.copy(this.hor).lerp(C('#ffffff'),.35);this.hemi.intensity=lerp(A[5],B[5],k)*(1-storm*.35)*lerp(1,.62,inside);
    // Was glatte Bauteile spiegeln: draußen der Himmel, drinnen das Raumlicht
    spiegel.uHor.value.copy(this.hor);spiegel.uZen.value.copy(this.zen);spiegel.uBod.value.setRGB(.30,.13,.07).multiplyScalar(.08+.75*day*(1-storm*.7));spiegel.uRef.value.set(1-inside*.8,inside*.55);
    this.scene.fog.color.copy(this.hor);this.scene.fog.density=lerp(.0021,.03,storm*storm);
    this.u.night.value=smooth(.05,-.12,el);if(el>.05)this.u.night.value=0;else this.u.night.value=clamp((.05-el)/.17,0,1);
    this.u.storm.value=storm;this.u.t.value=time;this.day=day;
    this.du.o.value.copy(pos);this.du.w.value.addScaledVector(wind,dt);for(const c of['x','y','z']){const v=this.du.w.value;v[c]=((v[c]%40)+40)%40}
    this.du.c.value.copy(this.hor).lerp(C('#ffe6cc'),.35*day);this.du.a.value=(.32+storm*.5)*(1-inside);this.du.s.value=1+storm*1.6;
  }
}
