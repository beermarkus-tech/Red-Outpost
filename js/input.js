// Touch, Controller, Tastatur und Maus auf gemeinsame Befehle gebracht
export class Input{
  constructor(canvas,set){
    this.set=set;this.mx=0;this.my=0;this.lx=0;this.ly=0;this.act=false;this.run=false;this.jump=false;this.ev=[];this.keys={};this.pad=null;this.pb=[];
    this.stick=document.getElementById('stick');this.knob=document.getElementById('knob');this.tMove=null;this.tLook=null;this.tAct=null;this.enabled=false;this.last='touch';
    const S=canvas;
    S.addEventListener('pointerdown',e=>{
      if(!this.enabled)return;
      if(e.pointerType==='mouse'){this.last='key';if(document.pointerLockElement!==S){const p=S.requestPointerLock?.();p?.catch?.(()=>{})}else if(e.button===0)this.mAct=true;return}
      this.last='touch';try{S.setPointerCapture(e.pointerId)}catch{}
      if(e.clientX<innerWidth*.42&&!this.tMove){this.tMove={id:e.pointerId,x:e.clientX,y:e.clientY};this.stick.style.left=e.clientX+'px';this.stick.style.top=e.clientY+'px';this.stick.classList.add('on')}
      else if(!this.tLook)this.tLook={id:e.pointerId,x:e.clientX,y:e.clientY};
    });
    S.addEventListener('pointermove',e=>{
      if(e.pointerType==='mouse'){if(document.pointerLockElement===S&&this.enabled){this.lx+=e.movementX*.0022*this.set.sens;this.ly+=e.movementY*.0022*this.set.sens}return}
      this.look(e);
      if(this.tMove?.id===e.pointerId){let x=(e.clientX-this.tMove.x)/62,y=(e.clientY-this.tMove.y)/62;const l=Math.hypot(x,y);this.tMove.run=l>1.45&&y<-.7;if(l>1){x/=l;y/=l}this.tMove.mx=x;this.tMove.my=y;this.knob.style.transform=`translate(${x*46}px,${y*46}px)`;this.stick.classList.toggle('run',!!this.tMove.run)}
    });
    const up=e=>{if(e.pointerType==='mouse'){this.mAct=false;return}if(this.tMove?.id===e.pointerId){this.tMove=null;this.stick.classList.remove('on','run');this.knob.style.transform='';this.stick.style.left=this.stick.style.top=''}if(this.tLook?.id===e.pointerId)this.tLook=null};
    S.addEventListener('pointerup',up);S.addEventListener('pointercancel',up);
    // Aktionstaste: halten zum Abbauen, dabei weiter umsehen
    const a=document.getElementById('bAct');
    a.addEventListener('pointerdown',e=>{e.preventDefault();this.last='touch';a.setPointerCapture(e.pointerId);this.tAct={id:e.pointerId};this.tLook={id:e.pointerId,x:e.clientX,y:e.clientY};this.ev.push('act')});
    a.addEventListener('pointermove',e=>this.look(e));
    const au=e=>{if(this.tAct?.id===e.pointerId)this.tAct=null;if(this.tLook?.id===e.pointerId)this.tLook=null};a.addEventListener('pointerup',au);a.addEventListener('pointercancel',au);
    addEventListener('keydown',e=>{if(e.target.tagName==='TEXTAREA')return;if(e.repeat)return;this.last='key';this.keys[e.code]=1;
      const m={Tab:'bag',KeyI:'bag',KeyB:'build',KeyE:'act',KeyQ:'o2',KeyL:'lamp',KeyR:'rot',Escape:'menu',ArrowLeft:'prev',ArrowRight:'next',KeyX:'demo'}[e.code];if(m){e.preventDefault();this.ev.push(m)}});
    addEventListener('keyup',e=>this.keys[e.code]=0);addEventListener('blur',()=>{this.keys={};this.mAct=false});
    S.addEventListener('mousedown',()=>{if(document.pointerLockElement===S&&this.enabled)this.ev.push('act')});
    document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&this.enabled&&this.last==='key')this.ev.push('unlock')});
    addEventListener('contextmenu',e=>e.preventDefault());
  }
  look(e){if(this.tLook?.id!==e.pointerId)return;const k=.0042*this.set.sens;this.lx+=(e.clientX-this.tLook.x)*k;this.ly+=(e.clientY-this.tLook.y)*k;this.tLook.x=e.clientX;this.tLook.y=e.clientY}
  reset(){this.tMove=this.tLook=this.tAct=null;this.mAct=false;this.keys={};this.stick.classList.remove('on','run');this.knob.style.transform='';this.stick.style.left=this.stick.style.top=''}
  poll(dt,menu){
    const K=this.keys;let x=(K.KeyD||0)-(K.KeyA||0),y=(K.KeyS||0)-(K.KeyW||0),run=!!K.ShiftLeft,jump=!!K.Space,act=!!K.KeyE||!!this.mAct||!!this.tAct;
    if(this.tMove?.mx!==undefined){x=this.tMove.mx;y=this.tMove.my;run=run||this.tMove.run}
    let gp=null;for(const g of navigator.getGamepads?.()||[])if(g&&g.connected&&g.axes.length>=4){gp=g;break}
    this.padOn=!!gp;
    if(gp){
      const dz=v=>Math.abs(v)<.14?0:(v-Math.sign(v)*.14)/.86,b=i=>gp.buttons[i]?.pressed||gp.buttons[i]?.value>.4,A=gp.axes.map(dz);
      if(A[0]||A[1]){x=A[0];y=A[1];this.last='pad'}
      if(!menu&&(A[2]||A[3])){const c=v=>v*Math.abs(v)*.6+v*.4;this.lx+=c(A[2])*2.9*dt*this.set.sens;this.ly+=c(A[3])*2.1*dt*this.set.sens;this.last='pad'}
      const map=menu?{0:'ok',1:'close',3:'close',9:'close',12:'up',13:'down',14:'left',15:'right',4:'tabL',5:'tabR'}:{2:'act',7:'act',1:'back',3:'bag',4:'prev',5:'next',12:'build',13:'lamp',14:'o2',15:'demo',11:'rot',9:'menu'};
      for(const i in map){const d=b(+i);if(d&&!this.pb[i]){this.ev.push(map[i]);this.last='pad'}}
      if(b(10)&&!this.pb[10])this.pRun=!this.pRun;if(Math.hypot(x,y)<.3)this.pRun=false;
      if(!menu){run=run||this.pRun;jump=jump||b(0);act=act||b(2)||b(7)}
      for(let i=0;i<17;i++)this.pb[i]=b(i);
    }
    const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}this.mx=x;this.my=y;this.run=run&&y<-.3;this.act=act;this.jumpKey=jump||this.tJump;
  }
  take(){const e=this.ev;this.ev=[];const l=[this.lx,this.ly];this.lx=this.ly=0;return[e,l]}
}
