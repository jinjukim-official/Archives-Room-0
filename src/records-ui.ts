import {el,panel} from './ui.js';
import {fill} from './format.js';
import type {Document,Game,Menu} from './model.js';

export const collectionLabels:Partial<Record<Menu,string>>={
  mail:'받은 메일함',messages:'대화 목록',docs:'보관 문서',approvals:'결재 문서',
  people:'인사 자료',access:'출입 원문',queue:'복구 참고 자료',investigation:'사건 증거',
  trash:'삭제된 문서',origin:'원본 보관 문서',
};

export function isCollection(menu:Menu) {
  return menu==='messages'||menu==='mail'||menu==='docs'||menu==='investigation'||menu==='trash';
}

const filters=new Map<Menu,{runId:string;chapter:number;term:string}>();
export function collection(state:Game,menu:Menu,docs:Document[],selected:Document|undefined,open:(id:string)=>void,detail?:HTMLElement) {
  const list=el('div',{class:'record-items'});
  const input=el('input',{type:'search',placeholder:menu==='messages'?'대화 상대 또는 제목':'제목 또는 작성자',
    'aria-label':(collectionLabels[menu]??'자료')+' 필터'});
  const previous=filters.get(menu);
  if(previous?.runId===state.runId&&previous.chapter===state.chapter) input.value=previous.term;
  function renderList() {
    const term=input.value.trim().toLocaleLowerCase('ko-KR');
    const filtered=docs.filter(doc=>fill([doc.title,doc.author,doc.ref].join(' '),state).toLocaleLowerCase('ko-KR').includes(term));
    list.replaceChildren(...filtered.map(doc=>{
      const title=fill(doc.title,state),author=fill(doc.author,state),unread=!state.read[doc.id];
      return el('button',{type:'button',class:'record-row'+(unread?' unread':''),'aria-label':title,
        'aria-current':selected?.id===doc.id?'true':false,click:()=>open(doc.id)},
        menu==='messages'&&el('span',{class:'avatar','aria-hidden':'true'},author.slice(0,1)),
        el('span',{class:'record-summary'},el('strong',{},title),el('small',{},author+' · '+fill(doc.date,state))),
        unread&&el('span',{class:'unread-dot',title:'미열람','aria-label':'미열람'}));
    }));
    if(!filtered.length) list.append(el('p',{class:'record-empty'},term?'일치하는 항목이 없습니다.':'열람할 항목이 생기면 여기에 표시됩니다.'));
  }
  input.addEventListener('input',()=>{
    filters.set(menu,{runId:state.runId,chapter:state.chapter,term:input.value});
    renderList();
  });
  renderList();
  const left=el('section',{class:'record-list','aria-label':collectionLabels[menu]??'자료 목록'},
    el('div',{class:'record-list-head'},el('h2',{},collectionLabels[menu]??'자료 목록'),input),list);
  const placeholder=menu==='messages'?'대화를 선택하면 여기에 열립니다.':menu==='mail'?'메일을 선택하면 여기에 본문이 열립니다.':'왼쪽에서 자료를 선택하세요.';
  return el('div',{class:'record-workspace '+(selected?'has-selection ':'')+'collection-'+menu},left,
    el('div',{class:'record-detail'},detail??panel('미리보기',el('p',{class:'muted'},placeholder))));
}

export function chatTranscript(doc:Document,state:Game) {
  const parts=(doc.bodyFor?.(state)??doc.body).split(/\n\s*\n/u).filter(Boolean);
  return el('div',{class:'chat-log','aria-label':'대화 내용'},...parts.map(part=>{
    const [first='',...lines]=part.split('\n');
    const sent=lines.length>0&&first==='{{playerName}}';
    const system=lines.length>0&&/^(시스템|ARC SYSTEM)$/u.test(first);
    const cue=lines.length>0&&(sent||system||doc.author===first||doc.author.startsWith(first+' · ')||/^\[[\d. :~]+\]\s/u.test(first));
    return el('section',{class:'chat-entry'+(sent?' outgoing':'')+(system?' system':'')},
      cue&&el('span',{class:'chat-sender'},fill(first,state)),
      el('div',{class:'chat-bubble'},fill(cue?lines.join('\n'):part,state)));
  }));
}
