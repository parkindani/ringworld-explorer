const common = `
uniform sampler2D tex,relief;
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
 vec4 a=texture2D(relief,p/262144.+offC*.05);
 vec4 b=texture2D(relief,p/1048576.+offB*.1);
 c+=.045*(f-.25)+.21*(a.r-.54)+.17*(b.a-.5);
 vec3 col=mix(vec3(.024,.135,.24),vec3(.05,.43,.49),smoothstep(.345,.491,c));
 vec3 land=mix(vec3(.15,.34,.24),vec3(.54,.47,.34),smoothstep(.51,.72,c));
 land=mix(land,vec3(.85,.91,.93),smoothstep(.7,.8,c+.14*(f-.45)));
 land*=.76+.47*a.g;
 return mix(col,land,smoothstep(.48,.49,c))*(.69+.57*f);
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
 float r=length(u-(h.yzw-.5)*.47);
 float s=exp(-r*r*214.)+.087*exp(-r*r*25.);
 if(h.x>.985&&freq<100.)s+=.18*exp(-r*r*34.);
 return mix(vec3(.52,.79,1.),vec3(1.,.86,.68),h.y)*s*b*b*(1.-smoothstep(.19,.267,r));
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
 c+=stars(d,69.,.82)*2.67+stars(d,170.,.81)*1.79+stars(d,337.,.68)*(.74+g*1.52)+stars(d,496.,.73)*(.33+g*.69);
 float lane=texture2D(relief,p*.684+cloud*.072).r;
 c+=vec3(.057,.058,.069)*(n(p*590.)-.5)*g;
 c*=1.-.53*pow(g,2.)*smoothstep(.56,.86,dust+lane*.18);
 c+=g*g*vec3(.096,.071,.117)*smoothstep(.49,.82,cloud*.42+lane*.74);
 return c;
}
vec3 ring(vec3 d,float z,float r,float a,float along){
 float u=xpos+d.x*z;
 float ang=theta+along;
 vec2 uv=vec2(u/B,ang*190.);
 vec4 terrain=texture2D(relief,uv*.67);
 vec4 coast=texture2D(relief,uv*2.1+terrain.a*.015);
 vec4 basin=texture2D(relief,uv*.18);
 float patchy=fb(uv*1.8+1.)+.33*(terrain.r-.55)+.31*(coast.a-.5)+.22*(basin.a-.5);
 float w=fb(uv*6.+patchy*1.45);
 float l=day(ang);
 float scale=smoothstep(.015,.25,z);
 vec3 ocean=mix(vec3(.006,.089,.226),vec3(.05,.395,.58),smoothstep(.21,.49,patchy));
 ocean+=vec3(.04,.42,.34)*smoothstep(.438,.517,patchy);
 vec3 land=mix(vec3(.06,.273,.188),vec3(.85,.72,.46),smoothstep(.27,.63,w-.34*(terrain.a-.5)));
 land*=.68+.62*terrain.g;
 float snow=smoothstep(.63,.77,patchy*.53+terrain.r*.54+.24*(coast.a-.5));
 land=mix(land,vec3(.86,.94,1.),snow);
 vec3 c=mix(ocean,land,smoothstep(.495,.517,patchy));
 float ice=smoothstep(.73,.94,coast.a+.18*(w-.39));
 c=mix(c,vec3(.947,.976,1.),.62*ice);
 c=mix(c,vec3(.58,.87,1.),.116+.23*scale);
 float rim=smoothstep(.968,1.,abs(u)/B);
 c+=vec3(.27,.48,.51)*rim;
 float city=smoothstep(.52,.72,n(uv*28.))*smoothstep(.37,.52,patchy)*(1.-smoothstep(.51,.69,patchy));
 vec3 dark=c*vec3(.14,.25,.38)+city*vec3(1.,.64,.31)*.92;
 dark+=vec3(.05,.21,.32)*rim;
 // At grazing angles many thousands of kilometers fit in a single row.
 // Limit the contrast of surface detail beyond the resolving power of a pixel.
 float footprint=length(fwidth(uv));
 float unresolved=smoothstep(.23,1.32,footprint);
 float grazing=(1.-smoothstep(.004,.068,abs(d.y)))*(1.-smoothstep(.10,.28,z));
 vec3 avg=mix(vec3(.056,.141,.21),vec3(.429,.693,.742),l);
 c=mix(mix(dark,c,l),avg,max(.73*grazing,.72*unresolved));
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
 c+=vec3(.039,.169,.226)*glow;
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

varying vec3 pos,geomNormal;
void main(){geomNormal=normal;pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
#include <logdepthbuf_vertex>
}`;
export const landshader =
  common +
  `
varying vec3 pos,geomNormal;
uniform sampler2D shadowTex,farShade;uniform mat4 farShadowMat;
uniform mat4 shadowMat;
uniform float doShade;
float shade(vec3 p){
 if(doShade<.5)return 1.;
 vec3 v=(shadowMat*vec4(p,1.)).xyz*.5+.5;
 float edge=max(abs(v.x-.5),abs(v.y-.5));
 vec3 farUV=(farShadowMat*vec4(p,1.)).xyz*.5+.5;
 float distant=0.;
 if(edge>.30&&max(abs(farUV.x-.5),abs(farUV.y-.5))<.499){
  for(int i=0;i<2;i++)for(int j=0;j<2;j++){
   float dep=texture2D(farShade,farUV.xy+(vec2(float(i),float(j))-.5)/2048.).r;
   distant+=smoothstep(.00024,.00058,farUV.z-dep);
  }
  distant*=.176*(1.-smoothstep(.37,.49,max(abs(farUV.x-.5),abs(farUV.y-.5))));
 }
 if(edge>.49)return 1.-distant;
 float q=0.;
 for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){
  float dep=texture2D(shadowTex,v.xy+vec2(float(i),float(j))/2048.).r;
  q+=smoothstep(.00029,.00076,v.z-dep);
 }
 return 1.-mix(.074*q,distant,smoothstep(.31,.49,edge));
}
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>

 if(abs(xpos+pos.x/R)>B||pos.y<-.2)discard;
 vec3 smoothN=normalize(geomNormal);
 float dist=length(pos-eye), h=pos.y;
 vec2 p=pos.xz+base;
 vec2 st=p+vec2(.61,.83)*h;
 vec4 cliff=texture2D(relief,st/256.);
 vec4 detail=texture2D(relief,st/32.+cliff.a*.023);
 vec4 grit=texture2D(relief,st/4.);
 vec4 rockfield=texture2D(relief,(p+vec2(.47,1.41)*h)/1024.);
 float b=n(p/134.)*.55+cliff.a*.45;
 float slope=1.-smoothN.y;
 float stone=smoothstep(.08,.265,slope+.32*(b-.5)+.29*(detail.r-.52)+.12*(grit.a-.5));
 float elevation=h+146.*(rockfield.r-.5)+125.*(cliff.r-.45)+60.*(detail.a-.5);
 float snow=smoothstep(350.,457.,elevation-656.*slope-150.*(rockfield.r-.5)-96.*(cliff.a-.5));
 vec2 bump=(cliff.gb-.5)*.72+(detail.gb-.5)*.5+(grit.gb-.5)*.42;
 vec3 nrm=normalize(smoothN+vec3(bump.x,.0,bump.y)*mix(.25,1.19,stone)*(1.-.68*snow));
 vec3 grass=mix(vec3(.037,.153,.122),vec3(.77,.68,.29),smoothstep(.11,.87,b*.73+.27*detail.a));
 vec3 rock=mix(vec3(.076,.113,.153),vec3(.58,.55,.499),smoothstep(.29,.85,cliff.r*.52+detail.r*.27+rockfield.a*.21));
 float distantPines=smoothstep(565.,1120.,dist)*(1.-smoothstep(245.,355.,h))*smoothstep(2.,25.,h)*smoothstep(.34,.64,rockfield.r+.23*(detail.a-.5));
 grass=mix(grass,vec3(.051,.175,.128)*(.56+detail.g),.91*distantPines);
 vec3 col=mix(grass,rock,stone);
 col=mix(vec3(.84,.742,.58),col,smoothstep(.85,3.9,h+1.8*detail.a));
 col=mix(col,vec3(.685,.785,.857),snow);
 float bright=max(0.,dot(nrm,normalize(vec3(-.85,.75,-.41))));
 float ao=shade(pos);
 col*=vec3(.23,.37,.565)*(.71+.29*ao)+vec3(1.03,.882,.651)*bright*ao;
 float modulation=.38*cliff.r+.34*detail.r+.38*grit.a+.31*rockfield.r;
 col*=mix(.24+modulation,.52+.56*modulation,snow);
 col+=snow*.037*pow(bright,6.);
 col=mix(col,macro(pos.xz*vec2(1.,-1.)),smoothstep(60000.,400000.,dist));
 gl_FragColor=vec4(lit(col),1.);
}`;
export const seashader =
  common +
  `
varying vec3 pos;
uniform sampler2D reflectMap,bathy;uniform vec3 bathyTransform;uniform vec2 pixels;uniform float wet;
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>

 if(abs(xpos+pos.x/R)>B)discard;
 vec3 d=normalize(pos-eye);float dist=length(pos-eye);
 vec2 p=pos.xz+base;
 vec2 current=vec2(.013,.024)*time;
 vec4 a=texture2D(relief,p*vec2(.006,.013)+current*.12);
 vec4 b=texture2D(relief,p*vec2(.026,.048)-current*.38+a.gb*.005);
 vec4 ripples=texture2D(relief,p*vec2(.094,.19)+current*.82+b.gb*.003);
 vec2 slopes=((a.gb-.5)*.42+(b.gb-.5)*.74+(ripples.gb-.5)*.44);
 float fade=1.-smoothstep(75.,630.,dist);
 vec3 normal=normalize(vec3(slopes.x*.16,1.,slopes.y*.21));
 float fresnel=.095+.79*pow(1.-sat(dot(-d,normal)),5.);
 float f=texture2D(relief,p/512.).r;
 vec3 c=mix(vec3(.012,.134,.22),vec3(.004,.601,.59),sat(f*.86+.82-dist*.0048));
 c*=.94+.45*slopes.y+.18*(b.r-.5);
 vec4 swell=texture2D(relief,p/4096.+current*.012);
 vec4 shelf=texture2D(relief,p/16384.);
 vec3 deep=mix(vec3(.012,.083,.163),vec3(.025,.289,.343),smoothstep(.29,.89,.39*swell.r+.61*shelf.r));
 c=mix(c,deep,smoothstep(220.,790.,dist));
 if(bathyTransform.z>0.){
  vec2 local=(vec2(pos.x,-pos.z)+bathyTransform.xy)*bathyTransform.z;
  float coverage=1.-smoothstep(.34,.48,max(abs(local.x),abs(local.y)));
  vec2 depth=texture2D(bathy,local+.5).rg;
  float metres=max(depth.g*128.,2.*depth.r-1.);
  float shallows=coverage*exp(-metres*.065);
  vec3 lagoon=mix(vec3(.021,.615,.621),vec3(.46,.84,.734),exp(-metres*.22));
  c=mix(c,lagoon*(.74+.4*a.a+.31*slopes.y),shallows*.79);
  float breaker=smoothstep(.42,.7,b.r+.31*ripples.a+.08*sin(5.*metres-time*1.4));
  c=mix(c,vec3(.77,.92,.889),coverage*exp(-metres*.93)*(.28+.71*breaker));
 }
 if(wet>.5){
  vec2 st=gl_FragCoord.xy/pixels;
  vec2 bend=slopes*vec2(.045,.104)*(.18+.82*fade);
  vec3 ref=texture2D(reflectMap,clamp(vec2(st.x,1.-st.y)+bend,.001,.999)).rgb;
  c=mix(c,ref,fresnel*(1.-smoothstep(650.,3500.,high)));
 }
 float shine=smoothstep(.109,.32,slopes.y+.37*slopes.x);
 c+=vec3(.73,.936,1.)*(shine*shine+.1*shine)*fade;
 c+=vec3(.031,.073,.079)*pow(max(0.,-d.y),4.0)*(.54+.79*swell.a);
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
