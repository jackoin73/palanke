/* Palanké — vues et interactions. */
/* ===== Plongeurs ===== */
function vDivers(){const L=S.divers.filter(d=>nm(d).toLowerCase().includes(q.toLowerCase())&&(!flt||lvlK(d)==flt||eL(d)==flt)).sort((a,b)=>a.nom.localeCompare(b.nom));
const F={'':'Tous',...LVLX,E1:'E1',E2:'E2'};
return [`<h2>Plongeurs <small>(${S.divers.length})</small></h2><div class="row" style="margin-bottom:12px"><input id="q" placeholder="Rechercher un nom…" value="${esc(q)}" style="max-width:300px">${seg(F,flt,'data-flt')}</div>
<div class="list">${L.map(d=>`<div class="li" data-act="edit" data-id="${d.id}" style="cursor:pointer"><span class="n">${esc(d.nom.toUpperCase())} ${esc(d.prenom)}</span>${tag(d)}<span class="sp"></span>${d.caci?`<small style="${d.caci<today()?'color:var(--err);font-weight:700':''}">CACI ${fd(d.caci)}</small>`:'<small>CACI ?</small>'}</div>`).join('')}</div>${L.length?'':'<p class="mut">Aucun plongeur.</p>'}`,
`<button class="pri" data-act="edit">+ Nouveau plongeur</button><span class="sp"></span>${S.divers.length?'':'<button data-act="demo">Données d\'exemple</button>'}<button data-act="export">Sauvegarder</button><button onclick="$('#imp').click()">Restaurer</button><input type="file" id="imp" accept=".json" hidden>`]}
let ed=null;
function edit(id){ed=JSON.parse(JSON.stringify(D(id)||{id:uid(),nom:'',prenom:'',niv:'N1',enc:'',ext:[],nx:'',form:'',fnx:false,dn:'',caci:'',tel:''}));ed._new=!id;drawEd()}
function drawEd(){const d=ed,fo=[...NEXT[d.niv],...(EXTRA[d.niv]||[]).filter(x=>!d.ext.includes(x))];let m=$('.modal');if(!m){m=document.createElement('div');m.className='modal';document.body.append(m)}
m.innerHTML=`<div class="sheet"><h3>${d._new?'Nouveau plongeur':esc(nm(d))}</h3>
<div class="fl"><div><label>Prénom</label><input data-e="prenom" value="${esc(d.prenom)}"></div><div><label>Nom</label><input data-e="nom" value="${esc(d.nom)}"></div></div>
<label>Niveau</label>${seg(LVLX,lvlK(d),'data-niv')}
${EXTRA[d.niv]?`<label>Qualifications complémentaires</label><div>${EXTRA[d.niv].map(x=>`<label class="chk"><input type="checkbox" data-ext="${x}" ${d.ext.includes(x)?'checked':''}>${x}</label>`).join('')}</div>`:''}
${d.niv!='DEB'&&d.niv!='N1'&&!MF(d.enc)?`<label>Qualification d'enseignant</label>${seg({'':'Aucune',INI:'Initiateur'},d.enc,'data-enc')} <small>${d.enc?'→ '+eL(d):''}</small>`:''}
${d.niv!='DEB'?`<label>Nitrox</label>${seg({'':'Non',PN:'PN (≤ 40 %)',PNC:'PN-C confirmé'},d.nx,'data-nx',k=>!nxOk(d.niv,k))}`:''}
${fo.length?`<label>En formation vers</label>${seg({'':'Rien',...Object.fromEntries(fo.map(k=>[k,k]))},d.form,'data-form')}`:''}
${fnxOk(d)?`<label class="chk"><input type="checkbox" data-e="fnx" ${d.fnx?'checked':''}>En formation ${d.nx=='PN'?'Nitrox confirmé':'Nitrox'}</label>`:''}
<div class="fl"><div><label>CACI valide jusqu'au</label><input type="date" data-e="caci" value="${d.caci||''}"></div><div><label>Téléphone</label><input type="tel" data-e="tel" value="${esc(d.tel)}"></div></div>
<div class="fl"><div><label>Date de naissance</label><input type="date" data-e="dn" value="${d.dn||''}"></div></div>
<div class="row" style="margin-top:18px">${d._new?'':`<button data-act="deldiv" style="color:var(--err);border-color:var(--err)">Supprimer</button>`}<span class="sp"></span><button data-act="close">Annuler</button><button class="ink" data-act="savediv">Enregistrer</button></div></div>`}

/* ===== Sortie ===== */
function vSortie(){const s=cur();
const strip=`<div class="tabs">${S.sorties.slice().sort((a,b)=>(a.date+a.n).localeCompare(b.date+b.n)).slice(-8).map(x=>`<button data-pick="${x.id}" class="${x.id==S.cur?'on':''}">${fd(x.date).slice(0,5)} · ${esc(x.site||'?')} · P${x.n}</button>`).join('')}<button data-act="newsortie">+ Nouvelle</button></div>`;
if(!s)return[`<h2>Sortie</h2>${strip}<p class="mut">Créez une sortie pour commencer.</p>`];
const dps=S.divers.filter(d=>s.parts[d.id]&&(d.niv=='N5'||C(d).e>=3));
const L=S.divers.filter(d=>nm(d).toLowerCase().includes(q.toLowerCase())).sort((a,b)=>(!!s.parts[b.id]-!!s.parts[a.id])||a.nom.localeCompare(b.nom));
const cnt=Object.keys(s.parts).length;
return [`<h2>Sortie</h2>${strip}<div class="sheet"><div class="fl">
<div><label>Club</label><input data-g="club" value="${esc(S.club)}"></div><div><label>Date</label><input type="date" data-s="date" value="${s.date}"></div>
<div><label>Site</label><input data-s="site" value="${esc(s.site)}"></div><div><label>Plongée n°</label><input type="number" data-s="n" value="${s.n}"></div>
<div><label>Profondeur max du site (m)</label><input type="number" inputmode="numeric" data-s="prof" value="${s.prof}"></div><div><label>Durée de référence (min)</label><input type="number" inputmode="numeric" data-s="duree" value="${s.duree??45}"></div><div><label>Bateau / lieu</label><input data-s="bateau" value="${esc(s.bateau)}"></div>
<div style="grid-column:span 2"><label>Moyens de secours</label><input data-s="secours" value="${esc(s.secours)}"></div></div>
<label>Directeur de plongée</label>${dps.length?seg(Object.fromEntries(dps.map(d=>[d.id,esc(nm(d))+' · '+(MF(d.enc)?d.enc:'N5')])),s.dp,'data-dp')+(s.dp?'<div style="margin-top:8px">'+seg({P:'Le DP plonge',S:'Le DP reste en surface'},s.dpS?'S':'P','data-dps')+'</div>':''):'<small>Aucun N5, MF1 ou MF2 parmi les participants.</small>'}</div>
<div class="row"><h3 class="sp">Participants <small>(${cnt})</small></h3><input id="q" placeholder="Rechercher…" value="${esc(q)}" style="max-width:260px"></div>
<div class="list">${L.map(d=>`<div class="li ${s.parts[d.id]?'':'off'}"><span class="n">${esc(nm(d))}</span>${tag(d)}<span class="sp"></span>${seg({'':'—',...Object.fromEntries(roles(d).map(r=>[r,ROLES[r]]))},s.parts[d.id],'data-role="'+d.id+'" data-r')}</div>`).join('')}</div>`,
`<span class="mut">${cnt} participant(s)</span><span class="sp"></span><button data-act="dupsortie">Plongée suivante</button><button data-act="delsortie">Supprimer</button><button class="pri" data-act="gen">Générer les palanquées →</button>`]}
const newS=()=>({id:uid(),date:today(),site:'',prof:40,duree:45,n:1,dp:'',bateau:'',secours:"O2, VHF, trousse de secours, plan d'évacuation",parts:{},pals:[]});

/* ===== Palanquées ===== */
function chip(id,p,isG){const d=D(id);if(!d)return'';return `<div class="chip ${isG?'g':''} ${sel==id?'sel':''}" data-act="sel" data-id="${id}"><span class="n">${isG?'★ ':''}${esc(nm(d))}</span>${tag(d)}${p&&!isG?`<button data-act="guide" data-id="${id}" title="Désigner ${p.t=='ENS'?'moniteur':'guide'}">★</button>`:''}</div>`}
function vPal(){const s=cur();if(!s)return['<h2>Palanquées</h2><p class="mut">Créez d\'abord une sortie.</p>'];
const used=new Set(s.pals.flatMap(p=>[p.g,...p.m])),pool=Object.keys(s.parts).filter(id=>D(id)&&!(s.dpS&&id==s.dp)&&!used.has(id));
const G=vSort(s),bad=s.pals.filter(p=>validate(p,s).some(v=>v.e)&&!p.der).length+G.filter(v=>v.e).length;
return [`<h2>Palanquées <small>${fd(s.date)} · ${esc(s.site)} · plongée ${s.n}</small></h2><div class="board"><div>
<div class="sheet ${sel?'drop':''}" data-act="pool"><h3>À placer <small>(${pool.length})</small></h3><small>${sel?'Touchez une palanquée, ou ici pour retirer.':'Glissez un plongeur vers sa palanquée (appui long sur écran tactile), ou touchez-le puis touchez la palanquée.'}</small>${pool.map(id=>chip(id)+`<div style="margin:-4px 0 6px 12px"><small>${ROLES[s.parts[id]]}</small></div>`).join('')}</div>
<div class="sheet"><h3>Sortie</h3>${G.map(v=>`<div class="msg ${v.e?'e':'w'}">${v.e?'✖':'!'} ${esc(v.t)}</div>`).join('')}${bad?'':`<div class="msg" style="color:var(--ok)">✔ Conforme</div>`}</div></div>
<div class="grid">${s.pals.map((p,i)=>card(p,i,s)).join('')}</div></div>`,
`<span class="mut">${s.pals.length} palanquée(s)</span>${bad?`<b style="color:var(--err)">✖ ${bad} point(s) bloquant(s)</b>`:'<b style="color:var(--ok)">✔ Conforme</b>'}<span class="sp"></span><button data-act="gen">Regénérer</button><button class="pri" data-act="addpal">+ Palanquée</button>`]}
function card(p,i,s){const k=kind(p),V=validate(p,s),er=V.filter(v=>v.e),st=er.length?(p.der?'der':'err'):'';
const inp=(k,l,t='number')=>`<div><label>${l}</label><input type="${t}" data-f="${k}" value="${esc(p[k])}" ${t=='number'?'inputmode="numeric"':''}></div>`;
const tm=(k,l)=>`<div><label>${l}</label><div class="tm"><input type="time" data-f="${k}" value="${p[k]}"><button data-act="now" data-k="${k}" title="Maintenant">⏱</button></div></div>`;
return `<div class="pal ${st} ${sel?'drop':''}" style="--t:var(--${k})" data-act="drop" data-pal="${p.id}">
<header><span class="no">P${i+1}</span>${seg(TYPES,p.t=='ENS'?'ENS':'PE','data-ty')}<small class="kd">${KINDL[k]}</small><span class="sp"></span><button class="ghost" data-act="delpal" title="Supprimer">✕</button></header><div class="bd">
<div data-gslot><label>${k=='ENS'?'Moniteur':k=='BAP'?'Enseignant':'Guide'}</label>${p.g?chip(p.g,p,1):k=='ENS'?`<div class="msg e">Aucun — glissez quelqu'un ici ou touchez ★</div>`:`<small>Aucun guide : palanquée autonome (glissez un guide ici ou touchez ★)</small>`}</div>
<label>${k=='ENS'?'Élèves':k=='BAP'?'Baptisé':'Plongeurs'}</label>${p.m.map(id=>chip(id,p)).join('')||'<small>vide</small>'}
<div class="pp">${inp('pp','Prof. prévue')}${inp('dp','Durée prévue')}${inp('gaz','O₂ %')}${tm('hi','Immersion')}${tm('hs','Sortie')}<div></div>${inp('pr','Prof. réelle')}${inp('dr','Durée réelle')}</div>${inp('pl','Paliers','text')}
<div style="margin-top:8px">${V.map(v=>`<div class="msg ${v.e?'e':'w'}">${v.e?'✖':'!'} ${esc(v.t)}</div>`).join('')}</div>
${er.length?`<label class="chk" style="color:var(--warn)"><input type="checkbox" data-f="der" ${p.der?'checked':''}>Dérogation DP — sous ma responsabilité</label>`:''}
<div style="height:18px"></div><span class="st" style="color:${st=='err'?'var(--err)':st?'var(--warn)':'var(--ok)'}">${st=='err'?'NON CONFORME':st?'DÉROGATION':'CONFORME'}</span></div></div>`}

/* ===== Fiche de sécurité ===== */
// Pages A4 paysage de taille fixe : 4 palanquées sur la 1re page (sous l'en-tête), 5 sur les suivantes (sans en-tête), 6 lignes par palanquée (encadrant + 4 + plongeur supplémentaire),
// toujours imprimées, avec palanquées vierges en fin de page : la fiche peut être imprimée avant la plongée et complétée à la main.
const NP1=4,NPN=5,NL=6,FCT={PE:'Guide',ENS:'Moniteur',BAP:'Enseignant'},MFCT={PA:'Autonome',BAP:'Baptisé',ENS:'Élève',PE:''};
function vFiche(){const s=cur();if(!s)return['<h2>Fiche de sécurité</h2><p class="mut">Aucune sortie.</p>'];const dp=D(s.dp);
const der=s.pals.flatMap((p,i)=>p.der?validate(p,s).filter(v=>v.e).map(v=>`P${i+1} : ${esc(v.t)}`):[]);
const tot=new Set(s.pals.flatMap(p=>[p.g,...p.m]).filter(Boolean)).size,np=1+Math.max(0,Math.ceil((s.pals.length-NP1)/NPN));
const first=pg=>pg?NP1+(pg-1)*NPN:0,count=pg=>pg?NPN:NP1;
const row=(d,f)=>d?`<td><b>${esc(d.nom.toUpperCase())}</b> ${esc(d.prenom)}</td><td>${LVLX[lvlK(d)]} · ${aptS(d)}</td><td>${f}</td>`:'<td></td><td></td><td></td>';
const block=(p,n)=>{const k=p&&kind(p),L=p?[p.g?[D(p.g),FCT[k]]:null,...p.m.map(id=>[D(id),MFCT[k]])].filter(Boolean):[];while(L.length<NL)L.push([null,'']);
 const v=(x,u='')=>p&&x!==''&&x!=null?esc(x)+u:'';
 return L.slice(0,Math.max(NL,L.length)).map((r,i)=>`<tr class="${i?'':'top'}">${i?'':`<td rowspan="${L.length}" class="pn"><b>P${n}</b><br><small>${p?TYPEL[k]:''}</small></td>`}${row(...r)}
${i?'':`<td rowspan="${L.length}">${p?(+p.gaz>21?'Nx '+p.gaz:'Air'):''}</td><td rowspan="${L.length}">${p?`${v(p.pp,' m')}<br>${v(p.dp,' min')}`:''}</td><td rowspan="${L.length}">${v(p?.hi)}</td><td rowspan="${L.length}">${v(p?.hs)}</td><td rowspan="${L.length}">${v(p?.pr,' m')}</td><td rowspan="${L.length}">${v(p?.dr,' min')}</td><td rowspan="${L.length}">${v(p?.pl)}</td><td rowspan="${L.length}"></td>`}</tr>`).join('')};
const head=pg=>`<div class="fh"><b class="ft">Fiche de sécurité — ${esc(S.club||'Club')}</b><span>Page ${pg}/${np}</span></div>
<table class="hd"><tr><td><b>Date :</b> ${fd(s.date)}</td><td><b>Site :</b> ${esc(s.site)}</td><td><b>Plongée n° :</b> ${esc(s.n)}</td><td><b>Prof. max du site :</b> ${esc(s.prof)} m</td><td><b>Durée de référence :</b> ${esc(s.duree??45)} min</td></tr>
<tr><td colspan="2"><b>Directeur de plongée :</b> ${dp?`${esc(dp.nom.toUpperCase()+' '+dp.prenom)} – ${LVLX[lvlK(dp)]}${s.dpS?' (surface)':''}`:''}</td><td colspan="3"><b>Bateau / lieu :</b> ${esc(s.bateau)}</td></tr><tr><td colspan="5"><b>Moyens de secours :</b> ${esc(s.secours)}</td></tr></table>`;
const th=`<colgroup><col style="width:17mm"><col style="width:52mm"><col style="width:50mm"><col style="width:19mm"><col style="width:12mm"><col style="width:16mm"><col style="width:16mm"><col style="width:16mm"><col style="width:15mm"><col style="width:15mm"><col style="width:30mm"><col style="width:13mm"></colgroup>
<tr><th>N°</th><th>Plongeur</th><th>Niveau · aptitudes</th><th>Fonction</th><th>Gaz</th><th>Prévu</th><th>Immersion</th><th>Sortie</th><th>Prof. réelle</th><th>Durée réelle</th><th>Paliers</th><th>Visa</th></tr>`;
const pages=Array.from({length:np},(_,pg)=>`<section class="page">${pg?'':head(1)}<table class="pt">${th}${Array.from({length:count(pg)},(_,i)=>block(s.pals[first(pg)+i],first(pg)+i+1)).join('')}</table>
<div class="ff">${pg==np-1?`<span><b>Total plongeurs :</b> ${tot} · <b>Palanquées :</b> ${s.pals.length}${pg?` — page ${pg+1}/${np}`:''}</span>${der.length?`<span class="der"><b>Dérogations du DP :</b> ${der.join(' · ')}</span>`:''}`:`<span>Fiche de sécurité — ${fd(s.date)} · ${esc(s.site)} — page ${pg+1}/${np}</span>`}<span><b>Signature du DP :</b></span></div></section>`).join('');
return [`<div id="fiche">${pages}</div>`,
`<span class="mut">${np} page(s) A4 paysage, ${NP1} palanquées sur la 1re page puis ${NPN} par page — imprimable avant la plongée, à compléter à la main</span><span class="sp"></span><button class="pri" onclick="print()">Imprimer / PDF</button>`]}

/* ===== Événements ===== */
const unassign=(s,id)=>s.pals.forEach(p=>{p.m=p.m.filter(x=>x!=id);if(p.g==id)p.g=null});
document.addEventListener('click',e=>{if(dragEnd)return;const t=e.target.closest('button,[data-act]');if(!t)return;const s=cur(),ds=t.dataset;
 if(ds.tab){tab=ds.tab;sel=null;q='';return render()}
 if(ds.niv){const k=ds.niv;if(MF(k)){ed.enc=k;if(!['N4','N5'].includes(ed.niv))ed.niv='N4'}else{ed.niv=k;if(MF(ed.enc))ed.enc=''}ed.ext=ed.ext.filter(x=>(EXTRA[ed.niv]||[]).includes(x));if(!encOk(ed.niv,ed.enc))ed.enc='';if(ed.form&&!NEXT[ed.niv].includes(ed.form)&&!(EXTRA[ed.niv]||[]).includes(ed.form))ed.form='';if(ed.niv=='DEB')ed.nx='';if(!nxOk(ed.niv,ed.nx))ed.nx='PN';if(!fnxOk(ed))ed.fnx=false;return drawEd()}
 if('enc'in ds){ed.enc=ds.enc;return drawEd()}if('nx'in ds){ed.nx=ds.nx;if(!fnxOk(ed))ed.fnx=false;return drawEd()}if('form'in ds){ed.form=ds.form;return drawEd()}
 if('flt'in ds){flt=ds.flt;return render()}
 if(ds.pick){S.cur=ds.pick;sel=null}else if(ds.dp){s.dp=ds.dp}else if(ds.dps){s.dpS=ds.dps=='S';if(s.dpS)unassign(s,s.dp)}
 else if('r'in ds){const id=ds.role;if(ds.r)s.parts[id]=ds.r;else{delete s.parts[id];unassign(s,id);if(s.dp==id)s.dp=''}}
 else if(ds.ty){const p=s.pals.find(x=>x.id==t.closest('[data-pal]').dataset.pal);p.t=ds.ty}
 else{if(t.matches('input,label')||(e.target.closest('input,label')&&!e.target.closest('button')))return;
 const id=ds.id,pc=t.closest('[data-pal]'),p=pc&&s?.pals.find(x=>x.id==pc.dataset.pal);
 switch(ds.act){
 case'edit':return edit(id);
 case'close':ed=null;return $('.modal').remove();
 case'savediv':{if(!ed.nom.trim()&&!ed.prenom.trim())return alert('Nom requis');const n=ed._new;delete ed._new;const i=S.divers.findIndex(x=>x.id==ed.id);i<0?S.divers.push(ed):S.divers[i]=ed;
  S.sorties.forEach(x=>{if(x.parts[ed.id]&&!roles(ed).includes(x.parts[ed.id]))x.parts[ed.id]=roles(ed)[0]});ed=null;$('.modal').remove();break}
 case'deldiv':if(!confirm('Supprimer ce plongeur ?'))return;S.divers=S.divers.filter(x=>x.id!=ed.id);S.sorties.forEach(x=>{delete x.parts[ed.id];unassign(x,ed.id)});ed=null;$('.modal').remove();break;
 case'export':{const b=new Blob([JSON.stringify(S)],{type:'application/json'}),l=document.createElement('a');l.href=URL.createObjectURL(b);l.download=`palanke-${today()}.json`;l.click();return}
 case'demo':demo();break;
 case'newsortie':{const n=newS();S.sorties.push(n);S.cur=n.id;break}
 case'dupsortie':{const n=JSON.parse(JSON.stringify(s));n.id=uid();n.n=+s.n+1;n.pals.forEach(p=>{p.id=uid();Object.assign(p,{hi:'',hs:'',pr:'',dr:'',pl:'',der:false})});S.sorties.push(n);S.cur=n.id;break}
 case'delsortie':if(!confirm('Supprimer cette sortie ?'))return;S.sorties=S.sorties.filter(x=>x!=s);S.cur=S.sorties.at(-1)?.id||null;break;
 case'gen':if(s.pals.length&&!confirm('Remplacer les palanquées existantes ?'))return;s.pals=gen(s);tab='pal';sel=null;break;
 case'addpal':s.pals.push(newP('PE',null,[],Math.min(+s.prof||60,60),+s.duree||45));break;
 case'delpal':if((p.m.length||p.g)&&!confirm('Supprimer cette palanquée ?'))return;s.pals=s.pals.filter(x=>x!=p);break;
 case'sel':e.stopPropagation();sel=sel==id?null:id;return render();
 case'guide':p.m=p.m.filter(x=>x!=id);if(p.g)p.m.push(p.g);p.g=id;sel=null;break;
 case'drop':if(!sel)return;unassign(s,sel);p.m.push(sel);sel=null;break;
 case'pool':if(!sel)return;unassign(s,sel);sel=null;break;
 case'now':{const d=new Date();p[ds.k]=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');break}
 default:return}}
 save();render()});
document.addEventListener('change',e=>{const t=e.target,s=cur(),ds=t.dataset;
 if(t.id=='imp'){const r=new FileReader();r.onload=()=>{try{const x=JSON.parse(r.result);if(!x.divers)throw 0;if(confirm('Remplacer toutes les données par ce fichier ?')){S=x;migrate();save();tab='sortie';render()}}catch{alert('Fichier invalide')}};return r.readAsText(t.files[0])}
 if(ds.e){ed[ds.e]=t.type=='checkbox'?t.checked:t.value;return}if(ds.ext){ed.ext=t.checked?[...ed.ext,ds.ext]:ed.ext.filter(x=>x!=ds.ext);if(ed.form==ds.ext)ed.form='';return drawEd()}
 if(ds.g)S[ds.g]=t.value;else if(ds.s){if(ds.s=='prof'||ds.s=='duree')applyRef(s,ds.s,t.value);else s[ds.s]=t.value}
 else if(ds.f){const p=s.pals.find(x=>x.id==t.closest('[data-pal]').dataset.pal);p[ds.f]=t.type=='checkbox'?t.checked:t.value}else return;save();render()});
document.addEventListener('input',e=>{if(e.target.id!='q')return;q=e.target.value;render();const i=$('#q');i.focus();i.setSelectionRange(q.length,q.length)});
/* ===== Glisser-déposer des plongeurs (souris : déplacer ; tactile : appui long puis glisser) ===== */
let dg=null,dragEnd=0;   // dragEnd : ignore le clic émis juste après un dépôt
const dropAt=(x,y)=>{const el=document.elementFromPoint(x,y);return el&&(el.closest('[data-gslot]')||el.closest('[data-pal],[data-act="pool"]'))};
function dgStart(){const r=dg.src.getBoundingClientRect(),g=dg.src.cloneNode(true);dg.on=1;dg.dx=dg.x-r.left;dg.dy=dg.y-r.top;
 g.classList.add('ghost');g.style.width=r.width+'px';document.body.append(g);dg.g=g;dg.src.classList.add('dragged');document.body.classList.add('dragging');navigator.vibrate?.(15);dgMove(dg.x,dg.y);dgScroll()}
function dgMove(x,y){dg.x=x;dg.y=y;dg.g.style.transform=`translate(${x-dg.dx}px,${y-dg.dy}px)`;const t=dropAt(x,y);if(t!=dg.t){dg.t?.classList.remove('over');t?.classList.add('over');dg.t=t}}
function dgScroll(){if(!dg?.on)return;const h=innerHeight,v=dg.y<90?-Math.min(30,(90-dg.y)/2+6):dg.y>h-160?Math.min(30,(dg.y-h+160)/2+6):0;if(v)scrollBy(0,v);requestAnimationFrame(dgScroll)}
function dgEnd(ok){if(!dg)return;clearTimeout(dg.tm);const d=dg;dg=null;if(!d.on)return;dragEnd=1;setTimeout(()=>dragEnd=0);d.g.remove();d.t?.classList.remove('over');d.src.classList.remove('dragged');document.body.classList.remove('dragging');
 const s=cur(),t=ok&&d.t;if(!t||!s)return;unassign(s,d.id);sel=null;
 if(t.matches('[data-act="pool"]'));else{const p=s.pals.find(x=>x.id==t.closest('[data-pal]').dataset.pal);if(t.matches('[data-gslot]')){if(p.g)p.m.push(p.g);p.g=d.id}else p.m.push(d.id)}
 save();render()}
document.addEventListener('pointerdown',e=>{const c=e.target.closest('.chip[data-id]');if(!c||e.button>0||e.target.closest('button'))return;
 dg={id:c.dataset.id,src:c,x:e.clientX,y:e.clientY,touch:e.pointerType!='mouse'};if(dg.touch)dg.tm=setTimeout(()=>dg&&dgStart(),350)});
document.addEventListener('pointermove',e=>{if(!dg)return;if(dg.on)return dgMove(e.clientX,e.clientY);
 if(Math.hypot(e.clientX-dg.x,e.clientY-dg.y)>8){if(dg.touch)dgEnd();else dgStart()}});
document.addEventListener('pointerup',()=>dgEnd(1));document.addEventListener('pointercancel',()=>dgEnd());
document.addEventListener('touchmove',e=>{if(dg?.on)e.preventDefault()},{passive:false});
document.addEventListener('contextmenu',e=>{if(dg)e.preventDefault()});
// Profondeur du site et durée de référence : appliquées aux palanquées qui avaient la valeur précédente (pas à celles modifiées à la main).
function applyRef(s,k,v){if(k=='duree'){const o=+s.duree||45;s.duree=+v||45;s.pals.forEach(p=>{if(+p.dp==o)p.dp=s.duree})}
 else{const o=s.pals.map(p=>cap(p,s));s.prof=+v||0;s.pals.forEach((p,i)=>{if(+p.pp==o[i])p.pp=cap(p,s)})}}
function demo(){fetch('examples/plongeurs-exemple.json').then(r=>r.json()).then(x=>{S=x;migrate();save();render()}).catch(()=>alert('Fichier d\'exemple introuvable : utilisez « Restaurer ».'))}
if('serviceWorker'in navigator&&location.protocol=='https:')navigator.serviceWorker.register('sw.js');
render();
