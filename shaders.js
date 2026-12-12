const common = `
uniform sampler2D tex;
uniform float time,theta,alt,xpos,phase,high,light;
uniform vec2 base,offA,offB,offC;
uniform vec3 scales,eye;
const float R=152887680000.,B=.00524736842105,WH=.0000105263158;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float n(vec2 p){vec2 f=fract(p);return texture2D(tex,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;}
float fb(vec2 p){return n(p)*.49+n(p*2.04+7.)*.26+n(p*4.1)*.14+n(p*8.3)*.07+n(p*16.5)*.04;}
vec3 lit(vec3 c){return mix(c*vec3(.19,.3,.47)+vec3(.008,.018,.04),c,light);}
float day(float a){return smoothstep(-.23,.21,cos(20.*(a-phase)));}
vec3 macro(vec2 p){
 float c=n(offA+p/scales.x)*.6+n(offB+p/scales.y)*.275+n(offC+p/scales.z)*.125;
 float f=fb(p/17700.+base*vec2(1.,-1.)/17700.);
 c+=.045*(f-.25);
 vec3 col=mix(vec3(.024,.135,.24),vec3(.05,.43,.49),smoothstep(.345,.491,c));
 vec3 land=mix(vec3(.15,.34,.24),vec3(.54,.47,.34),smoothstep(.51,.72,c));
 land=mix(land,vec3(.85,.91,.93),smoothstep(.7,.8,c+.14*(f-.45)));
 return mix(col,land,smoothstep(.48,.49,c))*(.67+.61*f);
}
`;
export const skyshader =
  common +
  `
varying vec2 v;
uniform mat3 rot;uniform vec2 fov;
vec3 stars(vec3 d,float freq,float cutoff){
 vec3 p=d*freq; vec3 k=floor(p);vec3 u=fract(p)-.5;
 vec4 h=texture2D(tex,(k.xy+k.z*vec2(37.,115.)+.5)/256.);
 float b=sat((h.x-cutoff)/(1.-cutoff));
 float r=length(u-(h.yzw-.5)*.62);
 float s=exp(-r*r*125.)+.15*exp(-r*r*22.);
 return mix(vec3(.52,.79,1.),vec3(1.,.86,.68),h.y)*s*b*b;
}
vec3 space(vec3 d){
 vec3 a=normalize(vec3(-.41,.88,.21));
 float lat=dot(a,d);
 vec2 p=vec2(dot(d,normalize(cross(a,vec3(0.,0.,1.)))),dot(d,a))*3.+vec2(.2,4.);
 float cloud=fb(p*1.7+fb(p*4.))+ .21*fb(p*11.)+.1*n(p*114.);
 float dust=fb(p*5.+cloud*2.);
 float g=exp(-sq((lat+.18*(cloud-.5))*4.4));
 vec3 c=vec3(.012,.026,.064)+vec3(.007,.038,.056)*cloud+vec3(.034,.09,.12)*pow(1.-abs(d.y),5.);
 c+=g*mix(vec3(.12,.115,.215),vec3(.065,.225,.294),dust)*(.21+2.3*sq(sat((cloud-.39)*2.2)))*(.35+.83*smoothstep(.25,.73,dust));
 c+=vec3(.79,.54,.36)*pow(g,3.)*max(0.,cloud-.56)*.55;
 c+=stars(d,69.,.86)*1.9+stars(d,170.,.86)*1.25+stars(d,337.,.72)*(.53+g*1.6);
 c+=vec3(.055,.065,.081)*(n(p*590.)-.5)*g;
 return c;
}
vec3 ring(vec3 d,float z,float r,float a,float along){
 float u=xpos+d.x*z;
 float ang=theta+along;
 vec2 uv=vec2(u/B,ang*190.);
 float patchy=fb(uv*2.+1.);
 float w=fb(uv*7.+patchy*3.);
 float l=day(ang);
 vec3 ocean=mix(vec3(.025,.23,.46),vec3(.15,.74,.83),patchy);
 vec3 c=mix(ocean,mix(vec3(.26,.52,.35),vec3(.88,.76,.5),w),smoothstep(.46,.54,patchy+.26*(w-.5)));
 c=mix(c,vec3(.96,1.,1.),.7*smoothstep(.39,.68,w));
 c=mix(c,vec3(.64,.91,1.),.27+.25*smoothstep(.05,.42,z));
 float rim=smoothstep(.959,1.,abs(u)/B);
 c+=vec3(.23,.39,.43)*rim;
 float city=smoothstep(.55,.71,n(uv*28.))*smoothstep(.4,.54,patchy)*(1.-smoothstep(.54,.65,patchy));
 vec3 dark=c*vec3(.12,.23,.33)+city*vec3(1.,.55,.2)*.58;
 dark+=vec3(.04,.16,.27)*rim;
 c=mix(dark,c,l);
 if(z<.00014)c=mix(lit(macro(vec2(d.x,-d.z)*z*R)),c,smoothstep(.000003,.00014,z));
 if(r-d.y*z>0.&&abs(along)<.00001&&alt<0.)c=vec3(.078,.115,.16);
 return c;
}
void main(){
 vec3 d=normalize(rot*vec3(v*fov,-1.));float r=1.-alt, A=max(1.e-14,d.y*d.y+d.z*d.z);
 float co=cos(theta),si=sin(theta);
 vec3 c=space(vec3(d.x,d.y*co-d.z*si,d.z*co+d.y*si));
 vec3 sun=vec3(-xpos,r,0.);float sd=length(sun);float sa=length(normalize(sun)-d)*sd;
 c+=vec3(1.,.76,.48)*(.002/max(.000001,sa)+.4*exp(-sa*36.));
 if(sa<.00455)c=vec3(1.7,1.45,1.1);
 float det=sq(r*d.y)+A*alt*(2.-alt);
 float nearest=sa<.00455?sd:1.e8;
 if(det>=0.){
 float root=sqrt(det);
 float z=(d.y<0.&&alt>=0.)?alt*(2.-alt)/(root-r*d.y):(r*d.y+root)/A;
 float nearZ=alt<0.?(-alt*(2.-alt))/(r*d.y+root):-1.;
 if(nearZ>0.&&nearZ<nearest&&abs(xpos+d.x*nearZ)<=B&&length(vec2(xpos+d.x*nearZ,theta-.78539816-d.z*nearZ))>.00001073){
  nearest=nearZ;float f=fb(vec2((xpos+d.x*nearZ)*13000.,(theta+atan(-d.z*nearZ,r-d.y*nearZ))*9000.));
  c=vec3(.135,.21,.29)+vec3(.14,.27,.32)*f;
 }else if(z>0.&&z<nearest&&length(vec2(xpos+d.x*z,theta-.78539816-d.z*z))>.00001073){
 float dx=abs(xpos+d.x*z)-B,ed=dx/max(.00000001,z);
 float along=atan(-d.z*z,r-d.y*z);
 float aa=clamp(fwidth(ed)*.57,.00000005,.0012);
 float glow=exp(-abs(ed)*155.)*(.3+.7*day(theta+along));
 c+=vec3(.047,.198,.255)*glow;
 if(ed<aa){
  c=mix(c,ring(d,z,r,A,along),1.-smoothstep(-aa,aa,ed));nearest=z;
 }
 }}
 for(int i=0;i<2;i++){
 float k=((i==0?B:-B)-xpos)/d.x;
 if(k>0.&&k<nearest){
 float h=alt+d.y*k;float hh=(h*(2.-h)-sq(d.z*k))*.5;
 if(hh>=0.&&hh<WH){
 float f=hh/WH,xx=(theta+atan(-d.z*k,r-d.y*k))*6.e5;
 float seam=step(.95,fract(xx*3.))*.07+step(.93,fract(f*20.))*.075;
 c=mix(vec3(.095,.16,.24),vec3(.38,.51,.61),f)+n(vec2(xx,f*29.))*.08-seam;
 if(f>.991)c=vec3(.55,.97,1.);nearest=k;
 }}}
 float D=sq(r*d.y)-A*(r*r-.38*.38);
 if(D>=0.){
 for(int i=0;i<2;i++){
 float k=(r*d.y+(i==0?1.:-1.)*sqrt(D))/A;
 if(k>.0000001&&k<nearest&&abs(xpos+d.x*k)<.0057){
 float an=theta+atan(-d.z*k,r-d.y*k);
 if(cos(20.*(an-phase))<0.){float px=abs(xpos+d.x*k)/.0057;
 float angle=cos(20.*(an-phase));
 float rim=smoothstep(.981,1.,px)+1.-smoothstep(.0,.008,-angle);
 float grid=step(.93,fract(px*37.))*.017+step(.9,fract(an*609.))*.012;
 c=vec3(.022,.037,.055)+vec3(.23,.26,.32)*(grid+.22*rim);nearest=k;}
 }}}
 gl_FragColor=vec4(c,1.);
}`;
export const vert = `
#include <common>
#include <logdepthbuf_pars_vertex>

varying vec3 pos;
void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
#include <logdepthbuf_vertex>
}`;
export const landshader =
  common +
  `
varying vec3 pos;
uniform sampler2D shadowTex;
uniform mat4 shadowMat;
uniform float doShade;
float shade(vec3 p){
 if(doShade<.5)return 1.;
 vec3 v=(shadowMat*vec4(p,1.)).xyz*.5+.5;
 float edge=max(abs(v.x-.5),abs(v.y-.5));
 if(edge>.49)return 1.;
 float q=0.;
 for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){
  float dep=texture2D(shadowTex,v.xy+vec2(float(i),float(j))/2048.).r;
  q+=smoothstep(.00029,.00076,v.z-dep);
 }
 return 1.-.074*q*(1.-smoothstep(.38,.49,edge));
}
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>

 if(abs(xpos+pos.x/R)>B||pos.y<-.2)discard;
 vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
 float slope=1.-normal.y,dist=length(pos-eye);
 vec2 p=(pos.xz+base)+pos.y*vec2(.44,.67);
 float b=fb(p/128.),f=mix(fb(p/8.),.47,smoothstep(180.,1300.,dist)),g=n(p*16.),h=pos.y;
 float stone=smoothstep(.084,.26,slope+.24*(b-.5)+.2*(f-.5));
 float veins=mix(fb(p*vec2(.19,.055)+h*.28),fb(p/74.),smoothstep(90.,880.,dist));
 stone=mix(stone,sat(stone+.43*(veins-.45)),smoothstep(14.,52.,dist));
 vec3 grass=mix(vec3(.027,.136,.126),vec3(.71,.63,.21),sat(1.35*b+.48*f-.375));
 vec3 rock=mix(vec3(.105,.158,.21),vec3(.46,.473,.43),sat(.48*b+.62*f-.175));
 vec3 col=mix(grass,rock,stone);
 col=mix(vec3(.84,.727,.51),col,smoothstep(.6,4.,h+1.2*f));
 col=mix(col,vec3(.81,.89,.99),smoothstep(320.,550.,h-320.*slope+130.*b+85.*veins));
 float bright=max(0.,dot(normal,normalize(vec3(-.74,.84,-.46))));
 float ao=shade(pos);
 col*=vec3(.29,.435,.61)*(.62+.38*ao)+vec3(.82,.685,.515)*bright*ao;
 col*=.49+.39*veins+.31*f+.26*b+.16*(g-.5)*(1.-smoothstep(9.,100.,dist));
 col=mix(col,macro(pos.xz*vec2(1.,-1.)),smoothstep(60000.,400000.,dist));
 gl_FragColor=vec4(lit(col),1.);
}`;
export const seashader =
  common +
  `
varying vec3 pos;
uniform sampler2D reflectMap;uniform vec2 pixels;uniform float wet;
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>

 if(abs(xpos+pos.x/R)>B)discard;
 vec3 d=normalize(pos-eye);float dist=length(pos-eye);
 vec2 p=pos.xz+base;
 float f=fb(p/128.);
 vec2 uv=p*vec2(.48,2.);
 float a=fb(uv*.38+vec2(.16,.28)*time),b=fb(uv+vec2(-.3,.31)*time);
 vec3 c=mix(vec3(.025,.23,.35),vec3(.014,.62,.59),sat(f*1.3+.3-abs(pos.z)*.0016));
 float wave=(a*.58+b*.42-.5)*(1.-smoothstep(190.,690.,dist));
 c+=vec3(.07,.28,.31)*wave;
 c=mix(c,vec3(.018,.11,.2)+a*.055,pow(1.+d.y,4.));
 float m=abs(d.x+wave*.29);
 float width=min(.034,.00262/max(.005,-d.y));
 if(wet>.5){
 vec2 st=gl_FragCoord.xy/pixels;
 vec2 bend=vec2((a-b)*.043,wave*.145)*clamp(220./dist,.05,1.);
 vec3 ref=texture2D(reflectMap,vec2(st.x,1.-st.y)+bend).rgb;
 c=mix(c,ref,sat(.085+.82*pow(1.+d.y,7.))*(1.-smoothstep(500.,850.,high)));
}
 c+=vec3(.7,.87,.84)*smoothstep(.14,.34,wave)*(1.-smoothstep(150.,550.,dist));
 c=mix(c,macro(pos.xz*vec2(1.,-1.)),smoothstep(60000.,400000.,dist));
 gl_FragColor=vec4(lit(c),1.);
}`;
export const rockshader =
  common +
  `
varying vec3 pos;
uniform vec2 summit;
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>

 vec3 p=pos+vec3(summit.x,0.,summit.y);
 vec3 nm=normalize(cross(dFdx(pos),dFdy(pos)));
 float angle=atan(p.z,p.x),q=pos.y/1609344.;
 float ridge=fb(vec2(angle*58.,q*4.)),f=fb(vec2(angle*273.,q*15.+ridge*3.));
 float stone=fb(p.xz/26000.);
 vec3 c=mix(vec3(.043,.081,.14),vec3(.59,.62,.66),.24*stone+.32*ridge+.45*f);
 c=mix(c,vec3(.63,.4,.23),.35*smoothstep(.48,.76,stone));
 c*=.62+.48*ridge;
 c*=vec3(.31,.39,.51)+vec3(1.4,1.24,1.17)*max(0.,dot(nm,normalize(vec3(-.75,.69,.16))));
 c+=vec3(.44,.59,.64)*pow(max(dot(nm,normalize(vec3(-.75,.83,.26))),0.),21.)*f;
 c+=vec3(.09,.1,.14)*smoothstep(.94,1.,q);
 gl_FragColor=vec4(lit(c),1.);
}`;
