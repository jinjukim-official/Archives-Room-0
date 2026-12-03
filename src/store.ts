import type {Game,Save} from './model.js';
import {cleanSettings} from './format.js';
import {newSave} from './engine.js';
import {auditId,roster} from './people.js';
export const storageKey = 'archive-zero.save';
type StoragePort = Pick<Storage,'getItem'|'setItem'|'removeItem'>;
function dictionary(value:unknown): value is {[key:string]:unknown} {
  return !!value && typeof value==='object' && !Array.isArray(value);
}
function stringArray(value:unknown):value is string[] { return Array.isArray(value) && value.every(item=>typeof item==='string'); }
function booleanMap(value:unknown) { return dictionary(value) && Object.values(value).every(item=>typeof item==='boolean'); }
function countMap(value:unknown,limit:number) {
  return dictionary(value) && Object.values(value).every(item=>Number.isSafeInteger(item) && Number(item)>0 && Number(item)<=limit);
}
const knownViews=['home','work','mail','messages','docs','people','approvals','access','queue','investigation','trash','origin','notes','exit','search','profile','alerts','ending'];
function validGame(value:unknown):value is Game {
  if (!dictionary(value) || !dictionary(value.settings) || typeof value.settings.company!=='string' || typeof value.settings.player!=='string') return false;
  if (!dictionary(value.people) || !dictionary(value.records) || !dictionary(value.policy) || !dictionary(value.view)) return false;
  const view=value.view;
  return !!cleanSettings({company:value.settings.company,player:value.settings.player}) && typeof value.runId==='string' &&
    Number.isSafeInteger(value.attempt) && Number(value.attempt)>=8 && Number.isInteger(value.chapter) && Number(value.chapter)>=0 && Number(value.chapter)<=8 &&
    typeof value.notes==='string' && value.notes.length<=8000 && typeof value.released==='boolean' &&
    knownViews.includes(String(view.menu)) && ['task','document','query'].every(key=>view[key]===undefined || typeof view[key]==='string') &&
    (view.returnToWork===undefined||typeof view.returnToWork==='boolean') &&
    countMap(value.read,Number.MAX_SAFE_INTEGER) && countMap(value.hints,3) && booleanMap(value.flags) &&
    dictionary(value.failures) && Object.values(value.failures).every(item=>typeof item==='string') &&
    [...roster,auditId,'EMP-2018031'].every(id=>Object.hasOwn(value.people as object,id)) &&
    Object.entries(value.people).every(([id,p])=>dictionary(p)&&p.id===id&&typeof p.name==='string'&&typeof p.number==='string'&&typeof p.team==='string'&&
      ['재직','삭제','사망','실종','충돌'].includes(String(p.status))&&typeof p.dependent==='boolean'&&typeof p.restored==='boolean'&&stringArray(p.history)) &&
    Object.entries(value.records).every(([id,r])=>dictionary(r)&&r.id===id&&['대기','확정','정정','보류','반려','충돌','폐기','재생성'].includes(String(r.state))) &&
    (value.policy.minimum===0||value.policy.minimum===1) && typeof value.policy.auto==='boolean' &&
    ['archive','personnel'].includes(String(value.policy.exit)) && typeof value.policy.requireZero==='boolean' &&
    ['done','marked','queue'].every(key=>stringArray(value[key])) &&
    (value.pins===undefined||stringArray(value.pins)) && Array.isArray(value.events) &&
    (value.seenWork===undefined||stringArray(value.seenWork)) &&
    (value.chatReplies===undefined||dictionary(value.chatReplies)&&Object.values(value.chatReplies).every(reply=>typeof reply==='string'&&reply.length<=500)) &&
    (value.replyDue===undefined||countMap(value.replyDue,Number.MAX_SAFE_INTEGER)) &&
    value.events.every(item=>dictionary(item)&&typeof item.type==='string'&&typeof item.target==='string'&&Number.isInteger(item.chapter)&&typeof item.at==='string') &&
    Array.isArray(value.archivedAttempts) && value.archivedAttempts.every(Number.isSafeInteger) &&
    (value.assignmentResets===undefined||Array.isArray(value.assignmentResets)&&value.assignmentResets.every(Number.isSafeInteger)) &&
    ['staff','read','delegate','closed'].includes(String(value.authority)) &&
    ['draft','isolated','conflict','deleted','disabled'].includes(String(value.candidate)) &&
    ['pending','regenerated','rejected','approved'].includes(String(value.report)) &&
    ['locked','open','done'].includes(String(value.epilogue)) &&
    (value.terminal===undefined || /^E0[1-7]$/.test(String(value.terminal)));
}
export function decode(raw:string):Save {
  const parsed:unknown=JSON.parse(raw);
  if (dictionary(parsed) && parsed.version===0 && dictionary(parsed.settings) &&
    typeof parsed.settings.company==='string' && typeof parsed.settings.player==='string') {
    const settings=cleanSettings({company:parsed.settings.company,player:parsed.settings.player});
    if (settings) return newSave(settings);
  }
  if (!dictionary(parsed) || parsed.version!==1 || !validGame(parsed.game) || !Array.isArray(parsed.checkpoints) ||
    !parsed.checkpoints.every(item=>dictionary(item) && typeof item.id==='string' && typeof item.label==='string' && validGame(item.game)) ||
    !Array.isArray(parsed.endings) || !parsed.endings.every(item=>dictionary(item) && /^E0[1-7]$/.test(String(item.id)) &&
      typeof item.runId==='string' && Number.isSafeInteger(item.attempt))) throw Error('저장 형식이 올바르지 않습니다.');
  return parsed as Save;
}
export function loadSave(storage:StoragePort):{save?:Save;error?:string} {
  try {
    const raw=storage.getItem(storageKey);
    if (raw) return {save:decode(raw)};
    const setup=storage.getItem('archive-zero.setup');
    if (setup) return {save:decode(JSON.stringify({version:0,settings:JSON.parse(setup)}))};
    return {};
  } catch { return {error:'저장 데이터를 읽을 수 없습니다. 브라우저의 저장 설정을 확인하거나 저장을 초기화해 주세요.'}; }
}
export function writeSave(storage:StoragePort,save:Save) {
  try {storage.setItem(storageKey,JSON.stringify(save));return '';}
  catch {return '자동 저장에 실패했습니다. 창을 닫기 전에 브라우저 저장 공간을 확인해 주세요.';}
}
