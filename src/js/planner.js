/* Palanké — constitution automatique des palanquées. */
/* ===== Génération automatique ===== */
function even(a,max){const k=Math.ceil(a.length/max),r=[];let i=0;for(let j=0;j<k;j++){const n=Math.ceil((a.length-i)/(k-j));r.push(a.slice(i,i+=n))}return r}
const newP=(t,g,m,pp)=>({id:uid(),t,g:g?g.id:null,m:m.map(x=>x.id),pp,dp:t=='BAP'?20:45,gaz:21,hi:'',hs:'',pr:'',dr:'',pl:'',der:false});
function gen(s){const by=r=>Object.keys(s.parts).filter(id=>s.parts[id]==r&&D(id)).map(D),site=Math.min(+s.prof||60,60),P=[];
let enc=by('ENC');const sc=d=>C(d).e*10+C(d).g;
const take=f=>{const c=enc.filter(f).sort((a,b)=>sc(a)-sc(b))[0];if(c)enc=enc.filter(x=>x!=c);return c};
const G={};by('ENS').forEach(d=>(G[d.form||'?']??=[]).push(d));
// Au-delà de 40 m il faut un E4 ; à défaut, un E3 forme jusqu'à 40 m (ex. formation N4).
for(const k in G)even(G[k],4).forEach(m=>{let pp=Math.min(site,FD[k]||Math.min(...m.map(x=>C(x).pe))),g=take(e=>C(e).e>=reqEns(pp));if(!g&&pp>40){pp=40;g=take(e=>C(e).e>=reqEns(pp))}P.push(newP('ENS',g,m,pp))});
by('BAP').forEach(b=>P.push(newP('BAP',take(e=>C(e).e>=1),[b],Math.min(6,site))));
const amax=d=>{const a=age(d,s.date);return Math.min(C(d).pa,a==null||a>=18?60:a>=17?40:20)};
let pa=by('PA').sort((a,b)=>amax(b)-amax(a)),pe=by('PE');if(pa.length==1){pe.push(pa[0]);pa=[]}
for(let r=pa.length,i=0;r>0;){const n=r==4||r==2?2:3,m=pa.slice(i,i+=n);r-=n;P.push(newP('PA',null,m,Math.min(site,...m.map(amax))))}
even(pe.sort((a,b)=>C(a).pe-C(b).pe),4).forEach(m=>{let pp=Math.min(site,...m.map(x=>C(x).pe)),g=take(e=>canGuide(e,pp));if(!g&&pp>40){pp=40;g=take(e=>canGuide(e,pp))}P.push(newP('PE',g,m,pp))});
return P}

