// Le décor 3D de la rédaction (24/12/2026), chargé par redaction.js. Dessins faits pour EA, aux couleurs de la charte ; les mascottes
// sont les images officielles, jamais redessinées. Moteur : three.js (MIT), servi par ce site, licence dans licences/three-LICENSE.txt.
// Boîte à outils du bureau 3D : aplats de la charte et contour nuit. Aucune lumière : trois teintes par volume (dessus, face, côté).
import * as T from './redaction/three.module.min.js';
T.ColorManagement.enabled=false;
const mel=(a,b,u)=>{let r=0;for(const s of[16,8,0])r|=Math.round(((a>>s)&255)*(1-u)+((b>>s)&255)*u)<<s;return r};
/** N nuit, B bleu, G gris, M brume, W blanc, S ombre du mur (brume et gris mélangés, teinte déclarée). */
const C={N:0x022150,B:0x035CF0,G:0x92A2B6,M:0xE3E9F2,W:0xFFFFFF}; C.S=mel(C.M,C.G,.38);
const mat=(c,plus={})=>new T.MeshBasicMaterial({color:c,...plus});
const DOS=new T.MeshBasicMaterial({color:C.N,side:T.BackSide});
const borne=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const doux=u=>{u=borne(u);return u*u*(3-2*u)};
/** Arrivée avec un léger dépassement (0 → 1). */
const ressort=u=>{u=borne(u);return 1+2.4*Math.pow(u-1,3)+1.4*Math.pow(u-1,2)};
/** Boîte. teintes = [côté, dessus, dessous, face]. o = épaisseur du contour (0 : aucun). */
function boite(p,x,y,z,w,h,d,[c,t,b,f],o=5){const k=new T.Mesh(new T.BoxGeometry(w,h,d),[mat(c),mat(c),mat(t),mat(b),mat(f),mat(c)]);k.position.set(x,y,z);p.add(k);
 if(o)k.add(new T.Mesh(new T.BoxGeometry(w+2*o,h+2*o,d+2*o),DOS));return k}
/** Cylindre vertical (axe y). r1 = rayon du haut, r2 = rayon du bas. */
function cyl(p,x,y,z,r1,r2,h,cote,haut,o=5,n=64){const k=new T.Mesh(new T.CylinderGeometry(r1,r2,h,n),[mat(cote),mat(haut),mat(haut)]);k.position.set(x,y,z);p.add(k);
 if(o)k.add(new T.Mesh(new T.CylinderGeometry(r1+o,r2+o,h+2*o,n),DOS));return k}
/** Forme plate (T.Shape, en unités) épaissie de d, centrée en z, face avant de couleur f, tranche de couleur c. */
function plaque(p,forme,x,y,z,d,f,c,o=5){const mk=(b,mm)=>{const g=new T.ExtrudeGeometry(forme,{depth:d+2*b,bevelEnabled:b>0,bevelThickness:.01,bevelSize:b,bevelSegments:1,curveSegments:32});g.translate(0,0,-d/2-b);return new T.Mesh(g,mm)};
 const k=mk(0,[mat(f),mat(c)]);k.position.set(x,y,z);p.add(k);if(o)k.add(mk(o,DOS));return k}
/** Rectangle à coins ronds, centré. */
function arrondi(w,h,r){const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI);return s}
/** Aplat (plan) tourné vers la caméra, sans contour. */
function aplat(p,x,y,z,w,h,c){const k=new T.Mesh(new T.PlaneGeometry(w,h),mat(c));k.position.set(x,y,z);p.add(k);return k}
/** Aplat qui porte un dessin 2D : dessin(ctx,w,h) sur un canevas à l'échelle e. Rend le maillage ; .redessiner(dessin) le change. Police : Inter 800. */
function toile(p,x,y,z,w,h,dessin,e=3){const c=document.createElement('canvas');c.width=w*e;c.height=h*e;const g=c.getContext('2d');const t=new T.CanvasTexture(c);t.anisotropy=8;
 const k=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true}));k.position.set(x,y,z);p.add(k);k.cle=null;
 k.redessiner=(d,cle)=>{if(cle!==undefined&&cle===k.cle)return;k.cle=cle;g.setTransform(e,0,0,e,0,0);g.clearRect(0,0,w,h);d(g,w,h);t.needsUpdate=true};k.redessiner(dessin);return k}
const css=c=>'#'+c.toString(16).padStart(6,'0');
const OBJETS={};
{
// La coche : une grande case épaisse, la coche bleue se trace puis dépasse du cadre. caisse() et volume() servent aussi à la croix et au triangle.
/** Forme épaissie de d (de z à z+d) : face f, dessus h, côtés et dessous c, selon l'orientation de chaque facette. */
function volume(p,forme,z,d,[f,h,c],o=5){
 const mk=b=>{const q=new T.ExtrudeGeometry(forme,{depth:d+2*b,bevelEnabled:b>0,bevelThickness:.01,bevelSize:b,bevelSegments:1,curveSegments:24});q.translate(0,0,z-b);return q};
 const q=mk(0),n=q.attributes.normal,t=new Float32Array(n.count*3),k=new T.Color();
 for(let i=0;i<n.count;i++){k.setHex(Math.abs(n.getZ(i))>.5?f:n.getY(i)>.45?h:c);k.toArray(t,i*3)}
 q.setAttribute('color',new T.BufferAttribute(t,3));
 const m=new T.Mesh(q,new T.MeshBasicMaterial({vertexColors:true}));p.add(m);if(o)m.add(new T.Mesh(mk(o),DOS));return m}
/** Cadre évidé, fond en retrait et filet nuit au bord du creux. ext, creux(m), filet : fonctions qui rendent une forme neuve (m : creux élargi de m). */
function cadre(p,ext,creux,filet,d,teintes,fond){
 const s=ext();s.holes.push(creux());volume(p,s,-d/2,d,teintes);
 const i=new T.ExtrudeGeometry(creux(-1),{depth:24,bevelEnabled:false,curveSegments:24});i.translate(0,0,d/2-25);
 p.add(new T.Mesh(i,[new T.MeshBasicMaterial({visible:false}),mat(C.G,{side:T.BackSide})]));      // paroi du creux, d'une seule teinte
 const a=new T.Mesh(new T.ShapeGeometry(creux(),24),mat(fond));a.position.z=d/2-24;p.add(a);
 const l=creux(1.5);l.holes.push(filet());const b=new T.Mesh(new T.ShapeGeometry(l,24),mat(C.N));b.position.z=d/2+1;p.add(b)}
const COTE=180,PROF=46;
/** La case, centrée sur son milieu. */
function caisse(p){cadre(p,()=>arrondi(COTE,COTE,34),(m=0)=>arrondi(COTE-42+2*m,COTE-42+2*m,17+m),()=>arrondi(COTE-52,COTE-52,12),PROF,[C.W,C.M,C.G],C.M)}
/** Entrée commune de la case : elle pousse du sol en se redressant. */
function entree(g,t){const u=ressort(t/.32);g.scale.set(Math.max(.01,u),Math.max(.01,u*(1+.1*Math.sin(Math.PI*borne((t-.1)/.3)))),Math.max(.01,u))}
/** Trait épais à bouts ronds le long de A, B, D (arrêté à la fraction u de sa longueur). */
function trait(A,B,D,r,u){
 const l1=Math.hypot(B[0]-A[0],B[1]-A[1]),l2=Math.hypot(D[0]-B[0],D[1]-B[1]),L=u*(l1+l2),a=Math.atan2(B[1]-A[1],B[0]-A[0]),b=Math.atan2(D[1]-B[1],D[0]-B[0]),s=new T.Shape(),H=Math.PI/2,k=(b-a)/2;
 const e=L-l1,coude=e>r*Math.tan(k)+1,j=Math.min(13,(e-.9)/Math.tan(k)-r),f=coude?b:a,F=coude?[B[0]+e*Math.cos(b),B[1]+e*Math.sin(b)]:[A[0]+Math.min(L,l1)*Math.cos(a),A[1]+Math.min(L,l1)*Math.sin(a)];
 s.absarc(A[0],A[1],r,a+H,a+3*H,false);
 if(coude)s.absarc(B[0],B[1],r,a-H,b-H,false);
 s.absarc(F[0],F[1],r,f-H,f+H,false);
 if(coude){const m=(a+b)/2+H,q=(r+j)/Math.cos(k);s.absarc(B[0]+q*Math.cos(m),B[1]+q*Math.sin(m),j,b-H,a-H,true)}
 s.closePath();return s}
const creer=function(){
 const g=new T.Group(),c=new T.Group(),v=new T.Group(),N=18,etapes=[];g.add(c);caisse(c);c.add(v);v.position.z=PROF/2+7;
 for(let i=1;i<=N;i++)etapes.push(volume(v,trait([-40,2],[-6,-36],[68,88],18,i/N),0,26,[C.B,C.W,C.G]));
 return{g,pose(t){entree(g,t);
  const u=doux((t-.26)/.36),n=Math.ceil(u*N);etapes.forEach((m,i)=>m.visible=i===n-1);
  const w=t-.62,choc=w>0?Math.exp(-7*w)*Math.sin(17*w):0;v.scale.setScalar(1+.09*choc);
  const r=doux((t-.5)/1.2);
  c.position.y=COTE/2+7+r*1.5*Math.sin(t*1.9);c.rotation.set(r*.035*Math.sin(t*1.9),-.02+.11*Math.sin(t*1.2),-.05*choc)}};
}
OBJETS.outilsCoche={volume,cadre,COTE,caisse,entree};OBJETS.coche=creer;}
{
// La croix : la même case que la coche, deux bras nuit qui claquent l'un après l'autre. Ensuite la case fait « non », lentement.
const {volume,caisse,entree,COTE,PROF}=OBJETS.outilsCoche;
const creer=function(){
 const g=new T.Group(),c=new T.Group(),bras=[];g.add(c);caisse(c);
 for(const s of[1,-1]){const b=new T.Group();b.rotation.z=s*Math.PI/4;c.add(b);volume(b,arrondi(130,34,16),0,30,[C.N,C.G,C.G],0);bras.push(b)}
 return{g,pose(t){entree(g,t);let choc=0;
  bras.forEach((b,i)=>{const d=.28+i*.2,u=borne((t-d)/.15),w=t-d-.13;b.visible=u>0;
   b.scale.set(Math.max(.01,ressort(u)),Math.max(.01,ressort(u*1.4)),1);b.position.z=4+70*(1-doux(u));
   if(w>0)choc+=(i?-1:1)*Math.exp(-9*w)*Math.sin(24*w)});
  const r=doux((t-.7)/1);
  c.position.y=COTE/2+7;c.rotation.set(0,-.02+r*.14*Math.sin(t*1.7),.07*choc)}};
}
OBJETS.croix=creer;}
{
// Le livre : posé sur un gros volume couché, il montre sa couverture, s'ouvre face à nous, puis une page se soulève.
const W=83,H=140,N=16;
/** Bombé de la page à la distance x du pli. */
const bombe=x=>6+15*Math.sin(Math.PI*Math.pow(borne(x/W),.62))*(1-.35*x/W)+5*x/W;
/** Feuille souple : une ligne de points (x,z) épaissie et haute de h. maj(points) la refait entièrement. */
function feuille(p,h,e,m){const g=new T.BufferGeometry(),pos=new Float32Array((N+1)*4*3),ix=[],ir=[];
 for(let i=0;i<N;i++){const a=i*4,b=a+4;ix.push(a,b,a+1,a+1,b,b+1);ir.push(a+2,a+3,b+2,a+3,b+3,b+2, a+1,b+1,a+3,b+1,b+3,a+3, a,a+2,b,a+2,b+2,b)}
 const f=N*4;ir.push(0,1,2,1,3,2,f,f+2,f+1,f+1,f+2,f+3);g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex([...ix,...ir]);g.addGroup(0,ix.length,0);g.addGroup(ix.length,ir.length,1);
 const k=new T.Mesh(g,m);k.frustumCulled=false;p.add(k);
 k.maj=(q,al=0)=>{for(let i=0;i<=N;i++){const a=q[Math.max(0,i-1)],b=q[Math.min(N,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*e,nz=dx/l*e,x=q[i][0]+(i==N?dx/l*al:0),z=q[i][1]+(i==N?dz/l*al:0);
   pos.set([x+nx,-h/2,z+nz, x+nx,h/2,z+nz, x-nx,-h/2,z-nz, x-nx,h/2,z-nz],i*12)}g.attributes.position.needsUpdate=true};return k}
/** Trait imprimé qui suit une courbe de points, de u0 à u1. */
function trait(p,y,h,c,u0,u1){const n=10,g=new T.BufferGeometry(),pos=new Float32Array((n+1)*6),ix=[];for(let i=0;i<n;i++){const a=i*2;ix.push(a,a+2,a+1,a+1,a+2,a+3)}g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(ix);
 const k=new T.Mesh(g,mat(c,{side:T.DoubleSide}));k.frustumCulled=false;p.add(k);
 k.maj=(q,d)=>{for(let i=0;i<=n;i++){const v=(u0+(u1-u0)*i/n)*N,j=Math.min(N-1,Math.floor(v)),r=v-j,a=q[j],b=q[j+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,x=a[0]+dx*r-dz/l*d,z=a[1]+dz*r+dx/l*d;pos.set([x,y-h/2,z,x,y+h/2,z],i*6)}g.attributes.position.needsUpdate=true};return k}
const LIGNES=[[46,10,.2,.62,C.N],[24,6,.2,.86,C.G],[8,6,.2,.86,C.G],[-8,6,.2,.86,C.G],[-24,6,.2,.86,C.G],[-40,6,.2,.56,C.G]];
const creer=function(){
 const g=new T.Group(),socle=new T.Group(),o=new T.Group();g.add(socle,o);
 // volume couché : plats gris, tranche de pages blanche
 boite(socle,0,18.5,0,164,27,78,[C.W,C.M,C.G,C.W],5);
 for(const y of[8.5,30])boite(socle,0,y,1,172,7,84,[C.G,C.M,C.G,C.G],3.5);
 for(const y of[16.5,22])boite(socle,0,y,40.5,163,1.6,1,[C.G,C.G,C.G,C.G],0);
 const moities=[-1,1].map(s=>{const m=new T.Group();o.add(m);
  boite(m,s*(W/2+4.5),0,-3,W+9,H+20,6,[C.B,C.B,C.B,C.B],5);
  const f=new T.Shape();f.moveTo(0,0);for(let i=0;i<=24;i++){const x=W*i/24;f.lineTo(s*x,-bombe(x))}f.lineTo(s*W,0);f.closePath();
  const ge=new T.ExtrudeGeometry(f,{depth:H,bevelEnabled:false});ge.translate(0,0,-H/2);ge.rotateX(-Math.PI/2);const b=new T.Mesh(ge,[mat(C.M),mat(C.W)]);b.position.z=1;m.add(b);
  const q=[];for(let i=0;i<=N;i++)q.push([W*i/N,bombe(W*i/N)+1]);
  const c=feuille(m,H+9,4.5,DOS);c.maj(q.map(([x,z])=>[x,z-2]),4.5);if(s<0)c.scale.x=-1;
  for(const[y,h,a,z,k]of LIGNES){const l=trait(m,y,h,k,s<0?Math.max(.4,.98-z):a,s<0?.86:z);l.maj(q,1);if(s<0)l.scale.x=-1}
  return m});
 // la page qui se soulève
 const page=new T.Group();o.add(page);const pf=feuille(page,H-4,.8,[mat(C.W,{side:T.DoubleSide}),mat(C.M,{side:T.DoubleSide})]),pc=feuille(page,H+5,4.6,DOS),pl=LIGNES.map(([y,h,a,z,k])=>trait(page,y,h,k,a,z));
 // marque-page
 const mp=new T.Group();moities[0].add(mp);mp.position.set(-19,H/2+7,28);
 const bande=(w,h,b,z,d,m)=>{const q=new T.Shape();q.moveTo(-w,b);q.lineTo(w,b);q.lineTo(w,-h);q.lineTo(0,-h+(b?14:11));q.lineTo(-w,-h);q.closePath();const e=new T.ExtrudeGeometry(q,{depth:d,bevelEnabled:false});e.translate(0,0,z);mp.add(new T.Mesh(e,m))};
 bande(8,66,0,0,3,mat(C.B));bande(13,77,5,-3,9,DOS);
 // dos du livre : visible fermé, il disparaît derrière les pages une fois ouvert
 const dos=boite(o,0,0,-2.2,1,H+20,8,[C.B,C.B,C.B,C.B],0),dosC=new T.Mesh(new T.BoxGeometry(1,H+30,16),DOS);dosC.position.z=-3;o.add(dosC);
 // pli central : un trait gris franc, toujours visible une fois ouvert
 const pli=boite(o,0,0,13,4,H-1,13,[C.G,C.G,C.G,C.G],0);
 return{g,pose(t){
  const a=ressort(t/.3);socle.scale.setScalar(Math.max(.01,a));
  const c=ressort((t-.05)/.35),v=doux((t-.25)/.5),ou=ressort((t-.25)/.55);
  o.visible=t>.05;o.scale.setScalar(Math.max(.01,Math.min(1,.4+.6*c)));
  const vie=.03*Math.sin(t*1.2),an=.2+(1-ou)*(Math.PI/2-.2)+vie;
  moities[0].rotation.y=an;moities[1].rotation.y=-an;
  const ec=24*borne((an-.25)/1.3);moities[0].position.x=-ec;moities[1].position.x=ec;dos.scale.x=2*ec+6;dosC.scale.x=2*ec+16;
  o.rotation.y=-(1-v)*1.45+.09*Math.sin(t*.9);o.position.set((1-v)*42,38.5+H/2+15+(1-c)*50,-6);
  // page : part à plat sur la droite, monte, redescend
  const w=t>.8?.5-.5*Math.cos((t-.8)*1.5):0,q=[[0,7]];page.rotation.y=-an;page.visible=t>.7;
  for(let i=0,x=0,z=7;i<N;i++){const X0=W*i/N,X1=W*(i+1)/N,p0=Math.atan2(bombe(X1)-bombe(X0),X1-X0),s=(i+.5)/N,A=p0*(1-w)+w*(1.12-.75*s),l=(W-3)/N;x+=Math.cos(A)*l;z+=Math.sin(A)*l;q.push([x,z])}
  const qq=q.map(([x,z])=>[x,z+2.5]);pf.maj(qq);pc.maj(qq,4.6);pl.forEach(l=>l.maj(qq,1.8));
  pli.visible=v>.7;mp.visible=v>.6;mp.scale.y=Math.max(.01,ressort((v-.6)/.4));mp.rotation.z=.07*Math.sin(t*1.6)}};
}
OBJETS.livre=creer;}
{
// Le calendrier : un bloc éphéméride posé sur son socle ; des feuilles vierges se tournent, la bonne date reste.
const L=168,H=133,HAUT=136; // feuille (largeur, hauteur) et hauteur de sa charnière dans le bloc
/** « 60 jours » → ['60','jours'] ; « 4 mai 2027 » → ['4','mai 2027'] ; « 2008 » → ['2008',''] ; sans nombre en tête : premier mot, puis le reste. */
const coupe=v=>{v=String(v).trim().replace(/\s+/g,' ');const m=v.match(/^(\d+ ?(?:à|-|–) ?\d+|\d{1,3}(?: \d{3})+(?!\d)|\d+(?:[.,]\d+)?(?: ?%|er)?)(?: (.*))?$/)||v.match(/^(\S+)(?: (.*))?$/);return[m[1],m[2]||'']};
const texte=(c,s,x,y,max,taille)=>{c.font=`800 ${taille}px Inter`;const l=c.measureText(s).width;if(l>max)taille*=max/l;c.font=`800 ${taille}px Inter`;y=typeof y=='function'?y(taille):y;const m=c.measureText(s);c.fillText(s,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);return taille};
const papier=(c,w,h)=>{c.fillStyle=css(C.W);c.fillRect(0,0,w,h)}; // fond blanc : pas de liseré gris autour des dessins
const date=v=>(c,w,h)=>{const[a,b]=coupe(v);papier(c,w,h);c.fillStyle=css(C.N);c.textAlign='center';c.textBaseline='alphabetic';if(b){const k=96-texte(c,a,w/2,q=>43+(96-q)*.16,w-18,96);texte(c,b,w/2,h-23-k*.12,w-18,34)}else texte(c,a,w/2,h/2,w-10,112)};
const grille=(c,w,h)=>{papier(c,w,h);for(let j=0;j<3;j++)for(let i=0;i<4;i++){c.fillStyle=css(C.G);if(i==2&&j==1)continue;c.beginPath();c.roundRect(15+i*36,12+j*35,30,28,5);c.fill()}};
const lignes=(c,w,h)=>{papier(c,w,h);c.fillStyle=css(C.M);for(const[y,l]of[[24,110],[50,130],[76,84]]){c.beginPath();c.roundRect((w-l)/2,y,l,12,6);c.fill()}};
const creer=function(){
 const g=new T.Group(),b=new T.Group();g.add(b);
 boite(b,0,12,0,178,14,92,[C.G,C.M,C.G,C.W],5);
 const k=new T.Group();k.position.set(0,24,6);k.rotation.x=-.13;b.add(k);
 boite(k,0,70,-6,L,139,34,[C.G,C.M,C.G,C.M],5);            // le bloc de feuilles
 boite(k,0,155,-4,L,31,42,[C.G,C.M,C.B,C.B],5);            // le bandeau
 // une feuille se lève autour de sa charnière et s'enroule sous le bandeau, sans jamais le couvrir
 const feuille=()=>{const f=new T.Group();f.position.set(0,HAUT,17.5);k.add(f);boite(f,0,-H/2,0,L,H,2,[C.W,C.W,C.W,C.W],3.5);return f};
 const f0=feuille(),dessin=toile(f0,0,-H/2-1,2.4,L-8,H-8,()=>{},4),jour=plaque(f0,arrondi(36,34,7),22,-H/2,4,1,C.B,C.B,0);
 const vol=[0,1,2].map(i=>{const f=feuille();f.position.z=24.5+i*6.5;toile(f,0,-H/2,2.4,L-8,H-8,lignes,3);return f});
 // deux anneaux passés dans le bandeau
 const anneaux=[-46,46].map(x=>{const a=new T.Group();a.position.set(x,155,16);k.add(a);boite(a,0,8,11,13,33,8,[C.G,C.W,C.G,C.W],5);return a});
 return{g,pose(t,a){const v=a&&a.valeur;
  dessin.redessiner(v?date(v):grille,v?'v'+v:'grille');jour.visible=!v;
  const u=borne(t/.3),e=.35+.65*ressort(u);b.scale.setScalar(e);b.position.y=(1-doux(u))*40;b.rotation.y=.09*Math.sin(t*1.3)*borne(t-.3);
  anneaux.forEach((q,i)=>{q.position.y=155+(1-ressort((t-.12-i*.07)/.25))*46;q.visible=t>.12+i*.07});
  vol.forEach((f,i)=>{const s=doux((t-.16-(2-i)*.15)/.32);f.visible=s<1;const r=1-doux((s-.35)/.65);f.rotation.x=-s*1.75;f.scale.set(1,Math.max(.01,r),Math.max(.05,Math.min(1,r*3)))});
  f0.rotation.x=-(.03+.028*Math.sin(t*1.9))*borne((t-.6)/.4);
  if(!v){const p=1+.07*Math.sin(t*3)*borne(t-.7);jour.scale.set(p,p,1)}}};
}
OBJETS.calendrier=creer;}
{
// La facture : deux feuilles sortent du bureau comme d'une imprimante, puis la zone de total bleue se pose dessus. Aucun texte.
const L=136,H=196,K=36,BAS=5; // largeur, hauteur, coin plié, épaisseur du contour sous la feuille
const feuille=()=>{const s=new T.Shape();s.moveTo(-L/2,0);s.lineTo(L/2,0);s.lineTo(L/2,H-K);s.lineTo(L/2-K,H);s.lineTo(-L/2,H);s.closePath();return s};
/** Prépare la sortie : tout ce qui est sous la fente y est rabattu, sans jamais accumuler. Rend sortir(décalage). */
function fente(gr){const m=[];gr.traverse(k=>{if(!k.isMesh)return;const contour=k.parent!==gr,q=k.geometry.attributes.position,y0=contour?k.parent.position.y:k.position.y,b=Float32Array.from({length:q.count},(_,i)=>q.getY(i)+y0);
  m.push({k,q,y0,b,s:contour?0:BAS,haut:Math.max(...b)})});
 return d=>{for(const {k,q,y0,b,s,haut} of m){k.visible=haut+d>s+.5;for(let i=0;i<q.count;i++)q.setY(i,Math.max(b[i]+d,s)-y0);q.needsUpdate=true}}}
const creer=function(){
 const g=new T.Group(),tour=new T.Group(),dos=new T.Group(),av=new T.Group();g.add(tour);tour.add(dos,av);
 plaque(dos,feuille(),0,BAS,0,8,C.M,C.G,5);
 plaque(av,feuille(),0,BAS,0,10,C.W,C.G,5);
 const z=7,y=v=>BAS+v,barre=(x,v,w,h,c)=>aplat(av,x+w/2,y(v),z,w,h,c),x0=-L/2+16,x1=L/2-16;
 // en-tête : un carré bleu nuit et deux lignes
 barre(x0,H-29,26,26,C.N);barre(x0+35,H-22,30,9,C.G);barre(x0+35,H-37,20,7,C.S);
 // lignes de la facture : libellé à gauche, montant aligné à droite
 [[62,24],[48,30],[56,20]].forEach(([a,b],i)=>{const v=H-66-i*20;barre(x0,v,a,9,C.G);barre(x1-b,v,b,9,C.N)});
 // coin plié
 const c=new T.Shape();c.moveTo(0,K);c.lineTo(0,0);c.lineTo(K,0);c.closePath();plaque(av,c,L/2-K,BAS+H-K,7.1,4.1,C.G,C.G,0);
 const om=new T.Shape();om.moveTo(-5,K);om.lineTo(-5,-5);om.lineTo(K,-5);om.lineTo(K,0);om.lineTo(0,0);om.lineTo(0,K);om.closePath();plaque(av,om,L/2-K,BAS+H-K,6.2,1.4,C.N,C.N,0);
 const sort=[fente(dos),fente(av)];
 // zone de total, en relief
 const tot=new T.Group();av.add(tot);tot.position.set(0,y(38),17);boite(tot,0,0,0,L-32,42,10,[C.N,C.M,C.N,C.B],5);
 aplat(tot,-29,0,7,24,10,C.W);aplat(tot,21,0,7,44,16,C.W);
 return{g,pose(t){
  const s=u=>-(H+12)*(1-ressort(u));
  sort[0](s((t-.12)/.46));sort[1](s(t/.5));
  const u=(t-.42)/.34;tot.visible=u>0;tot.scale.setScalar(Math.max(.01,ressort(u)));
  const v=doux((t-.5)/1);
  dos.position.set(8,4.5,-20);dos.rotation.z=-.055-.012*v*Math.sin(t*1.3);
  av.position.set(-18,0,6);
  tot.position.z=17+3*v*(1+Math.sin(t*2));
  tour.rotation.y=.2*v*Math.sin(t*1.1)}};
}
OBJETS.facture=creer;}
{
// La boutique : le bâtiment monte, l'enseigne se pose, puis l'auvent rayé se déroule. Aucun texte.
const L=172,N=7,P=L/N,AV=40,CH=30,TB=11; // auvent : largeur, bandes, pas, avancée, chute, retombée
/** Profil (z,y) extrudé sur la largeur, centré en x. */
const profil=(pts,x,w,m)=>{const s=new T.Shape(pts.map(([z,y])=>new T.Vector2(-z,y)));const e=new T.ExtrudeGeometry(s,{depth:w,bevelEnabled:false});e.translate(0,0,-w/2);e.rotateY(Math.PI/2);const k=new T.Mesh(e,m);k.position.x=x;return k};
const feston=(n)=>{const s=new T.Shape(),w=n*P;s.moveTo(-w/2,0);s.lineTo(-w/2,-TB);for(let i=0;i<n;i++)s.absarc(-w/2+(i+.5)*P,-TB,P/2,Math.PI,2*Math.PI,false);s.lineTo(w/2,0);s.closePath();return s};
const creer=function(){
 const g=new T.Group(),tour=new T.Group(),mur=new T.Group(),auv=new T.Group(),ens=new T.Group();g.add(tour);tour.add(mur);mur.add(auv,ens);
 const F=9; // plan de la façade
 boite(mur,0,75,F-26,152,140,52,[C.G,C.M,C.G,C.W],5);
 boite(mur,0,7,F-23,164,12,62,[C.G,C.M,C.G,C.G],5);
 boite(mur,0,149,F-25,166,14,62,[C.G,C.M,C.G,C.W],5);
 aplat(mur,0,138.5,F+1.5,162,7,C.N); // contour franc sous la corniche
 // vitrine
 boite(mur,-20,54,F+8.5,74,58,4,[C.N,C.N,C.N,C.M],5);
 const reflet=(x,w)=>{const s=new T.Shape();s.moveTo(x,-29);s.lineTo(x+w,-29);s.lineTo(x+w+22,29);s.lineTo(x+22,29);s.closePath();const k=new T.Mesh(new T.ShapeGeometry(s),mat(C.W));k.position.set(-20,54,F+12);mur.add(k)};
 reflet(-32,14);reflet(-10,6);
 // porte
 boite(mur,48,52,F+8.5,38,66,4,[C.N,C.N,C.N,C.B],5);
 aplat(mur,48,62,F+12,24,32,C.M);aplat(mur,61,36,F+12,6,10,C.W);
 // enseigne posée sur le toit
 plaque(ens,arrondi(92,36,10),0,18,0,14,C.B,C.M,5);
 {const k=new T.Mesh(new T.ShapeGeometry(arrondi(56,10,5)),mat(C.W));k.position.set(0,18,8.5);ens.add(k)}
 // auvent : dessus en pente, retombée festonnée, un seul contour pour l'ensemble
 const pts=[[0,0],[AV,-CH],[AV,-CH-3],[0,-CH-3]],c=5,gros=[[0,c+1],[AV-2,-CH+c+2],[AV-2,-CH-3-c],[0,-CH-3-c]];
 for(let i=0;i<N;i++){const x=(i-(N-1)/2)*P,b=i%2===0;auv.add(profil(pts,x,P,mat(b?C.B:C.W)));plaque(auv,feston(1),x,-CH,AV+1,4,b?C.B:C.M,b?C.B:C.M,0)}
 auv.add(profil(gros,0,L+2*c,DOS));
 // contour de la retombée : un bandeau et des disques nuit juste derrière (une coque pincerait entre deux festons)
 {const n=(f)=>plaque(auv,f,0,-CH,AV-3.5,3,C.N,C.N,0),r=new T.Shape();r.moveTo(-L/2-c,-1);r.lineTo(-L/2-c,-TB);r.lineTo(L/2+c,-TB);r.lineTo(L/2+c,-1);r.closePath();n(r);
  for(let i=0;i<N;i++){const d=new T.Shape();d.absarc((i-(N-1)/2)*P,-TB,P/2+c,Math.PI,2*Math.PI,false);d.closePath();n(d)}}
 return{g,pose(t){
  const v=doux((t-.8)/1),u=ressort(t/.42);
  mur.position.y=4;mur.scale.set(1+.1*(1-u),Math.max(.02,u),1+.1*(1-u));
  const e=(t-.28)/.3;ens.visible=e>0;ens.position.set(0,162.5+(1-ressort(e))*28,F-25);ens.rotation.z=.02*v*Math.sin(t*1.9);
  const a=(t-.38)/.4,r=ressort(a);auv.visible=a>0;auv.position.set(0,132,F+1);
  auv.scale.set(1,Math.max(.05,r*(1+.035*v*Math.sin(t*2.2))),Math.max(.05,r));
  tour.rotation.y=.1*v*Math.sin(t*1.1)}};
}
OBJETS.boutique=creer;}
{
// Le sablier : il se retourne en arrivant, puis le sable bleu descend grain à grain. Le temps qui reste.
const HB=80,NB=64,RS=6; // hauteur d'une ampoule, facettes, rayon du col
/** Rayon intérieur du verre à la distance y du col (0 : col, HB : plateau). */
const rayon=y=>{const u=borne(y/HB);return RS+48*Math.pow(Math.sin(Math.PI/2*Math.min(1,u*1.28)),1.25)-(u>.78?7*Math.pow((u-.78)/.22,2):0)};
const PAS=200,VOL=[0];for(let i=1;i<=PAS;i++)VOL.push(VOL[i-1]+Math.pow(rayon((i-.5)*HB/PAS),2));
const TOTAL=VOL[PAS],hauteur=v=>{v=borne(v)*TOTAL;let i=1;while(i<PAS&&VOL[i]<v)i++;return(i-1+(v-VOL[i-1])/(VOL[i]-VOL[i-1]))*HB/PAS},volume=y=>{const x=borne(y/HB)*PAS,i=Math.min(PAS-1,Math.floor(x));return(VOL[i]+(VOL[i+1]-VOL[i])*(x-i))/TOTAL};
const tour=pts=>new T.LatheGeometry(pts.map(([r,y])=>new T.Vector2(Math.max(.01,r),y)),NB);
const creer=function(){
 const g=new T.Group(),s=new T.Group();g.add(s); // s : origine au col, pour se retourner autour de lui
 const prof=o=>{const p=[];for(let i=-40;i<=40;i++)p.push([rayon(Math.abs(i)*HB/40)+3+o,i*(i<0?HB+2.5:HB-3)/40]);return p};
 s.add(new T.Mesh(tour(prof(5.5)),DOS));
 s.add(new T.Mesh(tour(prof(0)),new T.MeshBasicMaterial({color:C.W,side:T.BackSide})));
 for(const y of[-90,90]){cyl(s,0,y,0,71,71,14,C.W,C.M,5.5)}
 // pied du verre : anneau nuit et fond blanc posés sur chaque plateau
 for(const q of[-1,1])for(const[r,y,c]of[[rayon(HB)+8.5,82,C.N],[rayon(HB)+3,81,C.W]]){const k=new T.Mesh(new T.CircleGeometry(r,NB),mat(c));k.rotation.x=q*Math.PI/2;k.position.y=q*y;s.add(k)}
 // sable : tours dont on recalcule le profil (N points), une par ampoule
 const N=28,sable=()=>{const k=new T.Mesh(tour(Array.from({length:N},(_,i)=>[1,i])),new T.MeshBasicMaterial({color:C.B,side:T.DoubleSide}));k.frustumCulled=false;s.add(k);
  k.profil=f=>{const p=k.geometry.attributes.position;for(let i=0;i<=NB;i++){const a=i/NB*Math.PI*2;for(let j=0;j<N;j++){const[r,y]=f(j/(N-1));p.setXYZ(i*N+j,r*Math.sin(a),y,r*Math.cos(a))}}p.needsUpdate=true};return k};
 const haut=sable(),bas=sable(),dessus=new T.Mesh(new T.CircleGeometry(1,NB),mat(C.G));dessus.rotation.x=-Math.PI/2;s.add(dessus);
 const filet=new T.Mesh(new T.CylinderGeometry(2.6,2.6,1,16),mat(C.B));s.add(filet);
 const grains=[0,1,2,3].map(()=>{const k=new T.Mesh(new T.SphereGeometry(2.6,12,8),mat(C.B));s.add(k);return k});
 // reflet : une bande claire courbe sur chaque ampoule, devant le sable
 for(const q of[1,-1]){const pts=[];for(let i=0;i<=10;i++){const y=36+i*3;const r=rayon(y)-1;pts.push(new T.Vector3(r*Math.sin(-.4),q*y,r*Math.cos(-.4)+3))}
  s.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),20,2.6,8),mat(C.M)))}
 return{g,pose(t){
  // retournement : la base roule sur le bureau, jamais dessous
  const v=borne((t-.38)/.36),th=Math.PI*(1-doux((t-.08)/.42))-.17*Math.pow(Math.sin(Math.PI*v),2),e=.3+.7*doux(t/.16);s.rotation.z=th;s.scale.set(e,e,e*.84);
  s.position.y=e*(Math.abs(Math.cos(th))*102.5+Math.abs(Math.sin(th))*76.5);s.rotation.y=0;
  const ec=Math.max(0,t-.62),coule=.72*(1-Math.exp(-ec/8)),V=.80,reste=V-coule;
  // sable du haut : tassé contre le plateau avant le retournement, puis contre le col
  const gl=doux((t-.34)/.26),va=(1-gl)*(1-reste),ya=hauteur(va),yb=hauteur(va+reste);
  haut.profil(w=>w==0?[0,ya]:w==1?[0,yb]:(y=>[rayon(y)-.5,y])(ya+(yb-ya)*(w*(N-1)-1)/(N-3)));
  dessus.position.y=yb+.6;dessus.scale.setScalar(rayon(yb)-.5);dessus.visible=gl>=1;
  // tas du bas : un fond plein puis un cône
  const c=Math.min(24,60*Math.cbrt(coule)),yf=hauteur(1-Math.max(0,coule-.018*c/8)),rf=rayon(yf)-.5,rc=coule<.05?rf*Math.sqrt(coule/.05):rf,sommet=-yf+c;
  bas.visible=coule>0;bas.profil(w=>w<.5?(y=>[Math.min(rc,rayon(y)-.5),-y])(HB-(HB-yf)*w*2):[rc*(1-(w-.5)*2),-yf+c*Math.sin((w-.5)*Math.PI)*.35+c*.65*(w-.5)*2]);
  const pied=-HB+(sommet+HB)*borne(ec/.12),lg=-pied+2;filet.visible=ec>0;filet.scale.set(1,lg,1);filet.position.y=2-lg/2;
  grains.forEach((k,i)=>{const f=(t*1.3+i/4)%1,d=i%2?1:-1;k.visible=ec>.3;k.position.set(d*(3+f*13),sommet+9*Math.sin(Math.PI*f)*(1-.3*i/4)-f*c*.45,14);k.scale.setScalar(Math.sin(Math.PI*f))})}};
}
OBJETS.sablier=creer;}
const ARGS={calendrier:{valeur:'2027'}};
const RAYON=1750,PAS=.62,FOND=0x0d2c5c,TRAIT=0x223C67;
const PAR_SUJET={antoine:'livre',ines:'calendrier',claire:'facture',hugo:'boutique',auguste:'sablier'};
/** o = {sujets:[{cle,titre}], fil, calme(), choisir(i), perdre(), rendre()}. Rend {aller, juger, parler}. */
export async function creer(canevas,o){const postes=o.sujets.map(s=>({...s,objet:PAR_SUJET[s.cle]})),choisir=o.choisir;let calme=o.calme();
 const R=new T.WebGLRenderer({canvas:canevas,antialias:true,powerPreference:'high-performance'});
 R.outputColorSpace=T.LinearSRGBColorSpace;R.setClearColor(C.N,1);
 // au calme, une image n'est dessinée que si quelque chose a changé : « neuf » le dit
 let neuf=true;
 // mémoire graphique reprise par le navigateur : three.js reconstruit tout, sauf la couleur du fond. Écouté avant tout
 // chargement : la perte peut survenir pendant que les portraits arrivent
 canevas.addEventListener('webglcontextlost',()=>o.perdre());
 canevas.addEventListener('webglcontextrestored',()=>{R.setClearColor(C.N,1);neuf=true;o.rendre()});
 const monde=new T.Scene(),cam=new T.PerspectiveCamera(42,1,20,9000);monde.fog=new T.Fog(C.N,3300,6500);
 await document.fonts.load('800 60px Inter');
 // le sol : cercles et rayons, la charte pour tout décor
 const sol=new T.Mesh(new T.CircleGeometry(5200,96),mat(FOND));sol.rotation.x=-Math.PI/2;sol.position.y=-2;monde.add(sol);
 for(const r of[420,900,1420,2150,2900,3800]){const a=new T.Mesh(new T.RingGeometry(r,r+(r==1420?12:4),160),mat(r==1420?C.B:TRAIT));a.rotation.x=-Math.PI/2;a.position.y=r==1420?1.5:0;monde.add(a)}
 for(let i=0;i<48;i++){const a=i/48*Math.PI*2,k=new T.Mesh(new T.PlaneGeometry(3,1500),mat(TRAIT));k.rotation.set(-Math.PI/2,0,-a);k.position.set(Math.sin(a)*2900,0,-Math.cos(a)*2900);monde.add(k)}
 // les étoiles de points, en hauteur
 {const g=new T.BufferGeometry(),p=[];for(let i=0;i<420;i++){const a=i*2.39996,h=300+(i*97%1900),r=2700+(i*53%1600);p.push(Math.sin(a)*r,h,Math.cos(a)*r)}g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  monde.add(new T.Points(g,new T.PointsMaterial({color:C.G,size:9,fog:false})))}
 // le fil de la rédaction : un ruban de titres qui tourne au-dessus des bureaux
 const RUBAN=2250,HR=104,motifs=4,ruban=new T.Mesh(new T.CylinderGeometry(RUBAN,RUBAN,HR,120,1,true),null);
 {const c=document.createElement('canvas'),g=c.getContext('2d');c.height=88;c.width=Math.round(2*Math.PI*RUBAN/motifs/HR*88);g.fillStyle=css(C.B);g.fillRect(0,0,c.width,88);g.fillStyle=css(C.W);g.font='700 42px Inter';g.textBaseline='middle';
  const mots=(o.fil||'L’Expertise Augmentée').split(' · ');let x=30,i=0;for(;;){const m=mots[i++%mots.length],l=g.measureText(m).width;if(x+l>c.width-60){if(i>1)break;}g.fillText(m,x,46);x+=l+44;g.beginPath();g.arc(x,46,7,0,7);g.fill();x+=48;if(x>c.width-200)break}
  const t=new T.CanvasTexture(c);t.wrapS=T.RepeatWrapping;t.repeat.x=-motifs;t.anisotropy=8;ruban.material=new T.MeshBasicMaterial({map:t,side:T.BackSide,fog:false});ruban.position.y=930;monde.add(ruban)}
 const charge=new T.TextureLoader(),lots=[],cibles=[],usine=OBJETS;
 for(const[i,p]of postes.entries()){
  const a=(i-2)*PAS,g=new T.Group();g.position.set(Math.sin(a)*RAYON,0,-Math.cos(a)*RAYON);g.rotation.y=-a;monde.add(g);
  cyl(g,0,-14,0,470,470,28,C.B,0x193661,0,96);
  // le panneau du fond, clair : les personnages sont dessinés pour un fond clair
  plaque(g,arrondi(640,800,60),0,430,-190,34,C.M,C.G,6);
  const d=new T.Mesh(new T.CircleGeometry(232,72),mat(C.W));d.position.set(-60,410,-170);g.add(d);
  toile(g,0,758,-168,600,100,(c,w,h)=>{c.fillStyle=css(C.N);c.textAlign='center';c.textBaseline='middle';let s=60;c.font=`800 ${s}px Inter`;const l=c.measureText(p.titre).width;if(l>w-30)c.font=`800 ${s*(w-30)/l}px Inter`;c.fillText(p.titre,w/2,h/2)});
  // la bibliothèque et la plante, de part et d'autre
  {const s=i%2?-1:1,x=s*438;boite(g,x,245,-170,150,490,90,[C.G,C.W,C.G,C.S],5);const cs=[C.B,C.W,C.G,C.N,C.W,C.B];for(let e=0;e<3;e++){boite(g,x,90+e*155,-112,160,10,60,[C.G,C.W,C.G,C.W],3);for(let k=0;k<4;k++){const c=cs[(k+e*2+i)%6],h=84+(k*37+e*19)%38;boite(g,x-50+k*33,96+e*155+h/2,-112,25,h,44,[C.G,C.W,C.G,c],3)}}
   cyl(g,-s*430,48,-60,44,34,92,C.B,C.N,5);for(let k=0;k<9;k++){const f=new T.Mesh(new T.SphereGeometry(1,16,12),mat(k%2?C.G:C.W));f.scale.set(19,86,12);const b=(k-4)*.24;f.position.set(-s*430+Math.sin(b)*96,150+Math.cos(b)*42,-60+(k%3)*12);f.rotation.z=-b;g.add(f)}}
  // le personnage, son bureau
  const im=await charge.loadAsync(`mascottes/${p.cle}-studio.webp`);im.anisotropy=8;
  const qui=new T.Mesh(new T.PlaneGeometry(500,500),new T.MeshBasicMaterial({map:im,transparent:true,alphaTest:.02}));qui.position.set(-60,p.cle=='auguste'?440:418,-101);g.add(qui);
  boite(g,0,170,20,620,26,220,[C.G,C.W,C.G,C.W],5);boite(g,0,78,10,560,158,150,[C.N,C.N,C.N,0x193661],0);boite(g,0,150,87,560,10,4,[C.B,C.B,C.B,C.B],0);
  const o=usine[p.objet]();o.g.position.set(190,184,40);o.g.scale.setScalar(.95);g.add(o.g);o.pose(9,ARGS[p.objet]||{});
  const v={};for(const n of['coche','croix']){const q=usine[n]();q.g.position.set(190,184,60);q.g.scale.setScalar(1.05);q.g.visible=false;g.add(q.g);v[n]=q}
  const zone=new T.Mesh(new T.PlaneGeometry(900,900),new T.MeshBasicMaterial({visible:false}));zone.position.set(0,420,130);zone.userData.i=i;g.add(zone);cibles.push(zone);
  lots.push({g,a,o,v,qui,y0:qui.position.y,t0:-9,verdict:null,tv:0})}
 // la caméra : un angle, une distance, une hauteur ; elle glisse vers sa consigne
 const etat={a:-1.24,d:900,y:640,vy:430,cx:0},but={...etat};let choisi=-1,vise=0,etroit=false,tire=0,sx=0,sy=0;
 const cadrer=()=>{const w=canevas.clientWidth,h=canevas.clientHeight;if(!w||!h)return;R.setPixelRatio(Math.min(devicePixelRatio,1.75));R.setSize(w,h,false);cam.aspect=w/h;etroit=w/h<.95;cam.fov=etroit?58:42;cam.updateProjectionMatrix();planifier();viser();neuf=true};
 const viser=()=>{if(choisi<0){but.a=etroit?lots[vise].a:0;Object.assign(but,etroit?{d:330,y:600,vy:490,cx:0}:{d:Math.max(900,2280/(Math.tan(cam.fov*Math.PI/360)*cam.aspect)-570),y:860,vy:640,cx:0});monde.fog.near=Math.max(3300,but.d+RAYON+300);monde.fog.far=monde.fog.near+3200}else{but.a=lots[choisi].a;Object.assign(but,etroit?{d:-290,y:430,vy:150,cx:0}:{d:-190,y:440,vy:400,cx:300})}};
 new ResizeObserver(cadrer).observe(canevas);
 const h0=performance.now();let vu=true,dernier=0,image=null;
 // Un changement réveille le décor. Aucun rappel en boucle quand on lit la liste,
 // quand le dessin sort de l'écran ou quand le lecteur réduit les mouvements.
 function planifier(){
  if(image===null && vu && !document.hidden && (!o.actif || o.actif())) image=requestAnimationFrame(pas);
 }
 new IntersectionObserver(e=>{vu=e[0].isIntersecting;neuf=true;planifier()}).observe(canevas);
 document.addEventListener('visibilitychange',()=>neuf=true);
 document.addEventListener('visibilitychange',planifier);
 const mouvement=()=>{neuf=true;planifier()};
 window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',mouvement);
 new MutationObserver(mouvement).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 const pas=ms=>{image=null;if(!vu||document.hidden||(o.actif&&!o.actif()))return;const avant=calme;calme=o.calme();if(!calme)planifier();if(calme&&avant&&!neuf)return;neuf=false;const t=(ms-h0)/1000,dt=Math.min(.05,t-dernier);dernier=t;const k=calme?1:1-Math.exp(-dt*3.2);if(!calme)ruban.rotation.y=t*.018;
  if(choisi<0&&!tire&&!calme&&!etroit)but.a=Math.sin(t*.2)*.09;
  for(const c in etat)etat[c]+=(but[c]-etat[c])*k;
  const a=etat.a+(calme?0:sx*.035),fx=Math.sin(a),fz=-Math.cos(a),rx=Math.cos(a),rz=Math.sin(a),e=-etat.d;
  // d > 0 : recul derrière le centre ; d < 0 : on avance vers le poste
  cam.position.set(fx*e+rx*etat.cx,etat.y+(calme?0:sy*18),fz*e+rz*etat.cx);cam.lookAt(fx*RAYON+rx*etat.cx,etat.vy,fz*RAYON+rz*etat.cx);
  lots.forEach((l,i)=>{const s=t-l.t0;if(l.verdict){const q=l.v[l.verdict];q.pose(calme?9:t-l.tv,{})}else l.o.pose(calme?9:s,ARGS[postes[i].objet]||{});
   if(!calme){const b=i==choisi?1:.45;l.qui.position.y=l.y0+Math.sin(t*1.7+i)*(i==4?12:3.2)*b;l.qui.rotation.z=Math.sin(t*1.1+i*2)*.008*b;const p=l.parle?1+Math.abs(Math.sin(t*9))*.012:1;l.qui.scale.set(1,p,1)}});
  R.render(monde,cam)};
 planifier();
 let x0=0,a0=0,bouge=0;
 canevas.addEventListener('pointerdown',e=>{x0=e.clientX;a0=but.a;tire=1;bouge=0;canevas.setPointerCapture(e.pointerId)});
 canevas.addEventListener('pointermove',e=>{sx=e.clientX/innerWidth*2-1;sy=e.clientY/innerHeight*2-1;if(tire){bouge=Math.max(bouge,Math.abs(e.clientX-x0));if(choisi<0){but.a=borne(a0-(e.clientX-x0)*.0022,-1.5,1.5);neuf=true;planifier()}}
  else{canevas.style.cursor=toucher(e)!=null&&choisi<0?'pointer':'grab'}});
 canevas.addEventListener('pointercancel',()=>tire=0);
 const rayon=new T.Raycaster(),toucher=e=>{const b=canevas.getBoundingClientRect();rayon.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);const r=rayon.intersectObjects(cibles)[0];return r?r.object.userData.i:null};
 canevas.addEventListener('pointerup',e=>{if(bouge<8){const i=toucher(e);if(i!=null&&i!=choisi)choisir(i)}setTimeout(()=>tire=0,choisi<0?2500:0)});
 canevas.addEventListener('pointercancel',()=>tire=0);
 return{aller(i){neuf=true;planifier();choisi=i;tire=0;viser();if(i>=0&&!lots[i].verdict)lots[i].t0=(performance.now()-h0)/1000+.25},
  regarder(i){neuf=true;planifier();vise=i;if(choisi<0&&etroit)but.a=lots[i].a},
  juger(i,juste){const l=lots[i];if(l.verdict)return;neuf=true;l.verdict=juste?'coche':'croix';l.tv=(performance.now()-h0)/1000;l.o.g.visible=false;l.v[l.verdict].g.visible=true;planifier()},
  parler(i){lots.forEach((l,k)=>l.parle=k==i)}}}
