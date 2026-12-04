/* Palanké — référentiel réglementaire et contrôles (fonctions pures, testées dans tests/). */
/* ===== Référentiel : Code du sport, art. A322-71 à A322-97 et annexes III-14 à III-17 (texte consolidé, arrêté du 17 octobre 2025) ===== */
const LVL={DEB:'Débutant',N1:'N1',N2:'N2',N3:'N3',N4:'N4 / GP',N5:'N5'};
// MF1 / MF2 remplacent le niveau de plongeur à l'affichage (ils sont au moins N4 / GP).
const LVLX={...LVL,MF1:'MF1',MF2:'MF2'},MF=k=>k=='MF1'||k=='MF2',lvlK=d=>MF(d.enc)?d.enc:d.niv;
const PE={DEB:6,N1:20,N2:40,N3:60,N4:60,N5:60},PA={DEB:0,N1:0,N2:20,N3:60,N4:60,N5:60};   // annexe III-14b
const EXTRA={N1:['PA12','PA20','PE40'],N2:['PA40','PE60']};                                // qualifications complémentaires FFESSM
const PEDA={'':'Aucune',INI:'Initiateur',MF1:'MF1',MF2:'MF2'};                             // annexe III-15b
// Nitrox confirmé (PN-C) : accessible à partir du N2 (conditions d'accès FFESSM) ; un N1 peut seulement être PN ou se former au PN.
const nxOk=(niv,nx)=>nx!='PNC'||!['DEB','N1'].includes(niv),fnxOk=d=>d.niv!='DEB'&&d.nx!='PNC'&&!(d.niv=='N1'&&d.nx=='PN');
const encOk=(niv,e)=>!e||(e=='INI'?niv!='DEB'&&niv!='N1':['N4','N5'].includes(niv));
const NEXT={DEB:['N1'],N1:['N2'],N2:['N3'],N3:['N4'],N4:[],N5:[]},FD={N1:20,N2:40,N3:60,N4:60,PA12:12,PA20:20,PE40:40,PA40:40,PE60:60};
// Activité de chaque participant : exploration (encadrée, autonome, baptême) ou formation ; le générateur choisit les encadrants selon leurs qualifications.
const ROLES={PE:'Exploration',ENS:'Formation'};
const TYPES={PE:'Exploration',ENS:'Formation'},KINDL={PE:'encadrée',PA:'autonome',BAP:'baptême',ENS:''},TYPEL={PE:'Exploration encadrée',PA:'Exploration autonome',BAP:'Baptême',ENS:'Formation'};
// e : niveau d'enseignant E1..E4 (Initiateur = E1, Initiateur + GP = E2, MF1 = E3, MF2 = E4) ; g : guide de palanquée (GP / P4)
function C(d){const x=d.ext||[],g=['N4','N5'].includes(d.niv)?1:0;return{pe:Math.max(PE[d.niv]||6,x.includes('PE60')?60:x.includes('PE40')?40:0),pa:Math.max(PA[d.niv]||0,x.includes('PA40')?40:x.includes('PA20')?20:x.includes('PA12')?12:0),g,e:{INI:g?2:1,MF1:3,MF2:4}[d.enc]||0}}
const age=(d,dt)=>{if(!d.dn)return d.min?15:null;const a=new Date(dt||today()),b=new Date(d.dn);return a.getFullYear()-b.getFullYear()-((a.getMonth()*100+a.getDate())<(b.getMonth()*100+b.getDate())?1:0)};
const ageAuto=z=>z<=20?16:z<=40?17:18;                                   // art. A322-73 et A322-89
const canGuide=(d,z)=>{const c=C(d);return z<=6?c.e>=1||c.g:z<=20?c.e>=2||c.g:z<=40?c.e>=3||c.g:c.e>=4};   // annexes III-16b / III-17c
const reqEns=(z,nx)=>Math.max(nx?2:1,z<=6?1:z<=20?2:z<=40?3:4);           // annexes III-16a / III-17b
const roles=d=>['PE','ENS'];
// Une palanquée d'exploration est autonome sans guide, un baptême si elle comprend un débutant, encadrée sinon.
const kind=p=>p.t=='ENS'?'ENS':!p.g?'PA':p.m.some(id=>D(id)?.niv=='DEB')?'BAP':'PE';
/* ===== Contrôle réglementaire ===== */
function validate(p,s){const t=kind(p),R=[],E=t=>R.push({e:1,t}),W=t=>R.push({e:0,t});
const z=+p.pp||0,g=D(p.g),M=p.m.map(D).filter(Boolean),n=M.length,o2=+p.gaz||21,nx=o2>21,all=[g,...M].filter(Boolean);
const extraOk=lim=>{if(n<=lim)return true;if(n>lim+1)return false;if(z>40&&!(nx&&t=='PE'))return false;return M.some(d=>C(d).g&&(!nx||t=='PE'||d.nx=='PNC'))};
const xt=lim=>`${lim} ${t=='BAP'?'baptisé':t=='ENS'?'élèves':'plongeurs'} max${z>40&&!(nx&&t=='PE')?' (pas de plongeur supplémentaire au-delà de 40 m)':' + 1 plongeur supplémentaire GP/N4'+(nx&&t!='PE'?' PN-C':'')}`;
if(!n)E('Aucun plongeur');
if(z>60)E('Air et nitrox : 60 m maximum (art. A322-76)');
if(t=='PE'){if(!g)E('Personne encadrant la palanquée requise');else if(!canGuide(g,z))E(`${nm(g)} ne peut pas encadrer à ${z} m (${z<=6?'E1 ou GP':z<=20?'E2 ou GP':z<=40?'E3 ou GP':'E4 uniquement'})`);
 if(!extraOk(4))E(xt(4));
 M.forEach(d=>{if(C(d).pe<z&&!(C(d).g&&n==5))E(`${nm(d)} : PE-${C(d).pe}, encadré limité à ${C(d).pe} m`)})}
if(t=='PA'){if(n==1)E('Autonomie : 2 plongeurs minimum');if(n>3)E('Autonomie : 3 plongeurs maximum (annexe III-16b)');
 M.forEach(d=>{const a=age(d,s.date);if(C(d).pa<z)E(`${nm(d)} : ${C(d).pa?'PA-'+C(d).pa+', autonome limité à '+C(d).pa+' m':'pas d\'aptitude PA'}${t=='ENS'?'':' (sans guide, la palanquée est autonome)'}`);
  if(a==null)W(`${nm(d)} : date de naissance inconnue (âge minimal en autonomie)`);else if(a<ageAuto(z))E(`${nm(d)} : ${a} ans, ${ageAuto(z)==18?'majeur':ageAuto(z)+' ans'} minimum en autonomie à ${z} m (art. A322-73)`)})}
if(t=='ENS'){const r=reqEns(z,nx);if(!g)E('Enseignant requis');else if(C(g).e<r)E(`${nm(g)} : E${r}${nx?' + PN-C':''} requis à ${z} m (${C(g).e?'il est E'+C(g).e:'pas enseignant'})`);
 if(!extraOk(4))E(xt(4));
 M.forEach(d=>{const l=Math.max(C(d).pe,FD[d.form]||0);if(l<z&&!(C(d).g&&n==5))E(`${nm(d)} : limité à ${l} m (${d.form?'formation '+d.form:'PE-'+C(d).pe})`)})}
if(t=='BAP'){if(!g)E('Enseignant requis');else if(C(g).e<(nx?2:1))E(`${nm(g)} : ${nx?'E2 + PN-C':'E1 minimum'} pour un baptême`);
 if(!extraOk(1))E(xt(1));M.filter(d=>!C(d).g).forEach(d=>d.niv!='DEB'&&W(`${nm(d)} n'est pas débutant`));if(z>6)E('Baptême : 6 m maximum')}
if(nx){const mod=Math.floor((160/o2-1)*10);if(z>mod)E(`Nitrox ${o2} % : ${mod} m max (PpO₂ 1,6 bar, art. A322-92)`);
 if(g&&g.nx!='PNC')E(`${nm(g)} : PN-C requis pour encadrer au nitrox`);
 M.forEach(d=>{if((t=='ENS'||t=='BAP')&&!C(d).g)return;if(!(d.nx=='PNC'||(d.nx=='PN'&&o2<=40)))E(`${nm(d)} : ${d.nx=='PN'?'PN limité à 40 % d\'O₂':'pas d\'aptitude nitrox'}`)})}
all.forEach(d=>{if(t=='BAP'&&d!=g)return;if(!d.caci)W(`${nm(d)} : CACI non renseigné`);else if(s.date&&d.caci<s.date)E(`${nm(d)} : CACI expiré`)});
if(!z)W('Profondeur prévue non renseignée');else if(z>(+s.prof||99))W(`Dépasse la profondeur max du site (${s.prof} m)`);
if(p.hi&&!p.hs&&p.dp&&s.date==today()){const[h,m]=p.hi.split(':'),t=new Date(),late=t.getHours()*60+t.getMinutes()-(+h*60+ +m+ +p.dp);if(late>5)E(`Sortie prévue dépassée de ${late} min !`)}
return R}
function vSort(s){const R=[],dp=D(s.dp),E=t=>R.push({e:1,t});
if(!dp)E('Aucun directeur de plongée');else{if(!s.parts[dp.id])E(`DP ${nm(dp)} absent de la liste des participants`);if(!(dp.niv=='N5'||C(dp).e>=3))E('DP : N5, MF1 ou MF2 requis (annexe III-15a)');
 if(s.pals.some(p=>['ENS','BAP'].includes(kind(p)))&&C(dp).e<3)E('Enseignement / baptême : DP MF1 minimum (annexe III-15a)');
 if(s.pals.some(p=>+p.gaz>21)&&dp.nx!='PNC')E('Plongée nitrox : DP PN-C requis (art. A322-72)')}
const used=new Set(s.pals.flatMap(p=>[p.g,...p.m]));const nf=Object.keys(s.parts).filter(id=>D(id)&&!(s.dpS&&id==s.dp)&&!used.has(id)).length;if(nf)R.push({e:0,t:`${nf} participant(s) non affecté(s)`});
return R}

