import type {Game,Settings} from './model.js';
export const pad = (attempt:number) => String(attempt).padStart(2,'0');
export const assignmentId = (attempt:number) => 'ARC-2024017-'+pad(attempt);
export function virtualTime(game:Game) {
  if (game.epilogue==='done') return '2026.12.03 09:00';
  if (game.epilogue==='open'||game.terminal==='E01'||game.terminal==='E02') return '2026.12.03 08:57';
  if (game.terminal==='E06') return '2026.12.03 00:00';
  if (game.terminal==='E04') return '2026.12.02 16:58';
  if (game.released) return '2026.12.02 18:12';
  return '2026.12.02 '+(game.chapter===0?(game.read.assignment?'09:00':'08:57'):['','09:08','09:34','10:06','10:42','11:13','13:05','16:40','17:45'][game.chapter] ?? '17:45');
}
export function fill(text:string,state:Game) {
  const tokens:{[key:string]:string} = {companyName:state.settings.company,playerName:state.settings.player,
    attempt:pad(state.attempt),attemptNumber:String(state.attempt),previous:pad(state.attempt-1),failures:String(state.attempt-1),
    next:pad(state.attempt+1),previousSession:assignmentId(state.attempt-1),assignmentId:assignmentId(state.attempt)};
  return text.replaceAll('제0기록관리실','기록관리팀')
    .replace(/\{\{(\w+)\}\}/g,(match,key:string)=>tokens[key] ?? match);
}
export function normalizeText(value:string) {
  return value.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g,'').trim();
}
export function cleanSettings(settings:Settings) {
  const company = settings.company.trim(), player = settings.player.trim();
  return [company,player].every(value=>value.length>=1 && value.length<=60 && !/[\u0000-\u001f\u007f]/u.test(value)) ? {company,player} : undefined;
}
