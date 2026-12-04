/* Palanké — constitution automatique des palanquées. */
/* ===== Génération automatique ===== */
function even(a,max){const k=Math.ceil(a.length/max),r=[];let i=0;for(let j=0;j<k;j++){const n=Math.ceil((a.length-i)/(k-j));r.push(a.slice(i,i+=n))}return r}
const split=(a,k)=>Array.from({length:k},(_,j)=>a.slice(Math.floor(j*a.length/k),Math.floor((j+1)*a.length/k)));
const newP=(t,g,m,pp)=>({id:uid(),t,g:g?g.id:null,m:m.map(x=>x.id),pp,dp:t=='BAP'?20:45,gaz:21,hi:'',hs:'',pr:'',dr:'',pl:'',der:false});
// Profondeur max d'encadrement : exploration (III-16b) et enseignement (III-16a).
const gMax=d=>{const c=C(d);return c.e>=4?60:c.e>=3||c.g?40:c.e>=2?20:6},eMax=d=>[0,6,20,40,60][C(d).e];
function gen(s){const by=r=>Object.keys(s.parts).filter(id=>s.parts[id]==r&&D(id)).map(D),site=Math.min(+s.prof||60,60),P=[];
const sc=d=>C(d).e*10+C(d).g,isT=d=>C(d).e&&!d.form&&!d.fnx;
// Encadrants : d'abord ceux inscrits sur l'activité, puis ceux des autres activités.
const take=(pools,f,best)=>{for(const pl of pools){const c=pl.filter(f).sort((a,b)=>best?sc(b)-sc(a):sc(a)-sc(b))[0];if(c){pl.splice(pl.indexOf(c),1);return c}}};
const ens=by('ENS'),tch=ens.filter(isT),bap=by('BAP'),btch=bap.filter(d=>d.niv!='DEB'&&C(d).e);let pe=by('PE');
// Formation : élèves groupés par formation ; au-delà de 40 m il faut un E4, à défaut un E3 forme jusqu'à 40 m (ex. formation N4).
const G={};ens.filter(d=>!isT(d)).forEach(d=>(G[d.form||(d.fnx?'NX':'')]??=[]).push(d));
for(const k in G)even(G[k],4).forEach(m=>{let pp=Math.min(site,FD[k]||Math.min(...m.map(x=>C(x).pe))),pools=[tch,btch,pe],g=take(pools,e=>C(e).e>=reqEns(pp))||take(pools,e=>C(e).e,1);if(g)pp=Math.min(pp,eMax(g));P.push(newP('ENS',g,m,pp))});
bap.filter(d=>!btch.includes(d)).forEach(b=>P.push(newP('BAP',take([btch,tch,pe],e=>C(e).e),[b],Math.min(6,site))));
pe.push(...tch,...btch);
const amax=d=>{const a=age(d,s.date);return Math.min(C(d).pa,a==null||a>=18?60:a>=17?40:20)};
let pa=by('PA').sort((a,b)=>amax(b)-amax(a));if(pa.length==1){pe.push(pa[0]);pa=[]}
for(let r=pa.length,i=0;r>0;){const n=r==4||r==2?2:3,m=pa.slice(i,i+=n);r-=n;P.push(newP('PA',null,m,Math.min(site,...m.map(amax))))}
// Exploration encadrée : une palanquée pour 5 plongeurs, guidée par les plus qualifiés ; les palanquées les plus profondes ont les meilleurs guides.
if(pe.length){const k=Math.ceil(pe.length/5),cand=pe.filter(d=>C(d).g||C(d).e).sort((a,b)=>sc(b)-sc(a)),gs=cand.slice(0,k),mem=pe.filter(d=>!gs.includes(d)).sort((a,b)=>C(a).pe-C(b).pe);
 const grp=(gs.length==k?split(mem,k):even(mem,4)).map(m=>({m,pp:Math.min(site,...m.map(x=>C(x).pe))})).sort((a,b)=>b.pp-a.pp);
 grp.forEach((x,i)=>{const g=gs[i];P.push(newP('PE',g,x.m,g?Math.min(x.pp,gMax(g)):x.pp))})}
return P}
