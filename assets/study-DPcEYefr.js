const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./three.webgpu-H5aKrF68.js","./three.core-BkCwB-2w.js","./three.webgpu-JlT9n-Db.js","./three.tsl-BaY8kUiE.js","./three.tsl-DNG-aDn0.js"])))=>i.map(i=>d[i]);
import{t as e}from"./spray-YpNW2Pxx.js";import{B as t,Co as n,Dr as r,Fo as i,Fs as a,Gn as o,Ht as s,In as c,Is as l,It as u,Nn as d,Pn as f,Ps as p,Pt as m,Q as h,Qr as g,Ts as _,V as v,Wt as y,Yr as b,Z as x,Zr as S,ba as C,do as w,et as T,gn as E,jn as D,lo as ee,mn as O,oi as k,oo as A,pi as j,pn as M,sn as N,ua as P}from"./three.core-BkCwB-2w.js";import{t as F}from"./mirror-DRSumNoo.js";import{n as te}from"./microstructure-DpWbTdMt.js";import{a as I,c as L,i as R,n as z,o as B,r as V,s as H,t as U}from"./boat-jc_dx7P1.js";import{t as W}from"./preload-helper-HclGiUj8.js";var G=9.81,K=1e3;function ne(e){return .12*H(.7,3,e)*(1-.5*H(3.6,7.5,e))}function re(e,t,n,r){let i=ne(r);if(i<=0)return 0;let a=e.length,o=Math.max(0,n),s=t+.55*o,c=.95*Math.exp(-(((s-.33*a)/.42)**2)),l=-.75*Math.exp(-(((s+.06*a)/.85)**2)),u=-.55*Math.exp(-(((s+.5*a+.25)/.55)**2));return i*(c+l+u)*Math.exp(-o/.75)}function q(e){let t=e.length,n=e=>String(+e.toPrecision(7)).replace(/^(-?)\./,`$10.`);return`
float selfWave(float s, float xo, float amp) {
  float o = max(xo, 0.0);
  float sf = s + 0.55 * o;
  float a = (sf - ${n(.33*t)}) / 0.42;
  float b = (sf + ${n(.06*t)}) / 0.85;
  float c = (sf + ${n(.5*t+.25)}) / 0.55;
  return amp * (0.95 * exp(-a * a) - 0.75 * exp(-b * b) - 0.55 * exp(-c * c)) * exp(-o / 0.75);
}
`}function J({hull:e,water:t,ground:n=null,thrust:r=1500,maxSteer:i=.52,mass:a=null}={}){if(!e?.points||typeof t!=`function`)throw TypeError(`Expected a hull form and a water height function`);let o=a??K*e.volume,s=e.length,c=e.beam,l=o*(c*c+e.depth*e.depth)/12*1.6,u=o*s*s/12*1.25,d=o*(s*s+c*c)/12*1.3,f=o*1.06,p=o*1.7,m=e.half+.2-e.centre,h=.84*Math.sqrt(K*G*e.plane*o)/e.plane,g=e.points.map(t=>({...t,s:t.s-e.centre})),_={};function v(e=0,t=0,n=0){return Object.assign(_,{x:e,z:t,y:0,heading:n,pitch:0,roll:0,u:0,v:0,r:0,w:0,q:0,p:0,thrust:0,motor:0,accel:0,wetted:0,lift:0,time:0}),_}v();function y(e){let t=Math.abs(e);return Math.sign(e)*(42*t+21*t*t+360*Math.exp(-(((t-3.3)/1.25)**2))*H(0,1.5,t))}let b={x:0,z:0};function x(e,t=b){let n=-Math.sin(_.heading),r=-Math.cos(_.heading),i=Math.cos(_.heading),a=-Math.sin(_.heading);return t.x=_.x+n*e.s+i*e.x,t.z=_.z+r*e.s+a*e.x,t}function S(a,s,c){let v=Math.max(-1,Math.min(1,c.throttle)),b=Math.max(-1,Math.min(1,c.steer)),S=Math.hypot(_.u,_.v),C=v>=0?r*v*(1-.32*Math.min(1,Math.max(0,_.u)/9)):r*.5*v;_.thrust+=(C-_.thrust)*(1-Math.exp(-a/.32));let w=b*i,T=1.5*a;_.motor+=Math.max(-T,Math.min(T,w-_.motor));let E=_.thrust,D=E*Math.sin(_.motor),ee=E*Math.cos(_.motor)-y(_.u)-.35*o*Math.abs(_.v*_.r),O=D-(95+120*Math.abs(_.u)+260*Math.abs(_.v))*_.v,k=m*D-(240+230*Math.abs(_.u))*_.r*(1+.6*Math.abs(_.r))+18*_.u*_.v,A=(ee-f*_.v*_.r)/f,j=(O+p*_.u*_.r)/p;if(_.u+=A*a,_.v+=j*a,_.r+=k/d*a,_.accel=A,n){let t=x({s:e.half*.6-e.centre,x:0},{x:0,z:0}),r=-n(t.x,t.z);if(r<.45){let e=H(.45,.05,r);_.u-=_.u*Math.min(1,6*e*a),_.v-=_.v*Math.min(1,6*e*a),_.r-=_.r*Math.min(1,4*e*a)}}let M=-Math.sin(_.heading),N=-Math.cos(_.heading),P=Math.cos(_.heading),F=-Math.sin(_.heading);_.x+=(M*_.u+P*_.v)*a,_.z+=(N*_.u+F*_.v)*a,_.heading+=_.r*a;let te=ne(S),I=Math.cos(_.pitch),L=Math.sin(_.pitch),R=Math.cos(_.roll),z=Math.sin(_.roll),B=.5*K*S*S,V=.5-.85*H(2.6,7.2,S),U=-o*G,W=0,q=0,J=0,Y=0;for(let n of g){let r=_.x+M*n.s+P*n.x,i=_.z+N*n.s+F*n.x,a=_.y+n.y*I*R+n.s*L-n.x*z,o=t(r,i,s)+(te>0?re(e,n.s+e.centre,0,S):0)-a;if(o<=0)continue;let c=_.w+n.s*_.q*I-n.x*_.p*R,l=K*G*n.area*Math.min(o,n.top)-h*n.area*c,u=B*.032*n.area*Math.exp(-(((n.s-V)/.95)**2))*H(0,.04,o);l+=u,Y+=u,J+=n.area,U+=l,W+=l*n.s,q-=l*n.x}W+=(E*.47+o*Math.max(0,A)*.405*H(.5,1.65,S)*(1-H(2.6,5,S)))*I,q+=-420*_.u*_.r,_.w+=U/o*a,_.q+=W/u*a-_.q*Math.min(1,1.2*a),_.p+=q/l*a-_.p*Math.min(1,1.8*a),_.y+=_.w*a,_.pitch+=_.q*a,_.roll+=_.p*a,_.wetted=J,_.lift=Y,_.time=s}return{state:_,mass:o,reset:v,step:S,drag:y,where:x,get speed(){return Math.hypot(_.u,_.v)},axes(e={}){return e.fx=-Math.sin(_.heading),e.fz=-Math.cos(_.heading),e.rx=Math.cos(_.heading),e.rz=-Math.sin(_.heading),e}}}function Y(e,t,n,r,i={}){let a=t.nearest(e.x,e.z,n),o=t.at(a+r,{}),s=Math.atan2(-(o.x-e.x),-(o.z-e.z))-e.heading;return s=Math.atan2(Math.sin(s),Math.cos(s)),i.progress=a,i.error=s,i.steer=Math.max(-1,Math.min(1,1.9*s-.9*e.r)),i}var ie=.3,X=.32;function ae(e){return .4+.6*L(e*.8,4.7)}function oe({cells:e=320,cell:t=.42,trail:n=96,interval:r=.1,particles:i=1400,seed:a=1}={}){if(!Number.isInteger(e)||e<32||e>1024||!(Number.isFinite(t)&&t>0))throw RangeError(`Invalid foam grid`);let o=e,s=o*o,c=t*t,l=n*r-.2,u=new Float32Array(s),d=new Float32Array(s),f=new Float32Array(s),p=new Float32Array(s),m=new Float32Array(s),h=new Float32Array(s),g=new Uint8Array(s*4);for(let e=0;e<s*4;e+=4)g[e+2]=128,g[e+3]=128;let _=o+7>>3,v=_*_,y=new Uint8Array(v),b=new Uint16Array(v),x=new Uint8Array(v),S=new Uint16Array(v),C=new Uint8Array(v),w=new Uint16Array(v),T=0,E=0,D=0,ee=0,O=new Float32Array(n*8),k=new Float32Array(i*8),A,j,M,N,P,F,te,R,z,B,V=e=>(e%o+o)%o;function U(e,t){let n=y[e];n||(b[T++]=e),y[e]=n|t}function W(e){E||D++,C[e]||(C[e]=1,w[E++]=e)}function G(){for(let e=0;e<T;e++){let t=b[e];y[t]=0,W(t);let n=t%_,r=t/_|0,i=n<<3,a=i+8<o?i+8:o,s=r<<3,c=s+8<o?s+8:o;for(let e=s;e<c;e++){let t=e*o;u.fill(0,t+i,t+a),d.fill(0,t+i,t+a),f.fill(0,t+i,t+a),p.fill(0,t+i,t+a)}}T=0}function K(e=0,n=0){A=I(a^659918),G(),ee++,O.fill(0),k.fill(0),j=Math.floor(e/t)-(o>>1),M=Math.floor(n/t)-(o>>1),N=0,P=0,F=-1/0,te=0,B=0,R=0,z=0}K();function ne(e){let t=V(e),n=t>>3;for(let e=0;e<_;e++){let r=e*_+n;if(!y[r])continue;W(r);let i=e<<3,a=i+8<o?i+8:o;for(let e=i;e<a;e++){let n=e*o+t;u[n]=d[n]=f[n]=p[n]=0}}}function re(e){let t=V(e),n=t>>3,r=t*o;for(let e=0;e<_;e++){let t=n*_+e;if(!y[t])continue;W(t);let i=e<<3,a=i+8<o?i+8:o;for(let e=r+i;e<r+a;e++)u[e]=d[e]=f[e]=p[e]=0}}function q(e,n){let r=Math.floor(e/t)-(o>>1),i=Math.floor(n/t)-(o>>1);if(!(Math.abs(r-j)<6&&Math.abs(i-M)<6)){if(Math.abs(r-j)>=o||Math.abs(i-M)>=o)G();else{for(let e=j;e<j+o;e++)(e<r||e>=r+o)&&ne(e);for(let e=M;e<M+o;e++)(e<i||e>=i+o)&&re(e)}j=r,M=i}}function J(e,n,r,i,a,s){if(!i&&!a)return;let l=Math.max(r,t*.75),m=2*l,h=Math.max(j+1,Math.floor((e-m)/t)),g=Math.min(j+o-2,Math.floor((e+m)/t)),v=Math.max(M+1,Math.floor((n-m)/t)),y=Math.min(M+o-2,Math.floor((n+m)/t));if(h>g||v>y)return;let b=c/(Math.PI*l*l),x=Math.cos(2*s),S=Math.sin(2*s),C=(i?3:0)|!!a;for(let r=v;r<=y;r++){let s=(r+.5)*t-n,m=V(r),v=m*o,y=(m>>3)*_;for(let n=h;n<=g;n++){let r=(n+.5)*t-e,o=Math.exp(-(r*r+s*s)/(l*l))*b;if(o<1e-4)continue;let m=V(n),h=v+m;u[h]+=i*o/c,d[h]+=a*o/c,f[h]+=i*o*x,p[h]+=i*o*S;let g=y+(m>>3);U(g,C),W(g)}}}function Y(e,t,n,r,a,o,s,c){let l=N*8;k[l]=e,k[l+1]=t,k[l+2]=n,k[l+3]=r,k[l+4]=0,k[l+5]=a,k[l+6]=o,k[l+7]=s+1e3*Math.round(c*10),N=(N+1)%i}function oe(e,t,i,a,o,s){if(i-F<r-1e-6)return;F=i,ee++;let c=P*4,l=(n+P)*4;O[c]=e,O[c+1]=t,O[c+2]=i,O[c+3]=a>.45?a:0,O[l]=o,O[l+1]=s,O[l+2]=0,O[l+3]=0,P=(P+1)%n}let se={};function Z(e,t,n,r){let i=e.state,a=Math.hypot(i.u,i.v);e.axes(se);let{fx:o,fz:s,rx:c,rz:l}=se,u=Math.atan2(s,o),d=t.centre,f=t.half,p=-f-d,m=(e,t)=>[i.x+o*e+c*t,i.z+s*e+l*t],h=Math.abs(i.thrust)/1500,g=m(f*.82-d,0);oe(g[0],g[1],r,a,c,l);let _=i.thrust<0,[v,y]=m(p-(_?-.9:.32),Math.sin(i.motor)*.25),b=L(r*2.7,3.1);if(J(v,y,.3+.031*a,n*1.05*h*(.26+b),n*(.018+3.2*h),u),!_){let[e,t]=m(p-1.6,Math.sin(i.motor)*.7);J(e,t,.43+.05*a,n*1.62*h*b,n*2.45*h,u)}let x=H(1.4,4.6,a)*(.55+.45*Math.min(1,h*1.3));for(let e of[-1,1]){let d=H(.28,.72,L(r*1.9+e*17.3,e*4.1+2)),f=H(.12,.5,-e*i.r)*H(1.8,4.5,a),h=(150*x*(.25+.75*d)+140*f)*n;for(;h>0&&!(h<1&&A()>h);){--h;let n=e*(.44+A()*.48)*t.beam*.5,[r,i]=m(p+.15-A()*.5,n),d=e*(.14+.29*A())*a*.76+e*f*.6,g=a*(.06+.12*A());Y(r,i,c*d+o*g,l*d+s*g,1.6+A()*1.4,.5+.7*A(),u,1.5)}}let S=H(3,6,a);if(S>0)for(let e of[-1,1]){let i=H(.5,.85,L(r*2.1+e*9.1,11+e)),p=34*S*i*n;for(;p>0&&!(p<1&&A()>p);){--p;let n=f*(.05+.3*A())-d,[r,i]=m(n,e*(t.breadth(n+d)+.06)),h=.62+.25*A(),g=.3*a*(.6+.6*A());Y(r,i,(c*e*Math.sin(h)-o*Math.cos(h)*.35)*g,(l*e*Math.sin(h)-s*Math.cos(h)*.35)*g,1+A()*.9,.12+.25*A(),u,1.4)}}let C=H(1,3,-i.accel)*H(.8,2.5,a),w=120*C*n;for(;w>0&&!(w<1&&A()>w);){--w;let e=(A()*1.2-.95)*f-d,n=A()<.5?-1:1,[r,i]=m(e,n*(t.breadth(e+d)+.1));Y(r,i,c*n*.55+o*a*.5,l*n*.55+s*a*.5,2.5+A(),.7+.6*A(),u,1.2)}C>0&&J(v,y,1,n*1.2*C,n*1.5*C,u)}function ce(e){if(!(e>=0&&Number.isFinite(e)))throw RangeError(`Expected finite elapsed seconds`);if(e){z=0;for(let t=0;t<i;t++){let n=t*8;if(k[n+4]>=k[n+5])continue;z++;let r=k[n+7],i=Math.round(r/1e3)/10,a=r-1e3*Math.round(r/1e3),o=Math.exp(-e/i);k[n]+=k[n+2]*e,k[n+1]+=k[n+3]*e,k[n+2]*=o,k[n+3]*=o,k[n+4]+=e;let s=1-H(.6,1,k[n+4]/k[n+5]);J(k[n],k[n+1],.26+.12*k[n+4],k[n+6]*e*.06*s,k[n+6]*e*.03*s*(1-H(0,1.2,k[n+4])),a)}if(B+=e,++te%4==0){let e=Math.min(24,Math.max(1,Math.ceil(.09*B/(.24*c))));for(let t=0;t<e;t++)le(B/e);B=0}R++}}function le(e){if(!T)return;let t=Math.min(.24,.035*e/c),n=Math.min(.24,.09*e/c),r=Math.exp(-e/24),i=Math.exp(-e/3.2),a=r,s=1-Math.exp(-e/2.2),l=0;for(let e=0;e<T;e++){let t=b[e];if(x[t]||(x[t]=1,S[l++]=t),y[t]&1){let e=t%_,n=t/_|0,r=n*_+(e?e-1:_-1),i=n*_+(e+1<_?e+1:0),a=(n?n-1:_-1)*_+e,o=(n+1<_?n+1:0)*_+e;x[r]||(x[r]=1,S[l++]=r),x[i]||(x[i]=1,S[l++]=i),x[a]||(x[a]=1,S[l++]=a),x[o]||(x[o]=1,S[l++]=o)}}for(let e=0;e<l;e++){let a=S[e],c=a%_,l=a/_|0,f=c<<3,p=f+8<o?f+8:o,g=l<<3,v=g+8<o?g+8:o;for(let e=g;e<v;e++){let a=(e+1<o?e+1:0)*o,c=(e?e-1:o-1)*o,l=e*o;for(let e=f;e<p;e++){let f=l+e,p=u[f],g=d[f],_=e?f-1:f+o-1,v=e<o-1?f+1:l;if(!p&&!g&&!u[_]&&!u[v]&&!u[a+e]&&!u[c+e]&&!d[_]&&!d[v]&&!d[a+e]&&!d[c+e]){m[f]=0,h[f]=0;continue}let y=u[_]+u[v]+u[a+e]+u[c+e]-4*p,b=d[_]+d[v]+d[a+e]+d[c+e]-4*g,x=p+t*y,S=(g+n*b)*i;x+=.35*g*(1-i),x*=r,x>1&&(x-=(x-1)*s),m[f]=x<1e-6?0:x,h[f]=S<1e-6?0:S}}}T=0;for(let e=0;e<l;e++){let t=S[e];x[t]=0;let n=y[t],r=n&2,i=t%_,s=t/_|0,c=i<<3,l=c+8<o?c+8:o,g=s<<3,v=g+8<o?g+8:o,C=0,w=0;for(let e=g;e<v;e++){let t=e*o;for(let e=c;e<l;e++){let n=t+e,i=m[n],o=h[n];if(u[n]=i,d[n]=o,(i||o)&&(C=1),r){let e=f[n]*a,t=p[n]*a;f[n]=e,p[n]=t,(e||t)&&(w=2)}}}let E=C|w;y[t]=E,E&&(b[T++]=t),(n||E)&&W(t)}ne(j+o-1),re(M+o-1)}function ue(e,t,i,a=0){let o=0;for(let s=0;s<n;s++){let c=s*4,u=O[c+3],d=i-O[c+2];if(u<=0||d<a||d<=0||d>l)continue;let f=e-O[c],p=t-O[c+1],m=Math.sqrt(f*f+p*p),h=.62+ie*u*d,g=m-h,_=Math.min(3.4,Math.max(.55,.085*u*u))*(1+.06*d),v=g>0?.3*_:.9*_+.08*h;if(g>3*v||-g>3*v)continue;let y=(n+s)*4,b=(f*O[y]+p*O[y+1])/Math.max(m,.001),x=.062*H(.6,2.8,u)*(1-.35*H(4.5,8,u))*u*r*Math.exp(-d/5.5)/(1+.2*h)*Math.abs(b)**1.5*ae(O[c+2]);o+=x*Math.exp(-(g*g)/(v*v))*Math.cos(2*Math.PI/_*g+X*O[c+2]*u)*(1-H(.75*l,l,d))}return o}function de(e,n,r={}){let i=e/t-.5,a=n/t-.5,s=Math.floor(i),c=Math.floor(a),l=i-s,f=a-c,p=s>j&&c>M&&s<j+o-2&&c<M+o-2,m=(e,t,n)=>e[V(n)*o+V(t)],h=e=>(1-f)*((1-l)*m(e,s,c)+l*m(e,s+1,c))+f*((1-l)*m(e,s,c+1)+l*m(e,s+1,c+1));return r.foam=p?h(u):0,r.air=p?h(d):0,r}function fe(e=0,n=0,r=6){let i=0,a=0,s=0,l=0,f=r*r;for(let r=M;r<M+o;r++){let c=V(r)*o,p=(r+.5)*t-n;for(let n=j;n<j+o;n++){let r=c+V(n),o=u[r];if(s+=d[r],o<=0)continue;let m=Math.min(1,o);i+=m,o>l&&(l=o);let h=(n+.5)*t-e;h*h+p*p>f&&(a+=m)}}return{cover:i*c,behind:a*c,air:s*c,peak:l,particles:z}}function pe(){for(let e=0;e<E;e++){let t=w[e];C[t]=0;let n=t%_,r=t/_|0,i=n<<3,a=i+8<o?i+8:o,s=r<<3,c=s+8<o?s+8:o;for(let e=s;e<c;e++){let t=e*o+i,n=t*4,r=e*o+a;for(;t<r;t++,n+=4){let e=u[t],r=d[t];g[n]=e>=2?255:Math.round(e*127.5),g[n+1]=r>=1?255:Math.round(r*255);let i=f[t],a=p[t],o=Math.sqrt(i*i+a*a);g[n+2]=o>1e-5?Math.round(127.5+127*i/o):128,g[n+3]=o>1e-5?Math.round(127.5+127*a/o):128}}}return E=0,g}return{cells:o,cell:t,trail:n,interval:r,life:l,rings:O,packed:g,reset:K,recenter:q,deposit:J,emit:Z,step:ce,heightAt:ue,sample:de,measure:fe,pack:pe,get window(){return{minX:j*t,minZ:M*t,size:o*t}},get version(){return R},get foamRevision(){return D},get ringRevision(){return ee},get particles(){return z},get bytes(){return u.byteLength+d.byteLength+f.byteLength+p.byteLength+m.byteLength+h.byteLength+g.byteLength+O.byteLength+k.byteLength+y.byteLength+b.byteLength+x.byteLength+S.byteLength+C.byteLength+w.byteLength}}}function se({hull:e,waves:t,wake:n,ground:r=null,start:i={x:0,z:0,heading:0},helm:a,rate:o=60,substeps:s=4,onTick:c=null,ownWake:l=1.2,maxSteps:u=36e3}={}){if(typeof a!=`function`)throw TypeError(`Expected a helm(time, craft) -> {throttle, steer}`);if(c!=null&&typeof c!=`function`)throw TypeError(`Expected onTick function or null`);if(!Number.isFinite(o)||o<=0||!Number.isFinite(1/o))throw RangeError(`Expected finite rate > 0`);if(!Number.isInteger(s)||s<1||s>256)throw RangeError(`Expected 1–256 substeps`);if(!Number.isSafeInteger(u)||u<1)throw RangeError(`Invalid maxSteps`);if(!Number.isFinite(l)||l<0)throw RangeError(`Expected finite ownWake >= 0`);if(!i||typeof i!=`object`||!Number.isFinite(i.x)||!Number.isFinite(i.z)||!Number.isFinite(i.heading))throw RangeError(`Expected finite start {x, z, heading}`);let{x:d,z:f,heading:p}=i,m=J({hull:e,ground:r,water:(e,r,i)=>t.heightAt(e,r,i)+n.heightAt(e,r,i,l)}),h=-1;function g(){m.reset(d,f,p),n.reset(d,f),c?.reset?.(m),h=0}g();function _(t){let r=1/o,i=r/s,l=t/o,u=a(l,m);for(let e=1;e<=s;e++)m.step(i,l-r+e*i,u);n.emit(m,e,r,l),n.step(r),n.recenter(m.state.x,m.state.z),c?.(l,r,m)}function v(e){if(!Number.isFinite(e)||e<0)throw RangeError(`Expected a time ≥ 0`);let t=Math.floor(e*o+1e-6);if(!Number.isSafeInteger(t)||t<0)throw RangeError(`Time exceeds safe tick range`);let n=t<h,r=t-(n?0:h);if(r>u)throw RangeError(`Time advance requires ${r} steps (max ${u})`);for(n&&g();h<t;)_(++h);return{ran:r,rewound:n}}return{craft:m,reset:g,advance:v,get time(){return h/o},get tick(){return h},rate:o}}var Z={float:`f32`,vec2:`vec2f`,vec3:`vec3f`,vec4:`vec4f`,int:`i32`,bool:`bool`},ce=[`rt`,`map`,`depth`,`fetch`];function le({uniforms:e,textures:t,source:n,entry:r}){if(!Array.isArray(e)||!e.every(e=>/^u[A-Z]\w*$/.test(e)))throw TypeError(`Uniform names are u + capital`);if(!t||!Object.entries(t).every(([e,t])=>/^t[A-Z]\w*$/.test(e)&&ce.includes(t)))throw TypeError(`Texture names are t + capital with a known kind`);if(typeof n!=`string`||!RegExp(`\\b`+r+`\\(`).test(n))throw TypeError(`Missing entry `+r)}var ue=`
#ifndef saturate
#define saturate(a) clamp(a, 0.0, 1.0)
#endif
#define atan2 atan
#define inverseSqrt inversesqrt
float select(float a, float b, bool c) { return c ? b : a; }
vec2 select(vec2 a, vec2 b, bool c) { return c ? b : a; }
vec3 select(vec3 a, vec3 b, bool c) { return c ? b : a; }
vec4 select(vec4 a, vec4 b, bool c) { return c ? b : a; }
`;function de(e){le(e);let{uniforms:t,textures:n,source:r}=e,i=t.map(e=>`uniform vec4 `+e+`;`);for(let[e,t]of Object.entries(n))i.push(`uniform `+(t===`rt`||t===`map`?``:`highp `)+`sampler2D `+e+`;`);let a=r.replace(/texLod\((\w+),\s*(\w+),\s*(\w+)\)/g,`textureLod($1, $2, $3)`).replace(/texRT\((\w+),\s*([^,()]+)\)/g,`texture($1, $2)`).replace(/texMap\((\w+),\s*([^,()]+)\)/g,`texture($1, $2)`).replace(/texDepth\((\w+),\s*([^,()]+)\)/g,`texture($1, $2).r`).replace(/texFetch\((\w+),\s*([^,()]+),\s*([^,()]+)\)/g,`texelFetch($1, ivec2($2, $3), 0)`);return ue+i.join(`
`)+`
`+a}function fe(e){return e.replace(/^[ \t]*(float|vec2|vec3|vec4|void|bool|int)[ \t]+(\w+)[ \t]*\(([^)]*)\)[ \t]*\{/gm,(e,t,n,r)=>{let i=r.trim()?r.split(`,`).map(e=>{let[t,n,r]=e.trim().split(/\s+/);if(!Z[t]||!n||r)throw SyntaxError(`Unsupported parameter `+e);return n+`: `+Z[t]}).join(`, `):``;return`fn `+n+`(`+i+`)`+(t===`void`?``:` -> `+Z[t])+` {`}).replace(/^const[ \t]+(float|vec2|vec3|vec4|int)[ \t]+(\w+)[ \t]*=/gm,(e,t,n)=>`const `+n+`: `+Z[t]+` =`).replace(/for[ \t]*\([ \t]*int[ \t]+(\w+)[ \t]*=/g,`for (var $1: i32 =`).replace(/^([ \t]*)(float|vec2|vec3|vec4|int|bool)[ \t]+(\w+)[ \t]*=/gm,(e,t,n,r)=>t+`var `+r+`: `+Z[n]+` =`).replace(/\bvec([234])\(/g,`vec$1f(`).replace(/\bfloat\(/g,`f32(`).replace(/\bint\(/g,`i32(`)}function pe(e,t){let n=e.indexOf(`{`,t),r=0;for(let t=n;t<e.length;t++)if(e[t]===`{`)r++;else if(e[t]===`}`&&--r===0)return[n,t+1];throw SyntaxError(`Unbalanced braces`)}function me(e){le(e);let{uniforms:t,textures:n,source:r,entry:i}=e,a=(e,t)=>`textureSampleLevel(`+e+`, `+e+`_s, vec2f((`+t+`).x, 1.0 - (`+t+`).y), 0.0)`,o=(e,t)=>`textureLoad(`+e+`, clamp(vec2i(vec2f((`+t+`).x, 1.0 - (`+t+`).y) * vec2f(textureDimensions(`+e+`))), vec2i(0), vec2i(textureDimensions(`+e+`)) - vec2i(1)), 0)`,s=fe(r.replace(/texLod\((\w+),\s*(\w+),\s*(\w+)\)/g,`textureSampleLevel($1, $1_s, $2, $3)`).replace(/texRT\((\w+),\s*([^,()]+)\)/g,(e,t,n)=>a(t,n.trim())).replace(/texMap\((\w+),\s*([^,()]+)\)/g,(e,t,n)=>`textureSampleLevel(`+t+`, `+t+`_s, `+n.trim()+`, 0.0)`).replace(/texDepth\((\w+),\s*([^,()]+)\)/g,(e,t,n)=>o(t,n.trim())).replace(/texFetch\((\w+),\s*([^,()]+),\s*([^,()]+)\)/g,`textureLoad($1, vec2i($2, $3), 0)`)),c=s.search(RegExp(`fn `+i+`\\(`));if(c<0)throw SyntaxError(`Entry is not a function`);let[l,u]=pe(s,c),d=s.slice(c,l),f=d.match(/\(([^)]*)\)/)[1].trim(),p=t.map(e=>`p_`+e+`: vec4f`);for(let[e,t]of Object.entries(n))p.push(e+`: `+(t===`depth`?`texture_depth_2d`:`texture_2d<f32>`)),(t===`rt`||t===`map`)&&p.push(e+`_s: sampler`);let m=d.replace(/\(([^)]*)\)/,`(`+[f,...p].filter(Boolean).join(`, `)+`)`)+`{
`+t.map(e=>`  `+e+` = p_`+e+`;`).join(`
`)+s.slice(l+1,u),h=t.map(e=>`var<private> `+e+`: vec4f;`).join(`
`);return m+`
`+h+`
`+s.slice(0,c)+s.slice(u)}function he({uniforms:e,textures:t}){let n=e.map(e=>({name:e,kind:`uniform`}));for(let[e,r]of Object.entries(t))n.push({name:e,kind:r}),(r===`rt`||r===`map`)&&n.push({name:e,kind:`sampler`});return n}var ge=[`uCamPos`,`uCamFwd`,`uCamRight`,`uCamUp`,`uProj`,`uSunDir`,`uSunCol`,`uSkyZen`,`uSkyHor`,`uFog`,`uAbsorb`,`uScatter`,`uAmbient`,`uBoatA`,`uBoatB`,`uBoatC`,`uBoat`,`uFoam`,`uLand`],_e={tColour:`rt`,tDepth:`depth`,tMirror:`rt`,tFoam:`map`,tLand:`map`,tGrain:`map`};function ve(e,t,n=[0,0,0]){let r=Math.max(e[1],0)**.55,i=Math.max(0,e[0]*t.sun[0]+e[1]*t.sun[1]+e[2]*t.sun[2]),a=t.glow*(.05*i**4+.16*i**32+.9*i**900),o=Math.min(1,Math.max(0,(e[1]+.08)/.09)),s=o*o*(3-2*o);for(let e=0;e<3;e++){let i=t.horizon[e]+(t.zenith[e]-t.horizon[e])*r+t.sunColour[e]*a;n[e]=t.horizon[e]*.86+(i-t.horizon[e]*.86)*s}return n}function ye(e){return e.shader()+q(e)+`
vec3 toBoat(vec3 p) {
  vec4 q = vec4(p.x, p.y, p.z, 1.0);
  return vec3(dot(uBoatA, q), dot(uBoatB, q), dot(uBoatC, q));
}
float selfAt(vec2 p) {
  vec3 b = toBoat(vec3(p.x, 0.0, p.y));
  float s = -b.z;
  float width = hullBreadth(clamp(s,-${(.5*e.length-.001).toFixed(4)},${(.5*e.length-.001).toFixed(4)}));
  float xo = abs(b.x) - width * smoothstep(-${(.5*e.length+1.6).toFixed(4)},-${(.5*e.length).toFixed(4)},s);
  return selfWave(s, xo, uBoat.y);
}
`}function be({waves:e,hull:t,trail:n,interval:r,life:i}){return{uniforms:[`uCamPos`,`uGrid`,`uBoatA`,`uBoatB`,`uBoatC`,`uBoat`],textures:{tTrail:`fetch`},entry:`liftGrid`,source:B+e.geometryShader()+ye(t)+`
const int TRAIL = ${n};
const float TRAIL_DT = ${r.toFixed(4)};
const float TRAIL_LIFE = ${i.toFixed(4)};
const float RING_PHASE = ${X.toFixed(4)};


vec4 liftGrid(vec3 vertex) {
  float t = uCamPos.w;
  vec2 P = vec2(vertex.x,vertex.z)+uGrid.xy;
  float fp = vertex.y;
  vec3 q = toBoat(vec3(P.x,0.,P.y));
  float level = swellAt(P,t,fp);
  if (length(q)>100.0 || uBoat.w<.5) {
    return vec4(level,0.,0.,0.);
  }
  float lift = 0.0;
  float broken = 0.0;
  // Trail rings: the divergent wake left where it was made.
  vec2 ringG = vec2(0.0, 0.0);
  for (int i = 0; i < TRAIL; i++) {
    vec4 smp = texFetch(tTrail, i, 0);
    float age = t - smp.z;
    if (smp.w <= 0.0 || age <= 0.0 || age > TRAIL_LIFE) {
      continue;
    }
    vec2 d = P - vec2(smp.x, smp.y);
    float r = length(d);
    float U = smp.w;
    float R = 0.62 + 0.3 * U * age;
    float lam = clamp(0.085 * U * U, 0.55, 3.4) * (1.0 + 0.06 * age);
    float rho = r - R;
    float wdt = select(0.9 * lam + 0.08 * R, 0.3 * lam, rho > 0.0);
    if (abs(rho) > 3.0 * wdt) {
      continue;
    }
    vec4 axis = texFetch(tTrail, i, 1);
    float side = abs(dot(d, vec2(axis.x, axis.y))) / max(r, 0.001);
    float H = 0.062 * smoothstep(0.6, 2.8, U) * (1.0 - 0.35 * smoothstep(4.5, 8.0, U));
    float seg = 0.4 + 0.6 * valueNoise(vec2(smp.z * 0.8, 4.7));
    float amp = H * U * TRAIL_DT * exp(-age / 5.5) / (1.0 + 0.2 * R) * (1.0 - smoothstep(0.75 * TRAIL_LIFE, TRAIL_LIFE, age)) * pow(side, 1.5) * seg;
    float vis = 1.0 - smoothstep(0.16, 0.42, fp / lam);
    float k = 6.2831853 / lam;
    float e = exp(-(rho * rho) / (wdt * wdt));
    float ph = k * rho + RING_PHASE * smp.z * U;
    float cs = cos(ph);
    float sn = sin(ph);
    float dr = amp * e * (-2.0 * rho / (wdt * wdt) * cs - k * sn);
    ringG = ringG + d * (dr * vis / max(r, 0.001));
    lift = lift + amp * e * cs * vis;
    broken = broken + amp * e * k * vis;
  }

  float attached = selfAt(P);
  float heel = smoothstep(1.3,2.4,q.z) * (1.0 - smoothstep(3.0,7.0,q.z));
  float xoff = abs(q.x) - .73 - .32 * (q.z - 1.9);
  float shoulder = exp(-7.3*xoff*xoff);
  float centre = exp(-1.4*q.x*q.x);
  float motor = smoothstep(1.3,5.4,uBoat.x) * heel;
  float rumble = valueNoise(P*3.4+vec2(.21,-1.23)*t);
  lift = lift + motor*(.081*shoulder-.034*centre+.052*(rumble-.5)*(centre+shoulder));
  float dhdx = -.081*14.6*xoff*shoulder*sign(q.x)+.034*2.8*q.x*centre;
  ringG = ringG + motor*dhdx*vec2(uBoatA.x,uBoatA.z);
  return vec4(level+lift+attached,ringG.x,ringG.y,broken);
}
`}}function xe({waves:e,hull:t}){return B+e.shader()+ye(t)+`
vec3 skyColour(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 up = mix(uSkyHor.rgb, uSkyZen.rgb, pow(h, 0.55));
  float mu = max(dot(d, uSunDir.xyz), 0.0);
  vec3 glow = uSunCol.rgb / max(uSunDir.w, 0.001) * uSunCol.w * (0.05 * pow(mu, 4.0) + 0.16 * pow(mu, 32.0) + 0.9 * pow(mu, 900.0));
  return mix(uSkyHor.rgb * 0.86, up + glow, smoothstep(-0.08, 0.01, d.y));
}
float boatShade(vec3 p) {
  vec3 L = uSunDir.xyz;
  float ly = max(L.y, 0.05);
  vec3 a = toBoat(p + L * ((0.1 - p.y) / ly));
  vec3 b = toBoat(p + L * ((0.42 - p.y) / ly));
  vec3 c = toBoat(p + L * ((0.62 - p.y) / ly));
  float wa = min(hullBreadth(clamp(-a.z,-${(t.half-.01).toFixed(4)},${(t.half-.01).toFixed(4)})) - abs(a.x),${(t.half-.01).toFixed(4)}-abs(a.z));
  float wb = min(hullBreadth(clamp(-b.z,-${(t.half-.01).toFixed(4)},${(t.half-.01).toFixed(4)})) - abs(b.x),${(t.half-.01).toFixed(4)}-abs(b.z));
  float sm = -c.z + ${(t.half+.2).toFixed(4)};
  float wm = .23-length(vec2(c.x,.79*sm));
  float occ = max(max(smoothstep(-.21,.26,wa), smoothstep(-.42,.51,wb)),.62*smoothstep(-.58,.44,wm));
  return 1.0 - .973 * occ * step(0.5, uBoat.w);
}

vec4 shadeWater(vec3 world, vec3 wakeData) {
  float t = uCamPos.w;
  vec3 eye = uCamPos.xyz;
  vec3 toEye = eye - world;
  float dist = length(toEye);
  vec3 V = toEye / dist;
  vec2 P = vec2(world.x, world.z);
  vec3 q = toBoat(world);
  if (uBoat.w > 0.5) {
    if (hullInside(q) > -0.004) {
      discard;
    }
  }
  float zv = dot(-toEye, uCamFwd.xyz);
  vec2 ndc = vec2(dot(-toEye, uCamRight.xyz) / (zv * uCamFwd.w * uCamRight.w), dot(-toEye, uCamUp.xyz) / (zv * uCamFwd.w));
  vec2 coord = ndc * 0.5 + 0.5;
  float fp = dist * uCamUp.w / max(sqrt(max(V.y, 0.0)), 0.1);

  // Wind waves (filtered by footprint) and their unresolved variance.
  float gain = waveGain(P, t);
  vec4 wv = waveField(P, t, fp, gain);
  float variance = wv.w;
  vec2 grad = vec2(wv.x, wv.y);

  vec2 ringG = vec2(wakeData.x,wakeData.y);
  grad = grad + ringG;

  // The hull's own wave system: bow pressure crest, side trough, stern hollow.
  if (uBoat.y > 0.0005 && uBoat.w > 0.5 && length(q) < 12.0) {
    float ex = 0.07;
    float hx = selfAt(P + vec2(ex, 0.0)) - selfAt(P - vec2(ex, 0.0));
    float hz = selfAt(P + vec2(0.0, ex)) - selfAt(P - vec2(0.0, ex));
    grad = grad + vec2(hx, hz) / (2.0 * ex);
  }

  // Two moving ripple bands with different headings. Each is a filtered
  // slope field. Move subpixel energy into the lobe, not into flashing pixels.
  vec2 slopeUV = P * vec2(.242, .357) + vec2(.029,-.046) * t + grad * .085;
  vec2 crossUV = vec2(.78 * P.x - .62 * P.y, .62 * P.x + .78 * P.y) * .636 + vec2(-.049,-.018) * t;
  float largeMip = max(0.0, log2(max(.01, 84.0 * fp)));
  float smallMip = max(0.0, log2(max(.01, 162.8 * fp)));
  vec4 swellTex = texLod(tGrain, slopeUV, largeMip);
  vec4 chopTex = texLod(tGrain, crossUV, smallMip);
  vec2 shortA = vec2(swellTex.x,swellTex.y) - .5;
  vec2 shortB = vec2(chopTex.x,chopTex.y) - .5;
  vec2 capillary = shortA * vec2(.152,.227) + vec2(.78*shortB.x+.62*shortB.y,-.62*shortB.x+.78*shortB.y) * .151;
  grad = grad + capillary * (.54 + .47 * gain);
  variance = variance + .0013 * smoothstep(1.0,4.0,smallMip);

  // Local material coordinates are independent of the direction stored
  // in each wake texel. Rotating world positions by a varying flow angle
  // near a turn would create discontinuities and long, stretched streaks.
  vec2 lobeUV = P * .166 + vec2(.005,-.009) * t;
  vec4 eddyTex = texLod(tGrain, lobeUV, largeMip);
  vec2 ripple = vec2(eddyTex.x,eddyTex.y)-.5;
  vec2 drift = ripple*.50 + (vec2(swellTex.z,chopTex.z)-.5)*.23;
  vec2 fuv = (P + drift) * uFoam.w;
  vec4 fm = texMap(tFoam, fuv);
  vec2 rel = (P - vec2(uFoam.x, uFoam.y)) * uFoam.w;
  float win = smoothstep(0.0,.04,rel.x)*smoothstep(0.0,.04,rel.y)*(1.0-smoothstep(.96,1.0,rel.x))*(1.0-smoothstep(.96,1.0,rel.y));
  float mass = fm.x * 2.0 * win;
  float air = fm.y * win;
  float speed = smoothstep(.7,4.9,uBoat.x);
  float nearEdge = max(0.0,hullBreadth(-q.z));
  float beside = abs(q.x) - nearEdge;
  float rail = (1.0-smoothstep(.0,.24 + .33*speed,abs(beside))) * smoothstep(-1.68,-.58,q.z)*(1.0-smoothstep(1.8,2.25,q.z));
  float sternDist = max(0.0,q.z-1.6);
  float jet = 1.0-smoothstep(.02,.24+.083*sternDist,abs(abs(q.x)-.65-.271*sternDist));
  float young = jet*smoothstep(1.38,2.5,q.z)*(1.0-smoothstep(2.6,6.6,q.z));
  float attached = (rail * .68 + young*1.07) * speed * uBoat.w;
  float crush = smoothstep(.19,.74,wakeData.z)*smoothstep(.043,.212,length(ringG));
  mass = mass + attached * (.35+.47*swellTex.z)+.18*crush;
  air = clamp(air + attached * .36, 0.0,1.0);
  float cover = 0.0;
  float bub = 0.0;
  float tone = 1.0;
  if (mass > .001 || air > .001) {
    vec2 od = vec2(fm.z,fm.w) * 2.0 - 1.0;
    float ang = .5 * atan2(od.y,od.x);
    vec2 dir = vec2(cos(ang),sin(ang));
    vec2 uv0 = (P + .095*ripple) * .427 + vec2(t*.012, t*.019);
    vec2 uv1 = (P + .052*ripple) * 1.071 + vec2(t*.018, t*.023);
    vec2 uv2 = (P + .029*ripple) * 2.183 + vec2(t*.035, t*.029);
    vec2 trailLo = uv0 - dir*.068;
    vec2 trailHi = uv0 + dir*.068;
    float foamMip = max(0.0, log2(max(.01,109.0*fp)));
    float poreMip = max(0.0, log2(max(.01, 235.0*fp)));
    float mistMip = max(0.0, log2(max(.01, 488.0*fp)));
    vec4 a = texLod(tGrain,uv0,foamMip);
    vec4 b = texLod(tGrain,uv1,poreMip);
    vec4 c = texLod(tGrain,uv2,mistMip);
    float filament = .5*(texLod(tGrain,trailHi,foamMip).z+texLod(tGrain,trailLo,foamMip).z);
    float fibre = .37*a.z+.20*filament+.27*b.z+.16*c.z;
    float mixture = (.381*mass + .14*air) * (.54+.80*eddyTex.z);
    float holes = clamp((b.w-.51)*.277+(c.w-.51)*.16,-.28,.27);
    float broken = mixture+(fibre-.5)*1.45+holes+.075*crush;
    float border = .315+min(.3,fp*2.7);
    cover = smoothstep(.02,.295,mixture)*smoothstep(.335-border,.335+border,broken);
    tone = .455+.36*b.w+.27*(a.z-.5);
    cover = cover*(.735+.16*c.w);
    bub = clamp((air*.79+mass*.144)*(.35+fibre*.91+.30*eddyTex.z),.0,.97);
    grad = grad + (vec2(b.x,c.y)-.5)*(.37*air+.125*mass);
    variance = variance + .013*air+.005*cover;
  }
  vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));

  // Reflection and the sun.
  vec3 L = uSunDir.xyz;
  float NdV = max(dot(N, V), 0.02);
  float fres = 0.02 + 0.98 * pow(1.0 - NdV, 5.0);
  vec3 Rv = reflect(-V, N);
  vec3 refl = skyColour(vec3(Rv.x, abs(Rv.y), Rv.z));
  vec2 nh = vec2(N.x, N.z);
  vec2 mshift = vec2(dot(nh, vec2(uCamRight.x, uCamRight.z)), -dot(nh, vec2(uCamFwd.x, uCamFwd.z))) * (0.22 / (1.0 + 0.03 * dist));
  vec2 mc = clamp(vec2(coord.x, 1.0 - coord.y) + mshift, vec2(0.002, 0.002), vec2(0.998, 0.998));
  vec3 mirror = texRT(tMirror, mc).rgb;
  refl = mix(refl,mirror,uSkyZen.w);
  refl = refl * mix(.76,1.0,smoothstep(.08,.38,NdV));
  vec3 Hh = normalize(L + V);
  float NdH = max(dot(N, Hh), 0.0);
  float NdL = max(dot(N, L), 0.0);
  float a2 = .00062 + .68 * variance;
  float dd = NdH * NdH * (a2 - 1.0) + 1.0;
  float D = a2 / (3.14159 * dd * dd);
  float fs = 0.02 + 0.98 * pow(1.0 - max(dot(Hh, V), 0.0), 5.0);
  float kk = 0.5 * sqrt(a2);
  float G = NdL / (NdL * (1.0 - kk) + kk) * (NdV / (NdV * (1.0 - kk) + kk));
  float spec = min(D * fs * G / (4.0 * NdV), 14.0);

  // Refraction: bed colour, its depth and the path inside the water.
  float d0 = texDepth(tDepth, coord);
  float zo = uProj.y / (mix(d0, d0 * 2.0 - 1.0, uProj.z) + uProj.x);
  float thick0 = max(zo - zv, 0.0);
  vec2 rofs = vec2(dot(N, uCamRight.xyz), dot(N, uCamUp.xyz)) * (uAbsorb.w * min(thick0, 2.5) / max(zv, 1.0));
  vec2 rc = coord - rofs;
  float d1 = texDepth(tDepth, rc);
  float zr = uProj.y / (mix(d1, d1 * 2.0 - 1.0, uProj.z) + uProj.x);
  bool bad = zr < zv + 0.01;
  rc = select(rc, coord, bad);
  zr = select(zr, zo, bad);
  vec3 bed = texRT(tColour, rc).rgb;
  vec2 rn = rc * 2.0 - 1.0;
  vec3 ray = normalize(uCamFwd.xyz + uCamRight.xyz * (rn.x * uCamFwd.w * uCamRight.w) + uCamUp.xyz * (rn.y * uCamFwd.w));
  vec3 bedP = eye + ray * (zr / max(dot(ray, uCamFwd.xyz), 0.05));
  float depthB = max(-bedP.y, 0.0);
  // In-water path along the refracted ray (Snell, n = 1.333), not the
  // straight screen ray: grazing views see through a shorter column.
  float cosT = sqrt(max(1.0 - (1.0 - NdV * NdV) / 1.7778, 0.04));
  float under = min(length(bedP - world), depthB / cosT);
  vec3 mid = world + (bedP - world) * min(0.35, 1.2 / max(under, 0.001));

  // Sun visibility under water: hull footprint and terrain along the sun ray.
  float csWater = sqrt(.4375+.5625*L.y*L.y);
  vec3 entryShift = vec3(.75*L.x/csWater,1.0,.75*L.z/csWater);
  float visB = boatShade(bedP + entryShift*depthB);
  float visM = boatShade(mid + entryShift*max(0.0,-mid.y));
  float lb = 1.0;
  float lm = 1.0;
  for (int k = 0; k < 9; k++) {
    float sd = 0.5 + float(k * k) * 0.45;
    vec3 sa = bedP + L * sd;
    vec3 sb = mid + L * sd;
    vec2 ua = (vec2(sa.x, sa.z) - vec2(uLand.x, uLand.y)) * vec2(uLand.z, uLand.w);
    vec2 ub = (vec2(sb.x, sb.z) - vec2(uLand.x, uLand.y)) * vec2(uLand.z, uLand.w);
    float ha = texMap(tLand, ua).x;
    float hb = texMap(tLand, ub).x;
    lb = min(lb, smoothstep(-0.2, 0.3 + 0.04 * sd, sa.y - ha));
    lm = min(lm, smoothstep(-0.2, 0.3 + 0.04 * sd, sb.y - hb));
  }
  visB = visB * lb;
  visM = visM * lm;
  float visS = boatShade(world+vec3(.39*shortA.x,.035*shortA.y,.36*shortB.x))*lm;

  // Caustics from the curvature of the waves where the sun ray entered.
  float ct = sqrt(max(1.0 - (1.0 - L.y * L.y) / 1.7778, 0.05));
  vec2 lh = vec2(L.x, L.z) / max(length(vec2(L.x, L.z)), 0.0001);
  vec2 ent = vec2(bedP.x, bedP.z) + lh * (depthB * sqrt(1.0 - ct * ct) / ct);
  vec2 distort = vec2(valueNoise(ent*.63),valueNoise(ent*.76+8.3))-.5;
  vec4 wb = waveField(ent+.42*distort,t*.36,fp*1.4+depthB*.027+.048,waveGain(ent,t));
  float J = 1.0 + min(depthB,2.0) * .415 * wb.z;
  float caust = (inverseSqrt(J * J + 0.04) - 1.0) * smoothstep(0.03, 0.35, depthB) * (1.0 - smoothstep(6.0, 14.0, depthB));
  caust = max(caust, -0.6) * visB * uScatter.w;

  // Absorption, in-scattering and bubbles.
  vec3 Tdown = exp(-uAbsorb.rgb * (depthB / ct));
  vec3 Tview = exp(-uAbsorb.rgb * under);
  vec3 lit = uSunCol.rgb * (max(L.y, 0.0) * (0.25 + 0.75 * visM)) + uAmbient.rgb;
  vec3 inscat = uScatter.rgb * lit * (1.0 - Tview);
  float patchy = valueNoise(vec2(bedP.x,bedP.z)*.81)+.5*valueNoise(vec2(bedP.x,bedP.z)*2.63);
  float solar = mix(.36,1.0,visB);
  vec3 water = bed * (.72 + .35*patchy) * solar * (1.0 + caust) * Tdown * Tview + inscat;
  float proximity = 1.0-smoothstep(.7,1.68,abs(q.x));
  water = water*(1.0-.52*proximity*(1.0-smoothstep(1.42,3.8,abs(q.z))));
  vec3 aerated = mix(vec3(.25,.55,.44),vec3(.69,.86,.78),.32*bub)*lit*.34;
  water = mix(water, aerated, bub * .36);

  vec3 col = mix(water, refl, fres);
  col = col + uSunCol.rgb * (spec * visS * .63 * (1.0 - cover) * (1.0-.84*bub));
  vec3 foamCol = vec3(0.86, 0.9, 0.9) * tone * (uSunCol.rgb * (max(L.y, 0.0) * (0.2 + 0.8 * visS) * 0.8) + uAmbient.rgb * uAmbient.w);
  col = mix(col, foamCol, cover);
  float fogA = uFog.w * dist;
  col = mix(col, uFog.rgb, 1.0 - exp(-fogA * fogA));
  return vec4(col, 1.0);
}
`}function Se(e=.105,n=11,r=860){if(!(e>=.04&&e<=.5&&n>=4&&n<24&&r>n&&r<5e3))throw RangeError(`Grid bounds`);let i=[0];for(let t=0;t<r;)t+=e+Math.max(0,t-n)*.079,i.push(t);let a=[...i.slice(1).reverse().map(e=>-e),...i],o=a.length,s=a.map((e,t)=>Math.max(e-a[Math.max(0,t-1)],a[Math.min(o-1,t+1)]-e)),c=new Float32Array(3*o*o),l=new Uint32Array(6*(o-1)*(o-1)),u=0;for(let e=0,t=0;e<o;e++)for(let n=0;n<o;n++,t++)c[t*3]=a[n],c[t*3+1]=Math.max(s[n],s[e]),c[t*3+2]=a[e],n!==o-1&&e!==o-1&&(l[u++]=t,l[u++]=t+o,l[u++]=t+1,l[u++]=t+1,l[u++]=t+o,l[u++]=t+o+1);let d=new v;return d.setAttribute(`position`,new t(c,3)),d.setIndex(new t(l,1)),d}function Ce(e){let{width:t,height:n,data:i}=e,a=new Uint16Array(t*n);for(let e=0;e<a.length;e++)a[e]=u.toHalfFloat(Math.max(-60,Math.min(60,i[e])));let o=new m(a,t,n,A,d);return o.magFilter=o.minFilter=r,o.wrapS=o.wrapT=h,o.generateMipmaps=!1,o.needsUpdate=!0,o.name=`Skiff terrain heights`,o}async function we({renderer:e,waves:t,hull:i,wake:o,land:c,optics:u,sky:f,mirror:h=.5}={}){let g=!!e?.isWebGPURenderer;if(!g&&!e?.isWebGLRenderer)throw TypeError(`Expected a Three.js renderer`);if(g&&(await e.init(),!e.backend?.isWebGPUBackend))throw TypeError(`For WebGL 2 use WebGLRenderer, not the compatibility backend`);if(!t?.shader||!i?.shader||!o?.pack||!c?.data)throw TypeError(`Expected waves, hull, wake and land`);let v=g||e.extensions.has(`EXT_color_buffer_float`)||e.extensions.has(`EXT_color_buffer_half_float`),y=v?d:_,x=new ee(1,1,{type:y,depthTexture:new s(1,1),minFilter:r,magFilter:r,generateMipmaps:!1});x.texture.name=`Skiff opaque colour`;let T=h>0?F(e,{type:y,filtered:!1}):null,E=new m(o.packed,o.cells,o.cells,C,_);E.wrapS=E.wrapT=w,E.magFilter=E.minFilter=r,E.generateMipmaps=!1,E.needsUpdate=!0,E.name=`Skiff foam field`;let D=new m(o.rings,o.trail,2,C,O);D.magFilter=D.minFilter=j,D.generateMipmaps=!1,D.needsUpdate=!0,D.name=`Skiff wave trail`;let k=Ce(c),A=Object.fromEntries(ge.map(e=>[e,new l]));A.uGrid=new l;let M=te(),N={tColour:x.texture,tDepth:x.depthTexture,tMirror:x.texture,tFoam:E,tTrail:D,tLand:k,tGrain:M},P={uniforms:ge,textures:_e,entry:`shadeWater`,source:xe({waves:t,hull:i})},I=be({waves:t,hull:i,trail:o.trail,interval:o.interval,life:o.life}),L=.105,R,z=null;if(g){let[{NodeMaterial:e},t]=await Promise.all([W(()=>import(`./three.webgpu-H5aKrF68.js`),__vite__mapDeps([0,1,2]),import.meta.url),W(()=>import(`./three.tsl-BaY8kUiE.js`),__vite__mapDeps([3,4,2,1]),import.meta.url)]);z={};let n=t.positionGeometry,r=t.wgslFn(me(I))(n,...I.uniforms.map(e=>t.uniform(A[e])),t.texture(D)).toVar(),i=t.uniform(A.uGrid),a=t.vec3(n.x.add(i.x),r.x,n.z.add(i.y)).toVar(),o=[t.varying(a,`vBoatWater`),t.varying(r.yzw,`vBoatWaves`)];for(let e of he(P))if(e.kind===`uniform`)o.push(t.uniform(A[e.name]));else if(e.kind===`sampler`)o.push(t.sampler(z[e.name]));else{let n=t.texture(N[e.name]);n.getUniformHash=()=>n.uuid,z[e.name]=n,o.push(n)}R=new e,R.positionNode=a,R.fragmentNode=t.wgslFn(me(P))(...o)}else{let e={};for(let t of Object.keys(A))e[t]={value:A[t]};for(let[t,n]of Object.entries(N))e[t]={value:n};let t=de(I)+`
varying vec3 vWorld;
varying vec3 vBoatWaves;
void main(){
  vec4 field = liftGrid(position);
  vWorld = vec3(position.x+uGrid.x,field.x,position.z+uGrid.y);
  vBoatWaves = field.yzw;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.0);
}`;R=new n({uniforms:e,vertexShader:t,fragmentShader:de(P)+`
varying vec3 vWorld;
varying vec3 vBoatWaves;
void main() {
  gl_FragColor = shadeWater(vWorld, vBoatWaves);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`})}R.name=`WateryJS skiff water`;let B=new S(Se(L),R);B.name=`WateryJS skiff water`,B.frustumCulled=!1,B.visible=!1,B.castShadow=B.receiveShadow=!1;function V(e,t){z?z[e].value=t:R.uniforms[e].value=t}function H(e){A.uAbsorb.set(...e.absorb,e.refraction??.06),A.uScatter.set(...e.scatter,e.caustics??1)}function U(e){let t=new a(...e.sun).normalize();A.uSunDir.set(t.x,t.y,t.z,e.intensity),A.uSunCol.set(e.sunColour[0]*e.intensity,e.sunColour[1]*e.intensity,e.sunColour[2]*e.intensity,e.glow),A.uSkyZen.set(...e.zenith,A.uSkyZen.w),A.uSkyHor.set(...e.horizon,0),A.uAmbient.set(...e.ambient,e.foamAmbient??1.1),A.uFog.set(...e.fog,e.density)}H(u),U(f),A.uLand.set(c.minX,c.minZ,1/(c.maxX-c.minX),1/(c.maxZ-c.minZ));let G=new p,K=new b,re=0,q=-1,J=-1,Y=!1,ie=!1,X=[],ae=[],oe=[];function se(e,t){if(!e){A.uBoat.set(0,0,0,0);return}e.updateWorldMatrix(!0,!1),K.copy(e.matrixWorld).invert();let n=K.elements;A.uBoatA.set(n[0],n[4],n[8],n[12]),A.uBoatB.set(n[1],n[5],n[9],n[13]),A.uBoatC.set(n[2],n[6],n[10],n[14]),A.uBoat.set(t,ne(t),0,1)}function Z(t,n){t.updateMatrixWorld();let r=t.matrixWorld.elements,i=t.projectionMatrix.elements,a=-r[8],o=-r[9],s=-r[10],c=Math.hypot(a,o,s),l=Math.hypot(r[0],r[1],r[2]),u=Math.hypot(r[4],r[5],r[6]),d=e.getRenderTarget();d?G.set(d.width,d.height):e.getDrawingBufferSize(G);let f=1/i[5];A.uCamPos.set(r[12],r[13],r[14],n),A.uCamFwd.set(a/c,o/c,s/c,f),A.uCamRight.set(r[0]/l,r[1]/l,r[2]/l,i[5]/i[0]),A.uCamUp.set(r[4]/u,r[5]/u,r[6]/u,2*f/Math.max(1,G.y)),A.uProj.set(i[10],i[14],+!g,t.far)}function ce(e){let t=X.length;X.push(e),ae[t]=e.autoUpdate,oe[t]=e.needsUpdate}function le(t,n,r){if(ie)throw Error(`Water disposed`);if(!Number.isFinite(r))throw RangeError(`Expected finite seconds`);X.length=0,g?t.traverse(e=>{e.isLight&&e.castShadow&&e.shadow&&ce(e.shadow)}):ce(e.shadowMap),Z(n,r),A.uGrid.set(Math.round(n.position.x/L)*L,Math.round(n.position.z/L)*L,L,0);let i=Math.max(1,G.x),a=Math.max(1,G.y);(x.width!==i||x.height!==a)&&x.setSize(i,a),(o.foamRevision??o.version)!==q&&(o.pack(),E.needsUpdate=!0,q=o.foamRevision??o.version),(o.ringRevision??o.version)!==J&&(D.needsUpdate=!0,J=o.ringRevision??o.version);let s=o.window;A.uFoam.set(s.minX,s.minZ,s.size,1/s.size),B.parent||t.add(B);let c=e.getRenderTarget(),l=e.autoClear,u=e.getActiveCubeFace?.()??0,d=e.getActiveMipmapLevel?.()??0;try{e.autoClear=!0,B.visible=!1;for(let e of X)e.autoUpdate=!1,e.needsUpdate=!0;let r=null;T&&n.position.y>.05&&(r=T.capture(t,n,0,Math.max(1,Math.round(i*h)),Math.max(1,Math.round(a*h)))),Y=!!r,r&&V(`tMirror`,r),A.uSkyZen.w=+!!Y,e.setRenderTarget(x),e.render(t,n),B.visible=!0,e.setRenderTarget(c,u,d),e.render(t,n)}finally{B.visible=!1,e.autoClear=l;for(let e=0;e<X.length;e++)X[e].autoUpdate=ae[e],X[e].needsUpdate=oe[e];X.length=0,e.setRenderTarget(c,u,d)}re++}function ue(){ie||(ie=!0,B.removeFromParent(),B.geometry.dispose(),R.dispose(),x.dispose(),T?.dispose(),E.dispose(),D.dispose(),k.dispose(),M.dispose())}return{mesh:B,uniforms:A,render:le,boat:se,setOptics:H,setSky:U,dispose:ue,get stats(){return{renderer:g?`webgpu`:`webgl2`,hdr:v,mirrored:Y,frame:re,width:x.width,height:x.height,foamCells:o.cells,trail:o.trail,wakeBytes:o.bytes,disposed:ie}}}}var Q={cx:-10,cz:-128,ax:122,az:97},Te=[{x:-74,z:-178,r:15,h:7},{x:52,z:-212,r:22,h:11},{x:-18,z:-232,r:9,h:4}];function Ee(e){let t=Math.min(1,Math.max(0,(22-e)/52));return .8-3*Math.sin(Math.PI*t)+.9*Math.sin(e*.031)*H(20,60,e)}function De(e){return 10.2+1.6*Math.sin(e*.093+1.3)+1*Math.sin(e*.21)}function Oe(e,t){return .5*L(e,t)+.28*L(e*2.03+7.1,t*2.03-3.3)+.14*L(e*4.1-2.2,t*4.1+9.4)+.08*L(e*8.3,t*8.3)}function ke(e,t,n){let r=.8829,i=.4695,a=(r*e-i*t)/n,o=(i*e+r*t)/n*1.3,s=Math.floor(a),c=Math.floor(o),l=9,u=9;for(let e=-1;e<=1;e++)for(let t=-1;t<=1;t++){let n=s+t,r=c+e,i=n+.15+.7*R(n*1.7,r*3.1),d=r+.15+.7*R(n*5.3+11,r*.7-4),f=Math.hypot(i-a,d-o);f<l?(u=l,l=f):f<u&&(u=f)}return u-l}function Ae(e,t){let n=De(t)-Math.abs(e-Ee(t)),r=t>-60?n:-99,i=(e-Q.cx)/Q.ax,a=(t-Q.cz)/Q.az,o=(1-Math.hypot(i,a))*Math.min(Q.ax,Q.az),s=Math.max(6-Math.abs(r-o),0)/6,c=Math.max(r,o)+s*s*6*.25;for(let n of Te)c=Math.min(c,Math.hypot(e-n.x,t-n.z)-n.r);return c+3.2*(Oe(e/11,t/11)-.5)+1.1*(L(e/3.4,t/3.4)-.5)}function je(e,t){let n=(e-Q.cx)/Q.ax,r=(t-Q.cz)/Q.az;return H(0,28,(1-Math.hypot(n,r))*Math.min(Q.ax,Q.az))}function Me(e,t,n=null){let r=Ae(e,t),i=je(e,t),a=ke(e,t,4.6),o=ke(e+31,t-17,2.1),s=.55+.45*L(e/7,t/7)+.12*(L(e/2.3+5,t/2.3)-.5),c=H(.015,.16,a)**.45*s*(.82+.18*H(.01,.1,o)),l=Math.exp(-(((r+3)/7)**2)),u;if(r>=0){let n=3.1+19*i;u=-(.85*(1-Math.exp(-r/1.3))+(n-.85)*H(1.2,7+26*i,r)),u+=.16*(Oe(e/2.6,t/2.6)-.5)+.05*(L(e*1.4,t*1.4)-.5)}else{let n=-r;u=.32*(1-Math.exp(-n/.7))+1.3*H(.4,6,n)+2.2*H(5,18,n)+(9+26*Oe(e/60,t/60))*H(16,90,n)*(.4+.6*Oe(e/23,t/23))}u+=l*(.95*c-.35)*(1-.6*i);for(let n of Te){let r=Math.hypot(e-n.x,t-n.z)/n.r;u+=n.h*Math.exp(-r*r*1.6)*(.7+.3*c)}return n&&(n.shore=r,n.slab=c,n.bank=l,n.open=i,n.crack=a),u}function Ne(e,t,n,r,i,a){let o=[],s=e;for(;s<t;){o.push(s);let e=s<n?n-s:s>r?s-r:0;s+=Math.min(a,i*1.065**(e/i*.2)+e*.045)}return o.push(t),o}function Pe(e){let n=Ne(-260,260,-27,27,.36,7),r=Ne(-330,115,-48,62,.36,7),i=n.length,a=r.length,o=new Float32Array(i*a*3),s=new Float32Array(i*a*3),c={};for(let e=0;e<a;e++)for(let t=0;t<i;t++){let a=n[t],l=r[e],u=(e*i+t)*3,d=Me(a,l,c);o[u]=a,o[u+1]=d,o[u+2]=l;let f=Oe(a/4.5,l/4.5),p=L(a*1.7,l*1.7),m=.5+.5*(L(a/17+4,l/17)-.5)*2,h=.31+.04*m,g=.305+.025*m,_=.3-.012*m,v=1-H(.015,.12,c.crack),y=.84+.28*f+.07*p-.42*v*c.bank;d<0&&(h=.34+.025*m,g=.322+.015*m,_=.285,y*=.9+.14*H(-2.5,-.3,d));let b=1-H(0,.22,d);y*=1-.34*b*H(-.4,0,d);let x=H(14,60,-c.shore);h+=(.3-h)*x,g+=(.3-g)*x,_+=(.295-_)*x,s[u]=h*y,s[u+1]=g*y,s[u+2]=_*y}let l=new Uint32Array((i-1)*(a-1)*6),u=0;for(let e=0;e<a-1;e++)for(let t=0;t<i-1;t++){let n=e*i+t,r=n+1,a=n+i,o=a+1;t+e&1?(l[u++]=n,l[u++]=a,l[u++]=r,l[u++]=r,l[u++]=a,l[u++]=o):(l[u++]=n,l[u++]=a,l[u++]=o,l[u++]=n,l[u++]=o,l[u++]=r)}let d=new v;d.setAttribute(`position`,new t(o,3)),d.setAttribute(`color`,new t(s,3)),d.setIndex(new t(l,1)),d.computeVertexNormals(),d.computeBoundingSphere();let f=new S(d,new k({vertexColors:!0,roughness:.93,metalness:0}));return f.name=`Skiff terrain`,f.receiveShadow=f.castShadow=!0,f}function Fe({minX:e=-96,maxX:t=96,minZ:n=-170,maxZ:r=80,width:i=256,height:a=336}={}){let o=new Float32Array(i*a);for(let s=0;s<a;s++)for(let c=0;c<i;c++)o[s*i+c]=Me(e+(t-e)*c/(i-1),n+(r-n)*s/(a-1));return{minX:e,maxX:t,minZ:n,maxZ:r,width:i,height:a,data:o}}function Ie(e,t=3){let n=new c(1,t),r=n.attributes.position,i=new a,o=I(e),s=o()*50,l=o()*50,u=.5+.2*o(),d=o()*.3;for(let e=0;e<r.count;e++){i.fromBufferAttribute(r,e);let t=L(i.x*1.3+s,i.z*1.3+i.y*.7+l),n=L(i.x*3.1+l,i.y*3.1-s),a=.82+.3*t+.06*n;i.multiplyScalar(a),i.y*=u*(i.y<0?.8:1),i.x+=d*i.y,r.setXYZ(e,i.x,i.y,i.z)}return n.computeVertexNormals(),n}function Le(e){let t=I(e^356382),n=[0,1,2,3].map(t=>Ie(e*7+t*131)),r=[],i=1.2,s=new Map,c=(e,t)=>e*73856093^t*19349663,l=(e,t,n)=>{let r=Math.floor((e-n-1.6)/i),a=Math.floor((e+n+1.6)/i),o=Math.floor((t-n-1.6)/i),l=Math.floor((t+n+1.6)/i);for(let i=r;i<=a;i++)for(let r=o;r<=l;r++)for(let a of s.get(c(i,r))??[])if(Math.hypot(a.x-e,a.z-t)<(a.r+n)*1.08)return!1;return!0},u={};for(let e=0;e<9e3&&r.length<520;e++){let e=-44+t()*100,a=t()<.5?-1:1,o=Ee(e)+a*(4+t()*14),d=Me(o,e,u),f=u.shore;if(f<-2.5||f>6.5||d<-2.2)continue;let p=f<1.2&&t()<.12?.55+t()*.7:.1+t()**2.2*.42;if(!l(o,e,p))continue;let m={x:o,z:e,r:p,y:d,kind:Math.floor(t()*n.length),yaw:t()*6.283,tilt:(t()-.5)*.3,tone:t()};r.push(m);let h=Math.floor(o/i),g=Math.floor(e/i);s.has(c(h,g))||s.set(c(h,g),[]),s.get(c(h,g)).push(m)}let d=new k({color:16777215,roughness:.82,metalness:0}),f=new D;f.name=`Skiff stones`;let p=new b,m=new P,h=new N,g=new T;return n.forEach((e,t)=>{let n=r.filter(e=>e.kind===t),i=new o(e,d,n.length);n.forEach((e,t)=>{m.setFromEuler(h.set(e.tilt,e.yaw,e.tilt*.6));let n=e.r*(.3+.15*e.tone);p.compose(new a(e.x,e.y+e.r*.55-n,e.z),m,new a(e.r,e.r,e.r)),i.setMatrixAt(t,p);let r=e.tone,o=.27+.12*R(e.x*3.1,e.z*1.7);i.setColorAt(t,g.setRGB(o*(1.02+.06*r),o*(1+.02*r),o*(.98-.05*r)))}),i.instanceMatrix.needsUpdate=!0,i.instanceColor&&(i.instanceColor.needsUpdate=!0),i.castShadow=i.receiveShadow=!0,i.computeBoundingSphere(),f.add(i)}),f.userData.count=r.length,f}function Re(e){let t=new D;t.name=`Skiff ridges`;for(let[n,r]of[{z:-372,h:70,k:.0065,tone:.33},{z:-428,h:120,k:.0042,tone:.36},{z:-300,h:34,k:.011,tone:.3,x0:-520,x1:-150},{z:-320,h:42,k:.009,tone:.31,x0:170,x1:560}].entries()){let i=r.x0??-760,a=r.x1??760,o=Math.round((a-i)/6),s=[],c=[];for(let t=0;t<=o;t++){let l=i+(a-i)*t/o,u=r.h*(.35+.65*Oe(l*r.k+n*13+e%97,n*3.3)**1.6)*H(i-1,i+90,l)*(1-H(a-90,a+1,l)),d=r.z+30*(L(l*.004,n)-.5);if(s.push(l,-6,d+25,l,u*.55,d+8,l,u,d),t<o){let e=t*3;c.push(e,e+3,e+1,e+1,e+3,e+4,e+1,e+4,e+2,e+2,e+4,e+5)}}let l=new v;l.setAttribute(`position`,new M(s,3)),l.setIndex(c),l.computeVertexNormals();let u=new S(l,new k({color:new T(r.tone,r.tone*1.02,r.tone*1.06),roughness:1}));u.name=`Skiff ridge `+n,t.add(u)}return t}function ze({start:e=[.8,22],loop:t={x:-30,z:-98,r:37}}={}){let n=[];for(let t=e[1];t>=-32;t-=.5)n.push([Ee(t),t]);let r=[t.x+t.r,t.z],i=n[n.length-1],a=Math.hypot(r[0]-i[0],r[1]-i[1]);for(let e=.5;e<a;e+=.5){let t=e/a,o=t*t*(3-2*t);n.push([i[0]+(r[0]-i[0])*o,i[1]+(r[1]-i[1])*t])}let o=[0];for(let e=1;e<n.length;e++)o.push(o[e-1]+Math.hypot(n[e][0]-n[e-1][0],n[e][1]-n[e-1][1]));let s=o[o.length-1],c=2*Math.PI*t.r;function l(e,r={}){if(e<=s){let t=0,i=o.length-1;for(;i-t>1;){let n=t+i>>1;o[n]<=e?t=n:i=n}let a=Math.max(0,(e-o[t])/Math.max(1e-6,o[i]-o[t]));return r.x=n[t][0]+(n[i][0]-n[t][0])*a,r.z=n[t][1]+(n[i][1]-n[t][1])*a,r}let i=-(e-s)/t.r;return r.x=t.x+t.r*Math.cos(i),r.z=t.z+t.r*Math.sin(i),r}let u={};function d(e,t,n=0,r=4,i=30){let a=n,o=1/0;for(let s=Math.max(0,n-r);s<=n+i;s+=.25){l(s,u);let n=(u.x-e)**2+(u.z-t)**2;n<o&&(o=n,a=s)}return a}function f(e,t){return d(e,t,0,0,s+c)}return{at:l,nearest:d,nearestAll:f,leadLength:s,loopLength:c,loop:t}}var Be={chase:{back:7.38,side:.16,up:2.45,ahead:2.55,lookY:-.26},high:{back:5.85,side:1.25,up:6.75,ahead:2.2,lookY:0},top:{back:4.3,side:2.3,up:9.75,ahead:.52,lookY:0},stern:{back:5.95,side:-1.25,up:4.15,ahead:-.4,lookY:-.15}};function Ve({ground:e}){let t={heading:0,rate:0,x:0,z:0,slow:0};function n(e){let n=e.state;Object.assign(t,{heading:n.heading,rate:0,x:n.x,z:n.z,slow:n.heading})}function r(e,n){let r=n.state,i=r.heading-t.heading;i=Math.atan2(Math.sin(i),Math.cos(i));let a=2.4;t.rate+=(a*a*i-2*a*t.rate)*e,t.heading+=t.rate*e;let o=r.heading-t.slow;o=Math.atan2(Math.sin(o),Math.cos(o)),t.slow+=o*(1-Math.exp(-e/2.6));let s=1-Math.exp(-e/.18);t.x+=(r.x-t.x)*s,t.z+=(r.z-t.z)*s}r.reset=n;function i(n,r,i,a,o=t){let s=Be[r]??Be.chase,c=r===`high`?o.slow:o.heading,l=-Math.sin(c),u=-Math.cos(c),d=Math.cos(c),f=-Math.sin(c),p=o.x+l*s.ahead,m=o.z+u*s.ahead,h=s.lookY,g=o.x-l*s.back+d*s.side,_=o.z-u*s.back+f*s.side,v=g-p,y=s.up-h,b=_-m,x=Math.hypot(v,y,b),S=Math.atan2(v,b),C=Math.asin(y/x);S+=i?.yaw??0,C=Math.min(1.5,Math.max(.03,C+(i?.pitch??0)));let w=a<1?1+.95*(1-a):1;x*=Math.min(2.7,Math.max(.42,i?.zoom??1))*w,v=x*Math.cos(C)*Math.sin(S),y=x*Math.sin(C),b=x*Math.cos(C)*Math.cos(S);let T=p+v,E=h+y,D=m+b;E=Math.max(E,e(T,D)+.9,.5),n.position.set(T,E,D),n.up.set(0,1,0),n.lookAt(p,h,m),n.updateMatrixWorld()}return{state:t,tick:r,reset:n,place:i}}var He={x:.8,z:22,heading:0},Ue=.84;function We(e){let t=new Set,n={manual:!1,lever:0,last:-1,resume:-1e9,from:0,progress:0,keysAfter:1/0},r=(...e)=>e.some(e=>t.has(e));function i(){Object.assign(n,{manual:!1,lever:0,last:-1,resume:-1e9,from:0,progress:0})}function a(t,i){let a=i.state,o=t>n.keysAfter,s=o&&r(`KeyW`,`ArrowUp`),c=o&&r(`KeyS`,`ArrowDown`),l=o&&r(`KeyA`,`ArrowLeft`),u=o&&r(`KeyD`,`ArrowRight`),d=1/60;if((s||c||l||u)&&(n.manual||(n.lever=Math.max(0,a.thrust/1500)),n.manual=!0,n.last=t),n.manual){s&&(n.lever=Math.min(1,n.lever+.6*d)),c&&(n.lever=Math.max(0,n.lever-1.2*d));let r=n.lever;c&&n.lever===0&&(r=a.u>.25?-.8:0);let i=l?1:u?-1:0;return t-n.last>4.5&&(n.manual=!1,n.resume=t,n.from=n.lever,n.progress=e.nearestAll(a.x,a.z)),{throttle:r,steer:i}}let f=H(1.5,2.45,t),p=(Ue+.12*(1-H(3,5.5,t)))*f;t-n.resume<2.8&&(p=n.from+(p-n.from)*H(n.resume,n.resume+2.8,t));let m=Y(a,e,n.progress,9+.9*Math.max(0,a.u),{});return n.progress=Math.max(n.progress,m.progress),{throttle:p,steer:m.steer*H(1.6,2.4,t)}}return{state:n,held:t,control:a,reset:i}}function Ge({seed:e=6138}={}){let t=z(),n=V({seed:e,wind:[-.26,.966],slope:.107,count:26,gust:.32,shelter:{origin:[0,15],axis:[0,-1],from:-6,to:42,calm:.53}}),r=oe({seed:e}),i=ze(),a=Ve({ground:Me}),o=We(i),s=new Float32Array(1920),c=0,l=new Float64Array(12),u=new Float64Array(12),d={boat:{},rig:{}};function f(e){u.set(l);let t=a.state;l.set([e.x,e.y,e.z,e.pitch,e.heading,e.roll,e.motor,c,t.x,t.z,t.heading,t.slow])}function p(e){let t=Math.max(0,Math.min(1,e*60-h.tick)),n=e=>l[e]+(l[e]-u[e])*t,r=e=>l[e]+Math.atan2(Math.sin(l[e]-u[e]),Math.cos(l[e]-u[e]))*t,i=d.boat,a=d.rig;return i.x=n(0),i.y=n(1),i.z=n(2),i.pitch=n(3),i.heading=r(4),i.roll=n(5),i.motor=n(6),i.spin=r(7),a.x=n(8),a.z=n(9),a.heading=r(10),a.slow=r(11),d}function m(e,t,n){let r=n.state,i=Math.round(e*60)%240*8;c=(c+t*r.thrust*.05)%(2*Math.PI);let o=Math.sin(r.heading),l=Math.cos(r.heading);s[i]=e,s[i+1]=r.x,s[i+2]=r.z,s[i+3]=r.heading,s[i+4]=Math.hypot(r.u,r.v),s[i+5]=l*r.v-o*r.u,s[i+6]=-l*r.u-o*r.v,s[i+7]=r.r,a.tick(t,n),f(r)}m.reset=e=>{c=0,s.fill(-1),a.reset(e),o.reset(),f(e.state),f(e.state)};let h=se({hull:t,waves:n,wake:r,ground:Me,start:He,helm:o.control,onTick:m});function g(e,t={}){let n=Math.floor(e*60+1e-6),r=n%240*8,i=e-n/60;return e<0||Math.abs(s[r]-n/60)>.001?null:(t.x=s[r+1]+i*s[r+5],t.z=s[r+2]+i*s[r+6],t.heading=s[r+3]+i*s[r+7],t.speed=s[r+4],t)}function _(){let e=h.craft.state,t=r.measure(e.x,e.z,6);return{study:`skiff`,value:+t.behind.toFixed(4),unit:`m² foam cover left behind (> 6 m from the hull)`,cover:+t.cover.toFixed(4),aeration:+t.air.toFixed(4),peak:+t.peak.toFixed(3),particles:t.particles,speed:+Math.hypot(e.u,e.v).toFixed(3),heading:+e.heading.toFixed(4),trim:+(e.pitch*180/Math.PI).toFixed(3),roll:+(e.roll*180/Math.PI).toFixed(3),heave:+e.y.toFixed(4),thrust:+e.thrust.toFixed(1),x:+e.x.toFixed(3),z:+e.z.toFixed(3),time:h.time,manual:o.state.manual}}return{hull:t,waves:n,wake:r,route:i,rig:a,helm:o,voyage:h,pose:g,display:p,proof:_,get spin(){return c}}}var Ke=new a(.13,.239,-.96).normalize(),$={sun:Ke.toArray(),sunColour:[1,.968,.915],intensity:3.7,glow:1.36,zenith:[.105,.154,.199],horizon:[.46,.535,.578],ambient:[.23,.254,.268],foamAmbient:1.18,fog:[.35,.425,.465],density:.0047},qe={absorb:[.378,.208,.346],scatter:[.0048,.017,.011],caustics:.84,refraction:.095};function Je(){let e=new i(470,96,48),n=e.attributes.position,r=new Float32Array(n.count*3),a=[0,0,0],o=[0,0,0];for(let e=0;e<n.count;e++){let t=Math.hypot(n.getX(e),n.getY(e),n.getZ(e));a[0]=n.getX(e)/t,a[1]=n.getY(e)/t,a[2]=n.getZ(e)/t,ve(a,$,o),r.set(o,e*3)}e.setAttribute(`color`,new t(r,3));let s=new S(e,new g({vertexColors:!0,side:1,fog:!1,depthWrite:!1}));s.name=`Skiff sky`,s.renderOrder=-10,s.frustumCulled=!1;let c=new S(new x(2.6,32),new g({color:new T(26,24,21),fog:!1,depthWrite:!1}));return c.position.copy(Ke).multiplyScalar(455),c.lookAt(0,0,0),c.renderOrder=-9,s.add(c),s}async function Ye({r:t,scene:n,camera:r,params:i,seed:a,fixed:o,inputs:s,invalidate:c}){let l=Ge({seed:a});t.toneMappingExposure=.92,r.fov=43,r.updateProjectionMatrix();let{hull:u,waves:d,wake:p,rig:m,helm:h,voyage:g}=l;n.fog=new E(new T(...$.fog),$.density),n.background=new T(...$.horizon);let _=Je();n.add(_),n.add(Pe(a),Le(a),Re(a));let v=new y(new T(...$.sunColour),$.intensity);v.castShadow=!0,v.shadow.mapSize.set(2048,2048),Object.assign(v.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:260}),v.shadow.camera.updateProjectionMatrix(),v.shadow.bias=-4e-4,v.shadow.normalBias=.03,n.add(v,v.target),n.add(new f(new T(.56,.62,.67),new T(.24,.235,.22),1.05));let b=U(u);n.add(b.group);let x={};function S(e,t,n){let r=l.pose(t,x);if(!r||r.speed<3.4)return null;let i=-Math.sin(r.heading),a=-Math.cos(r.heading),o=Math.cos(r.heading),s=-Math.sin(r.heading),c=(e.x?u.half*.33:-u.half-.39)-u.centre,f=e.x*(u.breadth(c+u.centre)+.115);n.x=r.x+i*c+o*f,n.z=r.z+a*c+s*f,n.y=d.heightAt(n.x,n.z,t)+(e.x?.038:.021);let p=r.speed*(e.x?.22:-.23);return n.vx=i*p+o*f*1.45,n.vz=a*p+s*f*1.45,n}S.cacheLaunch=!0;let C=e({seed:a,budget:330,track:S,emitters:[-1,1,0].map(e=>({x:e,z:0,radius:e?.055:.115,speed:e?1.83:1.04,size:e?.0065:.008}))});n.add(C.object);let w=await we({renderer:t,waves:d,hull:u,wake:p,land:Fe(),optics:qe,sky:$,mirror:.5}),D={yaw:0,pitch:0,zoom:1};function ee(e,t,i){if((!Number.isFinite(e)||e<0)&&(e=0),h.held.clear(),!o)for(let e of s.keys)h.held.add(e);h.state.keysAfter=e<g.time-1e-9?e:g.time,g.advance(e).rewound&&C.clear();let a=g.craft.state,c=l.display(e),u=c.boat;b.group.position.set(u.x,u.y,u.z),b.group.rotation.set(u.pitch,u.heading,-u.roll,`YXZ`),b.motor.rotation.y=-u.motor,b.prop.rotation.z=u.spin,v.target.position.set(u.x,0,u.z-4),v.position.copy(v.target.position).addScaledVector(Ke,120),v.target.updateMatrixWorld(),C.update(e),Object.assign(D,{yaw:s.yaw||0,pitch:s.pitch||0,zoom:s.zoom||1}),m.place(r,i,D,r.aspect,c.rig),_.position.copy(r.position),w.boat(b.frame,Math.hypot(a.u,a.v)),w.render(n,r,e)}function O(){g.reset(),C.clear(),h.state.keysAfter=1/0}function k(){w.dispose(),C.dispose(),v.shadow.dispose(),n.traverse(e=>{if(e.isInstancedMesh&&e.dispose(),e.geometry?.dispose?.(),e.material)for(let t of[].concat(e.material))t.dispose()})}return{water:w,draw:ee,proof:()=>({...l.proof(),renderer:w.stats.renderer}),reset:O,dispose:k,hint:`W / S throttle and brake · A / D steer · Drag to look`,resize(){},sim:l}}export{Ye as build,qe as optics,$ as sky};