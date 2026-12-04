// Charge les scripts navigateur (rules.js, planner.js) dans un contexte Node isolé.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
export function load({ divers, date = '2026-12-05', prof = 40, dp = '' }) {
  const ctx = { Math, Date, Object, JSON, String, Array, Set };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(`
    const today=()=> '${date}';
    const uid=()=>Math.random().toString(36).slice(2,9);
    const nm=d=>d?d.prenom+' '+d.nom:'?';
    var DIVERS=[];const D=id=>DIVERS.find(x=>x.id==id);`, ctx);
  for (const f of ['rules.js', 'planner.js']) vm.runInContext(readFileSync(new URL(`../../src/js/${f}`, import.meta.url), 'utf8'), ctx);
  vm.runInContext('globalThis.api={cap,kind,C,nxOk,fnxOk,age,canGuide,reqEns,roles,validate,vSort,gen,setDivers:d=>{DIVERS=d}}', ctx);
  const api = ctx.api;
  api.setDivers(divers);
  const sortie = { date, prof, dp, parts: {}, pals: [] };
  const by = n => divers.find(d => d.nom == n).id;
  // check(type, encadrant, membres, profondeur, %O2) -> liste des erreurs bloquantes
  api.errors = (t, g, m, pp, gaz = 21) => api.validate({ t, g: g && by(g), m: m.map(by), pp, dp: 45, gaz }, sortie).filter(v => v.e).map(v => v.t);
  api.sortie = sortie; api.by = by;
  return api;
}
let n = 0;
export const P = (nom, niv, o = {}) => ({ id: 'd' + n++, nom, prenom: '', niv, enc: '', ext: [], nx: '', form: '', fnx: false, dn: '1980-01-01', caci: '2030-01-01', ...o });
