// Alle Klänge werden live erzeugt, es gibt keine Audiodateien
import {clamp,lerp} from './util.js';
export class Audio{
  constructor(set){this.set=set;this.c=null;this.br=0;this.mus=8}
  start(){
    if(this.c){this.c.resume();return}const A=window.AudioContext||window.webkitAudioContext;if(!A)return;const c=this.c=new A();
    this.out=c.createGain();const cp=c.createDynamicsCompressor();this.out.connect(cp);cp.connect(c.destination);
    this.world=c.createBiquadFilter();this.world.type='lowpass';this.world.frequency.value=2600;this.world.connect(this.out);
    this.mg=c.createGain();this.mg.connect(this.out);
    const dl=c.createDelay(2),fb=c.createGain(),lp=c.createBiquadFilter();dl.delayTime.value=.61;fb.gain.value=.55;lp.frequency.value=1500;dl.connect(lp);lp.connect(fb);fb.connect(dl);dl.connect(this.mg);this.dl=dl;
    const n=c.createBuffer(1,c.sampleRate*4,c.sampleRate),d=n.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b=(b+.03*w)/1.03;d[i]=b*3.2}
    const w=c.createBuffer(1,c.sampleRate*2,c.sampleRate),e=w.getChannelData(0);for(let i=0;i<e.length;i++)e[i]=Math.random()*2-1;this.white=w;
    const loop=(buf,type,f,q,to)=>{const s=c.createBufferSource();s.buffer=buf;s.loop=true;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=c.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(to);s.start(0,Math.random()*2);return{f:fl,g:g.gain}};
    this.wind=loop(n,'bandpass',260,.7,this.world);this.hiss=loop(w,'bandpass',1700,3,this.world);this.brN=loop(w,'bandpass',900,1.1,this.out);this.hum=loop(n,'lowpass',120,4,this.out);this.jet=loop(n,'lowpass',700,.5,this.out);
    this.vol();
  }
  vol(){if(this.c){this.out.gain.value=this.set.vol;this.mg.gain.value=this.set.music?.5:0}}
  tone(f,d,type='sine',v=.1,f2=0,del=0,to){if(!this.c)return;const c=this.c,t=c.currentTime+del,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(to||this.out);o.start(t);o.stop(t+d+.05)}
  noise(d,v,f,q=1,del=0,f2=0){if(!this.c)return;const c=this.c,t=c.currentTime+del,s=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();s.buffer=this.white;fl.type='bandpass';fl.frequency.setValueAtTime(f,t);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t+d);fl.Q.value=q;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(fl);fl.connect(g);g.connect(this.out);s.start(t,Math.random());s.stop(t+d+.02)}
  step(floor){if(floor){this.tone(95,.09,'sine',.12,60);this.noise(.05,.07,1100)}else{this.noise(.13,.13,480+Math.random()*180,.8);this.noise(.07,.05,2100,1,.03)}}
  hit(){this.tone(1900+Math.random()*300,.09,'triangle',.07,900);this.tone(170,.1,'sine',.24,70);this.noise(.12,.3,1500,.7)}
  brk(){this.noise(.4,.4,600,.6,0,180);this.tone(110,.3,'sine',.25,45);for(let i=0;i<4;i++)this.noise(.06,.12,1400+Math.random()*900,1,.08+i*.07)}
  pick(){this.tone(620,.09,'sine',.07,880);this.noise(.06,.08,2300)}
  build(){this.tone(130,.16,'square',.05,80);this.noise(.12,.25,900);this.tone(440,.1,'triangle',.07,0,.1);this.tone(660,.16,'triangle',.07,0,.18)}
  craft(){for(let i=0;i<3;i++){this.tone(900+i*140,.07,'triangle',.06,500,i*.13);this.noise(.07,.14,1700,1,i*.13)}this.tone(740,.3,'sine',.07,0,.45)}
  ui(){this.tone(1100,.04,'sine',.03)}
  no(){this.tone(210,.13,'triangle',.09,160)}
  o2(){this.noise(.9,.16,2400,.8,0,900);this.tone(300,.5,'sine',.04,520)}
  door(){this.noise(.4,.13,1900,.9,0,600);this.tone(85,.28,'sawtooth',.025,120)}
  alarm(){this.tone(880,.13,'square',.035);this.tone(880,.13,'square',.035,0,.2)}
  goal(){[392,523,587,784].forEach((f,i)=>this.tone(f,.8,'sine',.07,0,i*.14,this.dl));[392,523,784].forEach((f,i)=>this.tone(f,.6,'triangle',.05,0,i*.14))}
  radio(){this.noise(.16,.09,1800,4);this.tone(1250,.07,'square',.02,0,.13)}
  thud(){this.tone(60,.9,'sine',.6,26);this.noise(.9,.6,280,.5,0,90)}
  update(dt,o){ // o:{storm,inside,run,o2,phase,jet,gen,day}
    if(!this.c)return;const t=this.c.currentTime,s=(p,v,k=.25)=>p.setTargetAtTime(v,t,k),g=Math.sin(t*.37)*.5+Math.sin(t*.91+2)*.3+.5;
    s(this.wind.g,(.16+g*.12+o.storm*.75)*lerp(1,.3,o.inside));s(this.wind.f.frequency,220+g*130+o.storm*320);s(this.hiss.g,o.storm*.09*(1-o.inside*.8));
    s(this.world.frequency,o.inside?420:2800);s(this.hum.g,o.gen?.3:0);s(this.jet.g,o.jet||0,.12);
    if(o.phase!=='play'||o.air){s(this.brN.g,0)}else{const low=o.o2<.2,rate=low?1.75:o.run?1.25:.62;this.br+=dt*rate;const p=this.br%2,x=p<1?Math.sin(p*Math.PI):Math.sin((p-1)*Math.PI);s(this.brN.g,x*x*(p<1?.05:.075)*(low?1.7:o.run?1.35:.75),.03);s(this.brN.f.frequency,p<1?1250:720,.05)}
    // Ruhige, zufällige Akkorde mit langen Pausen
    this.mus-=dt;if(this.mus<0&&this.set.music){this.mus=16+Math.random()*16;const root=[55,65.41,49,73.42][Math.random()*4|0],sc=o.day>.4?[1,1.5,2,2.25,3,3.75]:[1,1.5,2,2.4,3,3.6];
      for(let i=0;i<4;i++){const f=root*2*sc[Math.random()*sc.length|0],T=t+i*2.1+Math.random(),oz=this.c.createOscillator(),gg=this.c.createGain();oz.type=i%2?'sine':'triangle';oz.frequency.value=f;oz.detune.value=Math.random()*10-5;gg.gain.setValueAtTime(0,T);gg.gain.linearRampToValueAtTime(.05,T+3);gg.gain.linearRampToValueAtTime(0,T+9);oz.connect(gg);gg.connect(this.mg);gg.connect(this.dl);oz.start(T);oz.stop(T+9.2)}}
  }
}
