const paths = {
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z',
  crown: 'm3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z',
  shield: 'm12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z',
  bolt: 'm13 2-9 12h7l-1 8 10-13h-7l1-7Z',
  heart: 'M12 20S3 14.5 3 8.5a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1C21 14.5 12 20 12 20Z',
  leaf: 'M20 3C7 3 3 8 5 15s15 5 15-12ZM5 20l10-11',
  sword: 'm6 3 3 1 10 10-5 5L4 9 3 6l3-3Zm6 17 8-8m-3 6 4 4m-2-2 3-3',
  sound: 'M10 5 5 9H2v6h3l5 4V5Zm5 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  fire: 'M12 2c1 6 7 7 7 13a7 7 0 0 1-14 0c0-4 3-5 3-8 1 3 3 3 4-5Zm0 10c-4 4-3 7 0 7s4-3 0-7Z',
};
export const icon = (name, extra='') => `<svg ${extra} viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="${paths[name] || paths.star}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const PERK_ICONS = Object.freeze({reach:'sword', energy:'sound', heal:'heart', damage:'bolt', shield:'shield', score:'star'});
export const MEDALS = Object.freeze([
  {id:'guardian',name:'Guardia de la charca',description:'Derrota a Don Zumbón.',icon:'crown'},
  {id:'precision',name:'Pulso de acero',description:'8 golpes perfectos en una ronda.',icon:'bolt'},
  {id:'combo',name:'Racha de leyenda',description:'Encadena una racha de 25.',icon:'fire'},
  {id:'voice',name:'Voz de trueno',description:'Usa 3 supercroacs en una ronda.',icon:'sound'},
  {id:'untouched',name:'Ni una picadura',description:'Gana sin recibir daño.',icon:'shield'},
  {id:'veteran',name:'Rey del nenúfar',description:'Consigue 3 victorias.',icon:'leaf'},
]);
const KEY = 'charca:adventure:v3';
const count = n => Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
export function readProfile() {
  let value = {};
  try { value = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {}
  return {runs:count(value.runs),wins:count(value.wins),best:count(value.best),bestCombo:count(value.bestCombo),
    medals:Array.isArray(value.medals) ? value.medals.filter(id=>MEDALS.some(m=>m.id===id)) : []};
}
export function recordRun(result) {
  const profile = readProfile();
  const oldBest = profile.best;
  const victory = result.outcome === 'won';
  profile.runs++;
  if (victory) profile.wins++;
  profile.best = Math.max(profile.best,count(result.score));
  profile.bestCombo = Math.max(profile.bestCombo,count(result.combo));
  const earned = [victory && 'guardian', result.perfects>=8 && 'precision', result.combo>=25 && 'combo',
    result.superUses>=3 && 'voice', victory && result.damageTaken===0 && 'untouched', profile.wins>=3 && 'veteran'].filter(Boolean);
  const fresh = earned.filter(id=>!profile.medals.includes(id));
  profile.medals = [...new Set([...profile.medals,...earned])];
  try { localStorage.setItem(KEY,JSON.stringify(profile)); } catch {}
  return {profile, fresh:MEDALS.filter(m=>fresh.includes(m.id)), newBest:result.score>oldBest};
}
