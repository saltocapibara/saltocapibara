/* Gráficos de Curvas do Sil: carga de recursos, materiales, vegetación, coches y posproceso.
   Todo lo que hay en a/ viene de fuentes con licencia libre; ver CREDITOS.txt */
window.GRAFICOS=(T,rend,TACTIL)=>{
const clave=(m,k)=>{m.customProgramCacheKey=()=>k;return m}; // sin esto three reutiliza el programa de otro material con parámetros distintos
const A={tex:{},json:{}},PI=Math.PI,uT={value:0};
const L3='vec3 lin(vec3 c){return pow(c,vec3(2.2));}\n';

/* ---------- carga ---------- */
const TX={asfalto:1,asfalto_n:1,hierba:1,hierba_n:1,roca:1,roca_n:1,roca2:1,grava:1,grava_n:1,hojas:1,muro:1,muro_n:1,losa:1,losa_n:1,cal:1,cal_n:1,teja:1,teja_n:1,agua_n:1,vag_cuerpo_n:1,vag_detalle:1,vag_rueda:1,vag_rueda_n:1};
const COCHE=['vagalume','raposo','xabaril','centella'],ARB=['carballo','castano','pino','eucalipto'];
function carga(aviso){let n=0,tot=0;const ld=new T.TextureLoader(),una=p=>{tot++;return p.then(v=>{n++;aviso(n/tot);return v})};
 const t=(k,u,rep,f)=>una(new Promise((ok,no)=>ld.load(u,x=>{if(rep)x.wrapS=x.wrapT=T.RepeatWrapping;if(/^vag/.test(k))x.flipY=false;x.anisotropy=TACTIL?4:8;if(f)f(x);A.tex[k]=x;ok()},0,()=>no(new Error(u)))));
 const j=(k,u)=>una(fetch(u).then(r=>{if(!r.ok)throw new Error(u);return r.json()}).then(v=>{A.json[k]=v}));
 const plano=x=>{x.generateMipmaps=false;x.minFilter=T.LinearFilter;x.wrapS=T.RepeatWrapping};
 return Promise.all([...Object.keys(TX).map(k=>t(k,'a/tex/'+k+'.jpg',1)),t('publico','a/tex/publico.webp'),t('mata','a/tex/hierba_mata.webp'),t('lejos','a/arboles/lejos.webp'),...['ash','oak','pine'].map(k=>t('hoja_'+k,'a/arboles/hoja_'+k+'.webp')),...['oak','pine','birch'].map(k=>t('corteza_'+k,'a/arboles/corteza_'+k+'.jpg',1)),
  ...['sil','lugo','costa'].map(k=>t('cielo_'+k,'a/cielo/'+k+'.jpg',0,plano)),...COCHE.map(k=>j(k,'a/coches/'+k+'.json')),...ARB.map(k=>j(k,'a/arboles/'+k+'.json'))])}
const des=(s,K)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new K(u.buffer)};

/* ---------- niebla: más suave que la lineal de three ---------- */
T.ShaderChunk.fog_fragment='#ifdef USE_FOG\nfloat fq=max(fogDepth-fogNear,0.)/fogFar;gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-fq*fq*2.6));\n#endif';

/* ---------- cielo fotográfico ---------- */
const cieloF=`uniform sampler2D ci;uniform vec3 fo;uniform float az,fz;
vec3 cielo(vec3 d){float el=degrees(asin(clamp(d.y,-1.,1.))),u=.5-(atan(d.x,d.z)-az)/6.2831853;vec3 c=pow(texture2D(ci,vec2(u,1.-(90.-max(el,-9.))/180.*1.77778)).rgb,vec3(2.2))*6.*fz;return mix(fo,c,smoothstep(-.5,7.,el));}
`;
function cielo(id,sunD,fz){const im=A.tex['cielo_'+id].image,c=document.createElement('canvas');c.width=64;c.height=8;const g=c.getContext('2d');g.drawImage(im,0,im.height*.80,im.width,im.height*.08,0,0,64,8);const p=g.getImageData(0,0,64,8).data;let r=[0,0,0];for(let i=0;i<p.length;i+=4)for(let k=0;k<3;k++)r[k]+=Math.min(1.1,Math.pow(p[i+k]/255,2.2)*6*fz)/(p.length/4);
 return{ci:{value:A.tex['cielo_'+id]},fo:{value:new T.Color(...r)},az:{value:Math.atan2(sunD.x,sunD.z)},fz:{value:fz}}}
const mCielo=(u,suelo)=>new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:Object.assign({su:{value:suelo||new T.Color(0)},en:{value:suelo?1:0}},u),vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 d;uniform vec3 su;uniform float en;'+cieloF+`void main(){vec3 r=normalize(d),c=cielo(r);
if(en>.5){float a=atan(r.x,r.z),h=.05+.035*sin(a*3.)+.03*sin(a*7.+1.)+.012*sin(a*23.);c=mix(c,su,smoothstep(h+.02,h-.02,r.y));}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`});

/* ---------- terreno: hierba, hojarasca, grava y roca según la pendiente ---------- */
function mTerreno(id){const m=new T.MeshStandardMaterial({roughness:1,metalness:0,envMapIntensity:.55}),k=A.tex,rk={sil:k.losa,lugo:k.roca,costa:k.roca2}[id];
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tH:{value:k.hierba},tHn:{value:k.hierba_n},tR:{value:k.roca},tRn:{value:k.roca_n},tR2:{value:rk},tG:{value:k.grava},tL:{value:k.hojas},gH:{value:new T.Color({sil:'#fffbd0',lugo:'#dfe8c8',costa:'#fff0b8'}[id])},gR:{value:new T.Color({sil:'#c9c2b8',lugo:'#a5a2a0',costa:'#cfc9bd'}[id]).multiplyScalar(id==='costa'?1.1:1.7)}});
  s.vertexShader='attribute vec4 mez;varying vec4 vMz;varying vec3 vP,vNw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMz=mez;vP=position;vNw=normal;');
  s.fragmentShader='varying vec4 vMz;varying vec3 vP,vNw;uniform sampler2D tH,tHn,tR,tRn,tR2,tG,tL;uniform vec3 gH,gR;vec3 nMun;\n'+L3+s.fragmentShader.replace('#include <map_fragment>',`
vec3 N0=normalize(vNw);vec2 u=vP.xz;float dC=length(vViewPosition);float mac=texture2D(tH,u*.0071).g,mac2=texture2D(tR,u*.019).r;
vec3 h1=lin(texture2D(tH,u*.31).rgb),h2=lin(texture2D(tH,u.yx*.083+.37).rgb);vec3 he=mix(h1,h2,.35+.3*smoothstep(10.,90.,dC));
he*=gH*mix(vec3(.62,.74,.42),vec3(1.05,.95,.6),clamp(vMz.x*.7+(mac-.55)*2.2,0.,1.));
vec3 ho=lin(texture2D(tL,u*.27).rgb)*.75;float kL=smoothstep(.35,.65,vMz.y+(h1.g*1.5-.35));he=mix(he,ho,kL*.85);
vec3 gr=lin(texture2D(tG,u*.36).rgb);float kG=1.-smoothstep(7.4,8.9,vMz.w+(h2.g*7.-2.));he=mix(he,gr*.95,kG);
vec3 w=pow(abs(N0),vec3(4.));w/=w.x+w.y+w.z;vec3 rA=lin(texture2D(tR,vP.zy*.12).rgb)*w.x+lin(texture2D(tR,vP.xy*.12).rgb)*w.z+lin(texture2D(tR,u*.12).rgb)*w.y;
vec3 rB=lin(texture2D(tR2,vP.zy*.33).rgb)*w.x+lin(texture2D(tR2,vP.xy*.33).rgb)*w.z+lin(texture2D(tR2,u*.2).rgb)*w.y;
vec3 ro=mix(vec3(dot(rA,vec3(.4,.4,.2))),rA,.45)*gR;ro=mix(ro,mix(vec3(dot(rB,vec3(.333))),rB,.6)*1.25,clamp(vMz.z,0.,1.));ro*=.65+.7*mac2*2.;
float sl=1.-N0.y,kR=smoothstep(.17,.34,sl+(h1.g-.2)*-.35);kR=max(kR,smoothstep(3.2,1.2,vP.y)*step(vMz.w,900.)*step(.5,vMz.z+.5)*${id==='lugo'?'0.':'1.'});
vec3 al=mix(he,ro,kR);float moj=smoothstep(1.6,.2,vP.y)*${id==='lugo'?'0.':'1.'};al*=1.-.55*moj;
vec3 tn=(texture2D(tHn,u*.31).xyz*2.-1.)*(1.-kR)*.9;vec3 rx=texture2D(tRn,vP.zy*.12).xyz*2.-1.,rz=texture2D(tRn,vP.xy*.12).xyz*2.-1.;float fn=1.-smoothstep(60.,200.,dC);
nMun=normalize(N0+fn*(vec3(tn.x,0.,tn.y)+kR*1.3*(w.x*vec3(0.,rx.y,rx.x)+w.z*vec3(rz.x,rz.y,0.)+w.y*vec3(rx.x,0.,rx.y))));
diffuseColor.rgb=al;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(1.,.35,moj);').replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(nMun,0.)).xyz);')};return clave(m,'terreno'+id)}

/* ---------- asfalto ---------- */
function mAsfalto(noche){const m=new T.MeshStandardMaterial({roughness:.9,metalness:0,envMapIntensity:noche?1:.8}),k=A.tex;
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tA:{value:k.asfalto},tAn:{value:k.asfalto_n},tG:{value:k.grava},tR:{value:k.roca},moj:{value:noche?1:0}});
  s.vertexShader='attribute vec3 via;varying vec3 vV;varying vec3 vP;varying vec3 vNw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvV=via;vP=position;vNw=normal;');
  s.fragmentShader='varying vec3 vV,vP,vNw;uniform sampler2D tA,tAn,tG,tR;uniform float moj;float char_,rug;vec3 nMun;\n'+L3+s.fragmentShader.replace('#include <map_fragment>',`
vec2 u=vP.xz;float l=vV.x,sm=vV.y;vec3 a=lin(texture2D(tA,u*.42).rgb),a2=lin(texture2D(tA,u.yx*.11+.3).rgb);float ma=texture2D(tR,u*.021).g,mb=texture2D(tR,u*.13+.4).g;
vec3 c=mix(a,a2,.4)*(.72+.75*ma);
float go=exp(-pow((l-vV.z)/1.9,2.));c*=1.-.33*go*(.7+.6*mb);
float parche=smoothstep(.0,.06,sin(sm*.071+1.)*sin(sm*.0231)-.55)*smoothstep(.1,.0,abs(l-2.9)-2.6);c*=1.-.28*parche;
float g=a.g*2.6+mb*1.4;float des=smoothstep(.42,.75,g);
float bo=smoothstep(.10,.075,abs(abs(l)-5.72)),ce=smoothstep(.075,.055,abs(l))*step(fract(sm/9.),.42);float pi=max(bo,ce)*mix(.55,.96,des);
c=mix(c,vec3(.72,.71,.67),pi);
float ori=smoothstep(6.05,6.6,abs(l)+mb*.9-.25);c=mix(c,lin(texture2D(tG,u*.36).rgb)*.85,ori*.8);
float ch=moj*smoothstep(.30,.52,texture2D(tR,u*.031+.17).g+.25*(mb-.3));char_=ch;
vec3 t=texture2D(tAn,u*.42).xyz*2.-1.;nMun=normalize(normalize(vNw)+vec3(t.x,0.,t.y)*.9*(1.-ch*.96)*(1.-smoothstep(25.,90.,length(vViewPosition))));
rug=mix(.93-.16*go,.6,pi*.5);rug=mix(rug,.42,moj*.8);rug=mix(rug,.05,ch);c*=1.-moj*.38-ch*.25;
diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=rug;').replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(nMun,0.)).xyz);')};return m}

/* ---------- obra: piedra, losa, cal, teja, roca, metal y madera en un solo material ---------- */
const obra0=()=>{const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,envMapIntensity:.7}),k=A.tex;
 m.onBeforeCompile=s=>{const P=['muro','losa','cal','teja','roca'];P.forEach((n,i)=>{s.uniforms['d'+i]={value:k[n]};s.uniforms['n'+i]={value:k[n+'_n']}});
  s.vertexShader='attribute vec3 tan;attribute float tp;varying vec2 vU;varying float vTp;varying vec3 vTa,vNa;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvU=uv;vTp=tp;mat3 mI=mat3(1.);\n#ifdef USE_INSTANCING\nmI=mat3(instanceMatrix);\n#endif\nvTa=normalMatrix*(mI*tan);vNa=normalMatrix*(mI*normal);').replace('#include <common>','#include <common>\n#ifndef USE_UV\n#endif');
  const e=[[.42,4.3,.95],[.4,5.2,.95],[.3,2.6,.92],[.34,6.2,.72],[.25,6.4,.95]]; // [repeticiones por metro, ganancia, rugosidad]
  s.fragmentShader='varying vec2 vU;varying float vTp;varying vec3 vTa,vNa;'+P.map((_,i)=>`uniform sampler2D d${i},n${i};`).join('')+'float rug,met;vec3 nO;\n'+L3+s.fragmentShader.replace('#include <map_fragment>',`
vec2 dx=dFdx(vU),dy=dFdy(vU);int q=int(vTp+.5);vec3 t=vec3(1.),n=vec3(0.,0.,1.);rug=.8;met=0.;
`+e.map(([f,g,r],i)=>`${i?'else ':''}if(q==${i+1}){t=lin(textureGrad(d${i},vU*${f},dx*${f},dy*${f}).rgb)*${g.toFixed(2)};n=textureGrad(n${i},vU*${f},dx*${f},dy*${f}).xyz*2.-1.;rug=${r};}`).join('\n')+`
else if(q==6){rug=.38;met=.85;}else if(q==7){t=vec3(.75+.5*fract(sin(floor(vU.x*5.)*91.7)*437.5));rug=.8;}
float suc=q==6||q==0?0.:.28*textureGrad(d4,vU*.07,dx*.07,dy*.07).r;diffuseColor.rgb*=t*(1.1-suc);
nO=normalize(vNa);vec3 ta=normalize(vTa-nO*dot(vTa,nO)),bi=cross(nO,ta);nO=normalize(nO+(ta*n.x+bi*n.y)*(q==4?1.2:.95));
`).replace('#include <roughnessmap_fragment>','float roughnessFactor=rug;').replace('#include <metalnessmap_fragment>','float metalnessFactor=met;').replace('#include <normal_fragment_maps>','normal=nO;')};
 m.extensions={derivatives:true};return m};
let mO=null;const mObra=()=>mO=mO||obra0();
// une piezas [geometría, color, [x,y,z], [rx,ry,rz], [sx,sy,sz], tipo] con uv en metros y tangente por cara
const TIPO={liso:0,muro:1,losa:2,cal:3,teja:4,roca:5,metal:6,madera:7};
function une(parts){const P=[],N=[],K=[],U=[],TA=[],TP=[],m=new T.Matrix4(),n3=new T.Matrix3(),v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler();
 for(const[g0,col,p=[0,0,0],r=[0,0,0],s=[1,1,1],tp=0,hast]of parts){const g=g0.index?g0.toNonIndexed():g0,a=g.attributes.position.array,b=g.attributes.normal.array,cil=/Cylinder|Cone/.test(g0.type),R=cil?(g0.parameters.radiusBottom||g0.parameters.radius||1)*s[0]:0;m.compose(new T.Vector3(...p),q.setFromEuler(e.set(...r)),new T.Vector3(...s));n3.getNormalMatrix(m);const c=new T.Color(col).convertSRGBToLinear(),ch=hast&&new T.Color(hast[1]).convertSRGBToLinear();
  for(let i=0;i<a.length;i+=9){const nx=(b[i]+b[i+3]+b[i+6])/s[0],ny=(b[i+1]+b[i+4]+b[i+7])/s[1],nz=(b[i+2]+b[i+5]+b[i+8])/s[2],ax=Math.abs(nx),ay=Math.abs(ny),az=Math.abs(nz);let t,f,a0=0;
   if(cil&&ay<Math.max(ax,az)){a0=Math.atan2(nx,nz);t=[Math.cos(a0),0,-Math.sin(a0)];f=(x,y,z)=>{let d=Math.atan2(x,z)-a0;d=Math.atan2(Math.sin(d),Math.cos(d));return[(a0+d)*R,y]}}
   else if(tp===4&&ay>.2){const w=ax>az;t=w?[0,0,1]:[1,0,0];f=w?(x,y,z)=>[z,-Math.abs(x)*1.25]:(x,y,z)=>[x,-Math.abs(z)*1.25]}
   else if(ay>=ax&&ay>=az){t=[1,0,0];f=(x,y,z)=>[x,-z]}else if(ax>az){const w=Math.sign(nx);t=[0,0,-w];f=(x,y,z)=>[-w*z,y]}else{const w=Math.sign(nz);t=[w,0,0];f=(x,y,z)=>[w*x,y]}
   v.set(...t).transformDirection(m);const tx=v.x,ty=v.y,tz=v.z;
   for(let k=0;k<9;k+=3){const x=a[i+k],y=a[i+k+1],z=a[i+k+2];U.push(...f(x*s[0],y*s[1],z*s[2]));v.set(x,y,z).applyMatrix4(m);P.push(v.x,v.y,v.z);v.set(b[i+k],b[i+k+1],b[i+k+2]).applyMatrix3(n3).normalize();N.push(v.x,v.y,v.z);const w=ch&&ay<=.2?ch:c;K.push(w.r,w.g,w.b);TA.push(tx,ty,tz);TP.push(w===c?tp:hast[0])}}}
 const g=new T.BufferGeometry(),at=(k,a,n)=>g.setAttribute(k,new T.Float32BufferAttribute(a,n));at('position',P,3);at('normal',N,3);at('color',K,3);at('uv',U,2);at('tan',TA,3);at('tp',TP,1);return g}

/* ---------- ventanas ---------- */
const lienzo=(w,h,f,lineal)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.anisotropy=4;if(!lineal)t.encoding=T.sRGBEncoding;return t};
function mVentana(noche){const vid=(g,a,b)=>{for(let y=0;y<3;y++)for(let x=0;x<2;x++){const X=26+x*92,Y=26+y*90;const q=g.createLinearGradient(X,Y,X+60,Y+80);q.addColorStop(0,a);q.addColorStop(1,b);g.fillStyle=q;g.fillRect(X,Y,84,82)}};
 const map=lienzo(220,320,(g,w,h)=>{g.fillStyle='#e4e0d6';g.fillRect(0,0,w,h);g.strokeStyle='#0004';g.lineWidth=5;g.strokeRect(4,4,w-8,h-8);vid(g,'#2b3238','#12161a');g.fillStyle='#d9d4c81c';g.fillRect(26,26,50,262);g.fillRect(146,26,48,262);g.strokeStyle='#0005';g.lineWidth=3;for(let y=0;y<3;y++)for(let x=0;x<2;x++)g.strokeRect(26+x*92,26+y*90,84,82)});
 const mr=lienzo(220,320,(g,w,h)=>{g.fillStyle='#00b000';g.fillRect(0,0,w,h);vid(g,'#001200','#001800')},1);
 const em=lienzo(220,320,(g,w,h)=>{g.fillStyle='#000';g.fillRect(0,0,w,h);vid(g,'#ffc777','#c9732c');g.fillStyle='#0006';g.fillRect(40,190,40,100);g.fillRect(140,210,46,80);g.fillStyle='#ffe2b055';g.fillRect(26,26,40,262)});
 const m=new T.MeshStandardMaterial({map,roughnessMap:mr,roughness:1,metalness:0,envMapIntensity:noche?.8:1.2,emissive:noche?0xffffff:0,emissiveMap:noche?em:null,emissiveIntensity:1.5,vertexColors:true});
 m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor;')};return m}

/* ---------- carteles que miran a la cámara: árboles lejanos y público ---------- */
const uR={value:60};
function mCartel(tex,nu,nv,arbol,env){const m=new T.MeshStandardMaterial({map:tex,alphaTest:arbol?.3:.5,alphaToCoverage:!!arbol,roughness:1,envMapIntensity:env,side:T.FrontSide});tex.encoding=T.sRGBEncoding;
 m.onBeforeCompile=s=>{s.uniforms.uR=uR;s.vertexShader='attribute vec3 cel;varying vec3 vTi;uniform float uR;\n'+s.vertexShader.replace('#include <uv_vertex>',`vUv=(uv+cel.xy)/vec2(${nu}.,${nv}.);`).replace('#include <beginnormal_vertex>','vec3 iP=vec3(instanceMatrix[3]);vec2 dd=normalize(cameraPosition.xz-iP.xz+1e-4);vec3 der=vec3(dd.y,0.,-dd.x);vec3 objectNormal=normalize(vec3(dd.x,.55,dd.y)+der*position.x*'+(arbol?'1.7':'.8')+');')
  .replace('#include <begin_vertex>',`vec3 transformed=der*position.x+vec3(0.,position.y,0.);${arbol?'if(distance(cameraPosition.xz,iP.xz)<uR)transformed=vec3(0.);':''}`);
  s.vertexShader=s.vertexShader.replace('#include <defaultnormal_vertex>','vec3 transformedNormal=normalMatrix*objectNormal;');
  if(arbol)s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','vec4 texelColor=mapTexelToLinear(texture2D(map,vUv,-1.));diffuseColor*=texelColor;\nvec2 tl=vUv*vec2(textureSize(map,0));float mp=max(0.,.5*log2(max(dot(dFdx(tl),dFdx(tl)),dot(dFdy(tl),dFdy(tl)))));diffuseColor.a*=1.+mp*.12;float fa=max(fwidth(diffuseColor.a),1e-4);diffuseColor.a=clamp((diffuseColor.a-.5)/fa+.5,0.,1.);diffuseColor.rgb*=1.9;')};return clave(m,'cartel'+nu+arbol)}
function carteles(sc,list,m,celda,w,h){const z={},pl=new T.PlaneBufferGeometry(w,h);pl.translate(0,h/2,0);for(const e of list){const k=Math.floor(e.x/130)+','+Math.floor(e.z/130);(z[k]=z[k]||[]).push(e)}
 const M=new T.Matrix4(),v=new T.Vector3();for(const l of Object.values(z)){const g=new T.BufferGeometry();g.setIndex(pl.index);Object.assign(g.attributes,pl.attributes);const c=new Float32Array(l.length*3),o=new T.InstancedMesh(g,m,l.length),b=new T.Box3();l.forEach((e,i)=>{const s=e.s||1;M.makeScale(s,s,s).setPosition(e.x,e.y,e.z);o.setMatrixAt(i,M);o.setColorAt(i,e.t||BL);const q=celda(e);c[i*3]=q[0];c[i*3+1]=q[1];b.expandByPoint(v.set(e.x,e.y,e.z))});g.setAttribute('cel',new T.InstancedBufferAttribute(c,3));g.boundingSphere=b.getBoundingSphere(new T.Sphere());g.boundingSphere.radius+=h*1.6;o.userData.mio=1;o.receiveShadow=false;sc.add(o)}}
const BL=new T.Color(1,1,1);

/* ---------- vegetación cercana ---------- */
const viento=(s,amp)=>{s.uniforms.uT=uT;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nvec3 ip=vec3(instanceMatrix[3]);float vi=sin(uT*1.7+ip.x*.13+ip.z*.17)+.5*sin(uT*3.9+position.y*1.3+ip.x);transformed.x+=vi*${amp};transformed.z+=vi*${amp}*.6;`)};
const uSol={d:{value:new T.Vector3()},c:{value:new T.Color()}};
const hojaF=s=>{s.uniforms.sD=uSol.d;s.uniforms.sC=uSol.c;s.fragmentShader='uniform vec3 sD,sC;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);{vec3 vv=normalize(vViewPosition);float nv=dot(normal,vv);normal=normalize(normal+vv*max(0.,.25-nv));}vec3 geometryNormal=normal;')
 .replace('#include <map_fragment>','#include <map_fragment>\nvec2 tl=vUv*vec2(textureSize(map,0));float mp=max(0.,.5*log2(max(dot(dFdx(tl),dFdx(tl)),dot(dFdy(tl),dFdy(tl)))));diffuseColor.a*=1.+mp*.25;float fa=max(fwidth(diffuseColor.a),1e-4);diffuseColor.a=clamp((diffuseColor.a-.5)/fa+.5,0.,1.);')
 .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse+=diffuseColor.rgb*sC*pow(max(dot(normalize(-vViewPosition),(viewMatrix*vec4(sD,0.)).xyz),0.),4.)*.16;')};
const ESP={carballo:['oak','oak','#ffffff',9.5],castano:['oak','ash','#f6ffcf',10.5],pino:['pine','pine','#ffffff',14],eucalipto:['birch','ash','#dfeef0',17]};
const geoArbol={};
function gArbol(id){if(geoArbol[id])return geoArbol[id];const j=A.json[id],f=(q,hoja)=>{const p=des(q.p,Int16Array),n=des(q.N,Int8Array),u=des(q.u,Float32Array),m=p.length/4,P=new Float32Array(m*3),N=new Float32Array(m*3),K=new Float32Array(m*3);for(let i=0;i<m;i++){for(let k=0;k<3;k++){P[i*3+k]=p[i*4+k]/1000;N[i*3+k]=n[i*4+k]/127}const a=hoja?n[i*4+3]/127:.85;K[i*3]=K[i*3+1]=K[i*3+2]=a}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('color',new T.BufferAttribute(K,3));g.setAttribute('uv',new T.BufferAttribute(u,2));g.setIndex(new T.BufferAttribute(des(q.i,Uint16Array),1));return g};return geoArbol[id]={t:f(j.t),h:f(j.h,1)}}
function bosque(sc,ids,list,cal){// list: {x,y,z,r,s,e(especie),t(tinte)}
 const MAX=cal?46:18,lotes=ids.map(id=>{const E=ESP[id],g=gArbol(id),mt=new T.MeshStandardMaterial({map:A.tex['corteza_'+E[0]],roughness:1,vertexColors:true,envMapIntensity:.5});mt.map.encoding=T.sRGBEncoding;const tx=A.tex['hoja_'+E[1]];tx.encoding=T.sRGBEncoding;
  const mh=new T.MeshStandardMaterial({map:tx,color:new T.Color(E[2]).convertSRGBToLinear(),alphaTest:.3,side:T.DoubleSide,roughness:.75,vertexColors:true,envMapIntensity:.55});mh.onBeforeCompile=s=>{viento(s,'.02*max(position.y-1.,0.)*.35');hojaF(s)};mh.alphaToCoverage=!!cal;clave(mh,'hoja');
  const a=new T.InstancedMesh(g.t,mt,MAX),b=new T.InstancedMesh(g.h,mh,MAX);b.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:tx,alphaTest:.42});for(const o of[a,b]){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;sc.add(o)}
  for(let i=0;i<MAX;i++)b.setColorAt(i,BL);a.count=b.count=0;return{id,a,b,l:list.filter(e=>e.e===id)}});
 const col={carballo:0,castano:1,pino:2,eucalipto:3},h={carballo:9.5,castano:10.5,pino:14,eucalipto:17};
 const ml=mCartel(A.tex.lejos,4,2,1,.5);for(const id of ids)carteles(sc,list.filter(e=>e.e===id),ml,e=>[col[id],e.r>3.1?1:0],h[id],h[id]);
 const M=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),v=new T.Vector3(),s=new T.Vector3();let px=1e9,pz=1e9;
 return c=>{if((c.x-px)**2+(c.z-pz)**2<9)return;px=c.x;pz=c.z;const D=cal?62:34;const all=[];lotes.forEach((o,k)=>{for(const e of o.l){const d=(e.x-c.x)**2+(e.z-c.z)**2;if(d<(D+6)**2)all.push([d,e,k])}});all.sort((a,b)=>a[0]-b[0]);const n=Math.min(all.length,MAX);uR.value=all.length>n?Math.sqrt(all[n][0])-3.2:D;
  const w=lotes.map(()=>0);for(let i=0;i<n;i++){const[,e,k]=all[i],o=lotes[k],z=e.s||1;M.compose(v.set(e.x,e.y,e.z),q.setFromAxisAngle(up,e.r),s.set(z,z,z));o.a.setMatrixAt(w[k],M);o.b.setMatrixAt(w[k],M);o.b.setColorAt(w[k]++,e.t||BL)}
  lotes.forEach((o,k)=>{o.a.count=o.b.count=w[k];o.a.visible=o.b.visible=w[k]>0;o.a.instanceMatrix.needsUpdate=o.b.instanceMatrix.needsUpdate=true;o.b.instanceColor.needsUpdate=true})}}
// tarjetas cruzadas con textura: hierba, arbustos y viñas. q: [x,y,z,ancho,alto,giro,inclinación,u0,u1,color]
function tarjetas(L){const P=[],N=[],U=[],K=[],I=[],v=new T.Vector3(),e=new T.Euler();for(const[x,y,z,w,h,ry,rx,u0=0,u1=1,c='#ffffff']of L){const b=P.length/3,k=new T.Color(c).convertSRGBToLinear();e.set(rx,ry,0,'YXZ');for(const[a,d]of[[-.5,0],[.5,0],[.5,1],[-.5,1]]){v.set(a*w,d*h,0).applyEuler(e);P.push(x+v.x,y+v.y,z+v.z);const n=new T.Vector3(x+v.x*.6,Math.max(.6,(y+v.y)*.9),z+v.z*.6).normalize();N.push(n.x,n.y,n.z);U.push(a<0?u0:u1,d);const o=.5+.5*Math.min(1,(y+v.y)*1.1);K.push(k.r*o,k.g*o,k.b*o)}I.push(b,b+1,b+2,b,b+2,b+3)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.setIndex(I);return g}
const gHierba=()=>tarjetas([[0,-.05,0,1.5,.62,0,0,0,.5],[0,-.05,0,1.4,.55,2.1,.1,.5,1],[0,-.05,0,1.3,.58,1.05,-.1,.5,0]]);
const esfera=(n,r,sz,ye,col,sd=1)=>{const L=[];for(let i=0;i<n;i++){const y=1-(i+.5)/n*1.15,q=Math.sqrt(Math.max(0,1-y*y)),a=i*2.4+sd;L.push([Math.cos(a)*q*r*.55,ye+y*r*.45,Math.sin(a)*q*r*.55,sz,sz*1.15,a+1.57+Math.sin(i*7)*.6,.75-y*.7,0,1,typeof col==='function'?col(i):col])}return L};
const gToxo=()=>tarjetas(esfera(20,1.25,1.0,.35,i=>i%3===1?'#ffd21a':'#b9c27a'));
const gArbusto=()=>tarjetas(esfera(14,1.3,1.05,.4,i=>['#ffffff','#e4eec0','#cfe0a0'][i%3],3));
const gVina=()=>{const L=[];for(let i=0;i<13;i++){const x=(i/12-.5)*2.3;L.push([x,.72+.18*Math.sin(i*5.1),.16*Math.sin(i*3.3),.72,.8,i*1.9,.25*Math.sin(i*2.7),0,1,['#ffffff','#f2ffb8','#ffe9a0'][i%3]])}return tarjetas(L)};
function mTarjeta(tx,amp,color,at=.4){tx.encoding=T.sRGBEncoding;const m=new T.MeshStandardMaterial({map:tx,alphaTest:at,side:T.DoubleSide,roughness:.85,vertexColors:true,envMapIntensity:.55,color:color||0xffffff,alphaToCoverage:true});m.onBeforeCompile=s=>{viento(s,amp);hojaF(s)};clave(m,'tarjeta'+amp);m.userData.sombra=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:tx,alphaTest:at});return m}

/* ---------- agua ---------- */
const mAgua=(u,o)=>new T.ShaderMaterial({uniforms:Object.assign({tn:{value:A.tex.agua_n},t:uT},u,o),vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
 fragmentShader:'varying vec3 w;uniform sampler2D tn,hd;uniform vec3 a,b,sd,sc;uniform vec4 re;uniform float t,fn,ff,ol;'+cieloF+`
void main(){vec2 p=w.xz;float D=length(cameraPosition-w);vec3 n=texture2D(tn,p*.021+vec2(t*.008,t*.005)).xyz+texture2D(tn,p.yx*.053+vec2(-t*.011,t*.013)).xyz+texture2D(tn,p*.17+vec2(t*.03,-t*.021)).xyz*.6-vec3(1.3);
vec3 N=normalize(vec3(n.x*ol,1.3+D*.004,n.y*ol)),V=normalize(cameraPosition-w);
vec2 h=(p-re.xy)/re.zw;float pr=8.;if(all(greaterThan(h,vec2(0.)))&&all(lessThan(h,vec2(1.))))pr=8.-texture2D(hd,h).r*10.;
float f=.02+.98*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 k=mix(b,a,smoothstep(0.,4.5,pr));k=mix(k,cielo(R),f*.92);
k+=sc*pow(max(dot(N,normalize(V+sd)),0.),520.)*14.;
float on=sin(pr*3.4-t*1.1+n.x*2.6)*.5+.5,es=smoothstep(1.5,.0,pr)*smoothstep(.35,.8,on*.7+n.y*.8+.25)+smoothstep(.35,.0,pr);k=mix(k,vec3(.82,.85,.86)*min(1.,length(sc)*.5+.3),clamp(es,0.,1.)*.85);
float q=max(D-fn,0.)/ff;k=mix(k,fo,1.-exp(-q*q*2.6));gl_FragColor=vec4(k,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`});

/* ---------- coches ---------- */
const tDor={};function dorsal(n){return tDor[n]=tDor[n]||lienzo(256,256,g=>{g.fillStyle='#fff';g.beginPath();g.arc(128,128,122,0,7);g.fill();g.fillStyle='#111';g.font='800 176px "Saira Condensed","Arial Narrow",sans-serif';g.textAlign='center';g.fillText(n,128,190)},1)}
const tSom=lienzo(128,128,g=>{const d=g.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const a=Math.max(0,Math.abs(x-63.5)/63.5-.45)/.55,b=Math.max(0,Math.abs(y-63.5)/63.5-.62)/.38,r=Math.min(1,Math.hypot(a,b));d.data[(y*128+x)*4+3]=255*Math.pow(1-r,1.7)}g.putImageData(d,0,0)});
const mSom=new T.MeshBasicMaterial({map:tSom,color:0,transparent:true,opacity:.72,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
function mCoche(tx,o){const k=A.tex,m=new T.MeshPhysicalMaterial({roughness:.5,metalness:0,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:o.env});
 const map={detalle:k.vag_detalle,rueda:k.vag_rueda}[tx],nm={cuerpo:k.vag_cuerpo_n,rueda:k.vag_rueda_n}[tx];if(nm){m.normalMap=nm;m.normalScale=new T.Vector2(tx==='cuerpo'?.06:.8,tx==='cuerpo'?.06:.8)}
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{pin:o.pin,luz:o.luz,fre:o.fre,num:{value:o.num},mp:{value:map||null},dz:{value:o.dz}});
  s.vertexShader='attribute vec4 col,mat;varying vec4 vC,vMt;varying vec3 vL,vNl;'+(tx?'varying vec2 vUq;':'')+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvC=col;vMt=mat;vL=position;vNl=normal;'+(tx?'vUq=uv;':''));
  s.fragmentShader='varying vec4 vC,vMt;varying vec3 vL,vNl;uniform vec3 pin,luz,fre,dz;uniform sampler2D num;'+(tx?'varying vec2 vUq;uniform sampler2D mp;':'')+'float esP;\n'+L3+s.fragmentShader.replace('#include <map_fragment>',`
float ti=floor(vMt.z*3.+.5);esP=ti==1.?1.:0.;vec3 b=vC.rgb*vC.rgb;${map?'b=lin(texture2D(mp,vUq).rgb);':''}
if(esP>.5){b=pin;if(abs(vNl.x)>.62){vec2 q=vec2((vL.z-dz.x)*sign(vL.x)*-1.,vL.y-dz.y)/dz.z+.5;if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){vec4 n=texture2D(num,q);b=mix(b,n.rgb*.8,n.a);}}}
float bar=smoothstep(.62,.2,vL.y)*${o.rueda?'0.':'1.'};b=mix(b,vec3(.16,.13,.09),bar*.22*(ti<2.?1.:0.));diffuseColor.rgb=b;`)
  .replace('#include <roughnessmap_fragment>',`float roughnessFactor=${tx==='detalle'?'.5':tx==='rueda'?'mix(.85,.3,smoothstep(.15,.4,b.g))':'(esP>.5?.32:vMt.x)'}+bar*.25;`).replace('#include <metalnessmap_fragment>',`float metalnessFactor=esP>.5?.38:${tx==='rueda'?'smoothstep(.15,.4,b.g)*.9':'vMt.y'};`)
  .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=ti==2.?luz:ti==3.?fre:vec3(0.);${tx==='detalle'?'if(vL.z<-1.6&&b.r>.12&&b.r>b.g*2.5)totalEmissiveRadiance+=fre;':''}`)
  .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=esP;')
  .replace('#include <aomap_fragment>','float oc=vC.a;reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=mix(oc,1.,.25)*smoothstep(.05,.5,oc);reflectedLight.directDiffuse*=mix(1.,oc,.35);')};
 return clave(m,'coche'+tx+o.rueda)}
const gCo={};
function gCoche(id){if(gCo[id])return gCo[id];const j=A.json[id],f=q=>{const p=des(q.p,Int16Array),n=des(q.N,Int8Array),m=p.length/4,P=new Float32Array(m*3),N=new Float32Array(m*3);for(let i=0;i<m;i++)for(let k=0;k<3;k++){P[i*3+k]=p[i*4+k]/10000;N[i*3+k]=n[i*4+k]/127}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('col',new T.BufferAttribute(des(q.c,Uint8Array),4,true));g.setAttribute('mat',new T.BufferAttribute(des(q.m,Uint8Array),4,true));if(q.u){const u=des(q.u,Float32Array);g.setAttribute('uv',new T.BufferAttribute(u,2))}g.setIndex(new T.BufferAttribute(des(q.i,Uint16Array),1));return{g,tex:q.tex||''}};
 return gCo[id]={r:j.r,min:j.min,max:j.max,lod:j.lod.map(l=>({b:l.b.map(f),w:l.w.map(f)}))}}
const DZ={vagalume:[-.05,.68,.62],raposo:[-.1,.55,.56],xabaril:[-.1,.98,.6],centella:[-.95,.62,.52]};
function coche(k,color,num,noche){const id=COCHE[k],G=gCoche(id),g=new T.Group(),b=new T.Group(),cap=[],mate={};
 const o={pin:{value:new T.Color(color).convertSRGBToLinear()},luz:{value:new T.Color(1,1,1).multiplyScalar(noche?5:.6)},fre:{value:new T.Color(.25,.01,.01)},num:dorsal(num),dz:new T.Vector3(...DZ[id]),env:noche?1.6:1.5};
 const M=(t,r)=>mate[t+r]=mate[t+r]||mCoche(t,Object.assign({rueda:r},o));
 const R4=[[1,0],[-1,0],[1,1],[-1,1]].map(([s,e])=>{const p=new T.Group(),q=G.r[e];p.position.set(q[0]*s,q[1],q[2]);p.add(new T.Group());g.add(p);return p});
 G.lod.forEach((l,i)=>{const c=[];for(const e of l.b){const m=new T.Mesh(e.g,M(e.tex,0));m.castShadow=true;m.receiveShadow=true;b.add(m);c.push(m)}R4.forEach((p,w)=>{for(const e of l.w){const m=new T.Mesh(e.g,M(e.tex,1)),h=new T.Group();if(w&1)h.rotation.y=PI;h.add(m);m.castShadow=!i;p.children[0].add(h);c.push(m)}});cap.push(c);c.forEach(m=>m.visible=!i)});
 g.add(b);const so=new T.Mesh(new T.PlaneBufferGeometry((G.max[0]-G.min[0])*1.22,(G.max[2]-G.min[2])*1.16),mSom);so.rotation.x=-PI/2;so.position.set(0,.035,(G.max[2]+G.min[2])/2);so.renderOrder=1;g.add(so);
 let ac=0;return{g,b,R4,G,o,so,lod:i=>{if(i===ac)return;ac=i;cap.forEach((c,j)=>c.forEach(m=>m.visible=j===i))},frena:v=>o.fre.value.setRGB(...(v?[7,.25,.12]:noche?[1.3,.03,.02]:[.25,.01,.01]))}}

/* ---------- posproceso: resplandor, desenfoque radial, tono y viñeta ---------- */
const POST={on:false,v:{value:0}};
{const gl=rend.getContext(),w2=rend.capabilities.isWebGL2;let R=null,B=null,qs,qc,mq={},W=0,H=0;const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),es=new T.Scene(),q=new T.Mesh(new T.PlaneBufferGeometry(2,2));q.frustumCulled=false;es.add(q);
 const V='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',S=(f,un)=>new T.ShaderMaterial({vertexShader:V,fragmentShader:'varying vec2 u;uniform sampler2D a;uniform vec2 px;'+f,uniforms:Object.assign({a:{value:null},px:{value:new T.Vector2()}},un),depthTest:false,depthWrite:false});
 mq.cl=S('void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)*2.-1.);vec3 k=min(texture2D(a,u+o*px).rgb,vec3(12.));c+=k*smoothstep(.9,2.2,max(k.r,max(k.g,k.b)));}gl_FragColor=vec4(c*.25,1.);}');
 mq.bl=S('uniform vec2 d;void main(){vec3 c=texture2D(a,u).rgb*.227;for(int i=1;i<4;i++){float f=float(i),w=i==1?.316*.62:i==2?.07*1.6:.07;vec2 o=d*px*(f*1.75);c+=(texture2D(a,u+o).rgb+texture2D(a,u-o).rgb)*w;}gl_FragColor=vec4(c,1.);}',{d:{value:new T.Vector2()}});
 mq.fi=S(`uniform sampler2D b1,b2;uniform float ex,ve,t;uniform vec3 to;
vec3 aces(vec3 c){c*=ex/.6;c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
void main(){vec2 d=u-vec2(.5,.52);float r=dot(d,d);vec3 c;if(ve>.02){c=vec3(0.);float k=ve*.075*smoothstep(.03,.35,r);for(int i=0;i<8;i++)c+=texture2D(a,u-d*k*(float(i)+fract(sin(dot(u,vec2(12.9,78.2)))*43758.5))*.6).rgb;c/=8.;}else c=texture2D(a,u).rgb;
c+=(texture2D(b1,u).rgb*.55+texture2D(b2,u).rgb*.45)*.38;c*=to;c*=1.-.62*smoothstep(.12,.75,r);c=aces(c);
float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.09);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031)),vec3(1./2.4))-.055,step(vec3(.0031308),c));
c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;gl_FragColor=vec4(c,1.);}`,{b1:{value:null},b2:{value:null},ex:{value:1},ve:POST.v,t:uT,to:{value:new T.Color(1,1,1)}});
 const pasa=(m,dst)=>{q.material=m;rend.setRenderTarget(dst);rend.render(es,cam)};
 POST.disp=w2&&(rend.extensions.get('EXT_color_buffer_float')||rend.extensions.get('EXT_color_buffer_half_float'));POST.tono=mq.fi.uniforms.to.value;
 POST.libera=()=>{if(R){R.dispose();B.forEach(b=>b.dispose());R=null}};
 const crea=()=>{POST.libera();const s=rend.getDrawingBufferSize(new T.Vector2());W=s.x;H=s.y;const o={type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,stencilBuffer:false};R=new T.WebGLMultisampleRenderTarget(W,H,o);R.samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES)||0);B=[4,4,10,10].map(k=>new T.WebGLRenderTarget(Math.max(2,W/k|0),Math.max(2,H/k|0),Object.assign({depthBuffer:false},o)))};
 POST.pinta=(sc,c,ex)=>{if(!POST.on||!POST.disp){rend.toneMappingExposure=ex;rend.render(sc,c);return}
  const s=rend.getDrawingBufferSize(new T.Vector2());if(!R||s.x!==W||s.y!==H){crea();rend.setRenderTarget(R);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){rend.setRenderTarget(null);POST.disp=false;POST.activa(false);return POST.pinta(sc,c,ex)}}
  rend.setRenderTarget(R);rend.render(sc,c);const ar=rend.shadowMap.autoUpdate;rend.shadowMap.autoUpdate=false;
  const bl=(o,d,x,y)=>{mq.bl.uniforms.a.value=o.texture;mq.bl.uniforms.px.value.set(1/o.width,1/o.height);mq.bl.uniforms.d.value.set(x,y);pasa(mq.bl,d)};
  mq.cl.uniforms.a.value=R.texture;mq.cl.uniforms.px.value.set(1/W,1/H);pasa(mq.cl,B[0]);bl(B[0],B[1],1,0);bl(B[1],B[0],0,1);bl(B[0],B[2],1,0);bl(B[2],B[3],0,1);bl(B[3],B[2],1,0);bl(B[2],B[3],0,1);
  const u=mq.fi.uniforms;u.a.value=R.texture;u.b1.value=B[0].texture;u.b2.value=B[3].texture;u.ex.value=ex;pasa(mq.fi,null);rend.shadowMap.autoUpdate=ar};
 POST.activa=v=>{POST.on=!!(v&&POST.disp);rend.toneMapping=POST.on?T.NoToneMapping:T.ACESFilmicToneMapping;if(!POST.on)POST.libera()}}

return{A,uT,uSol,carga,cielo,mCielo,mTerreno,mAsfalto,mObra,une,TIPO,mVentana,mCartel,carteles,bosque,gHierba,gToxo,gArbusto,gVina,mTarjeta,mAgua,coche,gCoche,POST,lienzo}};
