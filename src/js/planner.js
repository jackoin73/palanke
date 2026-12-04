/* Palanké — constitution automatique des palanquées. */
/* ===== Génération automatique ===== */
function even(a,max){const k=Math.ceil(a.length/max),r=[];let i=0;for(let j=0;j<k;j++){const n=Math.ceil((a.length-i)/(k-j));r.push(a.slice(i,i+=n))}return r}
const split=(a,k)=>Array.from({length:k},(_,j)=>a.slice(Math.floor(j*a.length/k),Math.floor((j+1)*a.length/k)));
const newP=(t,g,m,pp,dp=45)=>({id:uid(),t,g:g?g.id:null,m:m.map(x=>x.id),pp,dp,gaz:21,hi:'',hs:'',pr:'',dr:'',pl:'',der:false});
// Profondeur max d'encadrement : exploration (III-16b) et enseignement (III-16a) ; autonomie selon aptitude et âge (A322-73).
const gMax=d=>{const c=C(d);return c.e>=4?60:c.e>=3||c.g?40:c.e>=2?20:6},eMax=d=>[0,6,20,40,60][C(d).e];
const aMax=(d,dt)=>{const a=age(d,dt);return Math.min(C(d).pa,a==null||a>=18?60:a>=17?40:20)};
// Profondeur la plus proche de celle du site que les prérogatives de la palanquée permettent d'atteindre.
function cap(p,s){const z=Math.min(+s.prof||60,60),k=kind(p),g=D(p.g),M=p.m.map(D).filter(Boolean);
 if(k=='BAP')return Math.min(6,z);if(k=='PA')return Math.min(z,...M.map(d=>aMax(d,s.date)));
 if(k=='ENS')return Math.min(z,g?eMax(g):z,...M.map(d=>Math.max(C(d).pe,FD[d.form]||0)));
 return Math.min(z,g?gMax(g):z,...M.map(d=>C(d).pe))}
function gen(s){const by=r=>Object.keys(s.parts).filter(id=>s.parts[id]==r&&D(id)&&!(s.dpS&&id==s.dp)).map(D),site=Math.min(+s.prof||60,60),P=[];
const sc=d=>C(d).e*10+C(d).g,isT=d=>C(d).e&&!d.form&&!d.fnx,isEnc=d=>C(d).g||C(d).e,amax=d=>aMax(d,s.date);
// Encadrants : d'abord ceux de l'activité, puis ceux de l'autre activité.
const take=(pools,f,best)=>{for(const pl of pools){const c=pl.filter(f).sort((a,b)=>best?sc(b)-sc(a):sc(a)-sc(b))[0];if(c){pl.splice(pl.indexOf(c),1);return c}}};
const ens=by('ENS'),tch=ens.filter(isT);let ex=by('PE');
// Formation : élèves groupés par formation ; au-delà de 40 m il faut un E4, à défaut un E3 forme jusqu'à 40 m (ex. formation N4).
const G={};ens.filter(d=>!isT(d)).forEach(d=>(G[d.form||(d.fnx?'NX':'')]??=[]).push(d));
for(const k in G)even(G[k],4).forEach(m=>{let pp=Math.min(site,FD[k]||Math.min(...m.map(x=>C(x).pe))),pools=[tch,ex],g=take(pools,e=>C(e).e>=reqEns(pp))||take(pools,e=>C(e).e,1);if(g)pp=Math.min(pp,eMax(g));P.push(newP('ENS',g,m,pp))});
// Exploration : un débutant = baptême (1 baptisé par enseignant).
ex.filter(d=>d.niv=='DEB').forEach(b=>{ex.splice(ex.indexOf(b),1);P.push(newP('PE',take([ex,tch],e=>C(e).e),[b],Math.min(6,site)))});
ex.push(...tch);
// Ceux qui iraient moins profond en autonomie qu'encadrés sont guidés (4 par guide, meilleurs guides sur les palanquées les plus profondes) ; les autres plongent en autonomie.
const need=ex.filter(d=>!isEnc(d)&&amax(d)<Math.min(site,C(d).pe)).sort((a,b)=>C(a).pe-C(b).pe),k=Math.ceil(need.length/4);
const gs=ex.filter(d=>!need.includes(d)&&isEnc(d)).sort((a,b)=>sc(b)-sc(a)).slice(0,k);let pa=ex.filter(d=>!need.includes(d)&&!gs.includes(d)).sort((a,b)=>amax(b)-amax(a));
const grp=(gs.length==k?split(need,k):even(need,4)).map(m=>({m,pp:Math.min(site,...m.map(x=>C(x).pe))})).sort((a,b)=>b.pp-a.pp);
grp.forEach((x,i)=>{const g=gs[i];P.push(newP('PE',g,x.m,g?Math.min(x.pp,gMax(g)):x.pp))});
// Un autonome isolé rejoint une palanquée guidée qui a de la place.
if(pa.length==1){const p=P.find(p=>p.t=='PE'&&p.g&&p.m.length<4&&!p.m.some(id=>D(id).niv=='DEB'));if(p){p.m.push(pa[0].id);pa=[]}}
for(let r=pa.length,i=0;r>0;){const n=r==4||r==2||r==1?Math.min(2,r):3,m=pa.slice(i,i+=n);r-=n;P.push(newP('PE',null,m,Math.min(site,...m.map(amax))))}
P.forEach(p=>{p.pp=cap(p,s);p.dp=+s.duree||45});
return P}
