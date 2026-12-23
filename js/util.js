// Kleine Helfer: Zufall mit Startwert, Rauschen, Mathe
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
export function hash2(x,y,s=0){
  let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,1274126177);
  h=Math.imul(h^(h>>>13),1103515245);h^=h>>>16;h=Math.imul(h,2246822519);h^=h>>>13;
  return (h>>>0)/4294967296;
}
export function rng(seed){let a=seed|0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
const GX=[],GY=[];for(let i=0;i<64;i++){GX.push(Math.cos(i/64*Math.PI*2));GY.push(Math.sin(i/64*Math.PI*2))}
// Gradientenrauschen, ca. -1..1
export function noise(x,y,s=0){
  const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi;
  const g=(a,b,dx,dy)=>{const k=(hash2(a,b,s)*64)|0;return GX[k]*dx+GY[k]*dy};
  const u=xf*xf*xf*(xf*(xf*6-15)+10),v=yf*yf*yf*(yf*(yf*6-15)+10);
  const a=g(xi,yi,xf,yf),b=g(xi+1,yi,xf-1,yf),c=g(xi,yi+1,xf,yf-1),d=g(xi+1,yi+1,xf-1,yf-1);
  return (a+(b-a)*u+((c+(d-c)*u)-(a+(b-a)*u))*v)*1.5;
}
export const angDiff=(a,b)=>{let d=(a-b)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};
