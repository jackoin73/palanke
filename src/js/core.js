/* Palanké — utilitaires et état (stockage local). */
/* ===== utilitaires ===== */
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9),today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const fd=d=>d?d.split('-').reverse().join('/'):'';
const seg=(o,v,attr,dis=()=>0)=>`<div class="seg">${Object.entries(o).map(([k,l])=>`<button type="button" ${attr}="${k}" class="${k==(v??'')?'on':''}" ${dis(k)?'disabled':''}>${l}</button>`).join('')}</div>`;
// Version de test (/palanke/dev/) : données stockées à part pour ne jamais toucher à celles de la prod.
const ENV=/\/dev\//.test(location.pathname)?'dev':'prod',KEY=ENV=='dev'?'palq-dev':'palq';
if(ENV=='dev')document.documentElement.classList.add('dev');
let S=JSON.parse(localStorage.getItem(KEY)||'null')||{club:'',divers:[],sorties:[],cur:null};
function migrate(){S.divers.forEach(d=>{if(['E2','E3','E4'].includes(d.niv)){d.enc=d.niv;d.niv='N4'}const a=d.apt||[];delete d.apt;
 if(a.includes('E1')&&!d.enc)d.enc='E1';d.enc={E1:'INI',E2:'INI',E3:'MF1',E4:'MF2'}[d.enc]||d.enc||'';if(!encOk(d.niv,d.enc))d.enc='';
 d.nx={NX:'PN',NXC:'PNC'}[d.nx]||d.nx||'';d.ext??=a.filter(x=>(EXTRA[d.niv]||[]).includes(x));d.dn??='';d.form=d.form=='Nitrox conf.'?'':d.form;
 if(d.form=='Nitrox'){d.fnx=true;d.form=''}if(d.form&&!NEXT[d.niv]?.includes(d.form)&&!FD[d.form])d.form='';if(!nxOk(d.niv,d.nx))d.nx='PN';if(!fnxOk(d))d.fnx=false});S.sorties.forEach(s=>{for(const k in s.parts){const r=s.parts[k];if(r=='SUR'){if(k==s.dp){s.dpS=true;s.parts[k]='PE'}else delete s.parts[k]}else if(r!='ENS')s.parts[k]='PE'}
 s.duree??=45;(s.pals||[]).forEach(p=>{if(p.t!='ENS')p.t='PE'})})}
migrate();
const save=()=>localStorage.setItem(KEY,JSON.stringify(S));
let tab=S.divers.length?'sortie':'divers',sel=null,q='',flt='';
const D=id=>S.divers.find(x=>x.id==id),cur=()=>S.sorties.find(x=>x.id==S.cur),nm=d=>d?`${d.prenom} ${d.nom}`:'?';
const eL=d=>C(d).e?'E'+C(d).e:'',aptS=d=>{const c=C(d);return `PE-${c.pe}${c.pa?' / PA-'+c.pa:''}${d.nx?' / '+d.nx:''}${c.e?' / E'+c.e:c.g?' / GP':''}`};
const badge=d=>MF(d.enc)?`<span class="lv e">${d.enc}</span>`:`<span class="lv">${LVL[d.niv]}</span>${d.enc?` <span class="lv e">${eL(d)} ${PEDA[d.enc]}</span>`:''}`;
const tag=d=>`${badge(d)} <small>${(d.ext||[]).join(' ')} ${d.nx=='PNC'?'Nitrox conf.':d.nx?'Nitrox':''}${age(d)!=null&&age(d)<18?' · '+age(d)+' ans':''}${d.form||d.fnx?' · → '+[d.form,d.fnx&&'Nitrox'].filter(Boolean).join(', '):''}</small>`;
function render(){document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab==tab));const v={divers:vDivers,sortie:vSortie,pal:vPal,fiche:vFiche}[tab]();$('main').innerHTML=v[0];const b=$('.bar');b.hidden=!v[1];b.innerHTML=v[1]||''}

