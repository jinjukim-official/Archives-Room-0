import {button,el,graphic,iconButton,panel,panelWithTools,rowList,table} from './ui.js';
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

const filters=new Map<Menu,{runId:string;chapter:number;term:string;chip:string}>();
export function collection(state:Game,menu:Menu,docs:Document[],selected:Document|undefined,open:(id:string)=>void,detail?:HTMLElement) {
  const list=el('div',{class:'record-items'});
  const input=el('input',{type:'search',placeholder:menu==='messages'?'대화 상대 또는 제목':'제목 또는 작성자',
    'aria-label':(collectionLabels[menu]??'자료')+' 필터'});
  const previous=filters.get(menu);
  if(previous?.runId===state.runId&&previous.chapter===state.chapter) input.value=previous.term;
  let activeChip=previous?.runId===state.runId&&previous.chapter===state.chapter?previous.chip:'전체';
  const chips=el('div',{class:'filter-chips','aria-label':'목록 필터'});
  const options=menu==='mail'?['전체','미열람','중요','첨부']:menu==='messages'?['전체','미열람','중요']:[];
  function remember() {filters.set(menu,{runId:state.runId,chapter:state.chapter,term:input.value,chip:activeChip});}
  for(const name of options) {
    const item=button(name,()=>{activeChip=name;remember();renderList();},'chip');
    chips.append(item);
  }
  function renderList() {
    const term=input.value.trim().toLocaleLowerCase('ko-KR');
    const filtered=docs.filter(doc=>fill([doc.title,doc.author,doc.ref].join(' '),state).toLocaleLowerCase('ko-KR').includes(term)&&
      (activeChip!=='미열람'||!state.read[doc.id]&&!state.replyDue?.[doc.id])&&(activeChip!=='중요'||state.marked.includes(doc.id))&&
      (activeChip!=='첨부'||!!doc.links?.length));
    for(const item of chips.children) item.setAttribute('aria-pressed',String(item.textContent===activeChip));
    list.replaceChildren(...filtered.map(doc=>{
      const title=fill(doc.title,state),author=fill(doc.author,state),unread=!state.read[doc.id]&&!state.replyDue?.[doc.id];
      return el('button',{type:'button',class:'record-row'+(unread?' unread':''),'aria-label':title,
        'aria-current':selected?.id===doc.id?'true':false,click:()=>open(doc.id)},
        menu==='messages'&&el('span',{class:'avatar','aria-hidden':'true'},author.slice(0,1)),
        el('span',{class:'record-summary'},el('strong',{},title),el('small',{},author+' · '+fill(doc.date,state))),
        el('span',{class:'unread-dot'+(unread?'':' is-read'),'aria-label':'미열람','aria-hidden':unread?'false':'true'}),
        menu==='mail'&&!!doc.links?.length&&el('span',{class:'mail-clip',title:'관련 자료'},graphic('clip')));
    }));
    if(!filtered.length) list.append(el('p',{class:'record-empty'},term?'일치하는 항목이 없습니다.':'열람할 항목이 생기면 여기에 표시됩니다.'));
  }
  input.addEventListener('input',()=>{
    remember();
    renderList();
  });
  renderList();
  const left=el('section',{class:'record-list','aria-label':collectionLabels[menu]??'자료 목록'},
    el('div',{class:'record-list-head'},
      el('header',{class:'panel-heading'},el('h2',{},collectionLabels[menu]??'자료 목록')),
      el('div',{class:'record-list-controls'},options.length>0&&chips,input)),list);
  const placeholder=menu==='messages'?'대화를 선택하면 여기에 열립니다.':menu==='mail'?'메일을 선택하면 여기에 본문이 열립니다.':'왼쪽에서 자료를 선택하세요.';
  return el('div',{class:'record-workspace '+(selected?'has-selection ':'')+'collection-'+menu},left,
    el('div',{class:'record-detail'},detail??panel('미리보기',el('p',{class:'muted'},placeholder))));
}

export function documentIndex(state:Game,docs:Document[],open:(id:string)=>void) {
  const source=(doc:Document)=>fill(doc.department??doc.author,state);
  const groups=['전체',...new Set(docs.map(source))];
  const list=el('div',{class:'document-index-results'});
  const selector=el('select',{'aria-label':'문서 출처'},...groups.map(group=>el('option',{value:group},group)));
  function update() {
    const matches=docs.filter(doc=>selector.value==='전체'||source(doc)===selector.value);
    list.replaceChildren(matches.length?table(['문서 번호','제목','작성자','일시','결재 상태'],matches.map(doc=>[
      el('span',{class:'mono'},fill(doc.ref??'—',state)),
      el('span',{class:'index-title'},!state.read[doc.id]&&el('span',{class:'unread-dot','aria-label':'미열람'}),
        button(fill(doc.title,state),()=>open(doc.id),'link')),
      fill(doc.author,state),el('time',{class:'mono'},fill(doc.date,state)),
      doc.ref?state.records[fill(doc.ref,state)]?.state??'—':'—',
    ])):el('p',{class:'muted'},'열람할 문서가 없습니다.'));
  }
  selector.addEventListener('change',update);
  update();
  return panelWithTools('보관 문서',[el('label',{},'출처 ',selector)],list);
}

export function chatTranscript(doc:Document,state:Game,links:(HTMLElement|null)[],send:(text:string)=>void,
  conversation?:{controls?:HTMLElement;outgoing?:string;response?:HTMLElement}) {
  const parts=(doc.bodyFor?.(state)??doc.body).split(/\n\s*\n/u).filter(Boolean);
  const reply=conversation?conversation.outgoing:state.chatReplies?.[doc.id];
  const waiting=!!state.replyDue?.[doc.id];
  const canReply=!!doc.replyPrompts?.length&&!state.read[doc.id]&&!reply;
  const history=el('div',{class:'chat-log','aria-label':'대화 내용',tabindex:0},
    el('p',{class:'chat-date mono'},fill(doc.date,state)),
    !conversation&&reply&&el('section',{class:'chat-entry outgoing'},el('span',{class:'chat-sender'},state.settings.player),el('div',{class:'chat-bubble'},reply)));
  if(conversation||!canReply&&!waiting) for(const part of parts) {
    if(doc.replyPrompts?.length&&part.startsWith('{{playerName}}\n')) continue;
    const [first='',...lines]=part.split('\n');
    const sent=lines.length>0&&first==='{{playerName}}';
    const system=lines.length>0&&/^(시스템|ARC SYSTEM)$/u.test(first);
    const cue=lines.length>0&&(sent||system||doc.author===first||doc.author.startsWith(first+' · ')||/^\[[\d. :~]+\]\s/u.test(first));
    history.append(el('section',{class:'chat-entry'+(sent?' outgoing':'')+(system?' system':'')},
      cue&&el('span',{class:'chat-sender'},fill(first,state)),
      el('div',{class:'chat-bubble'},fill(cue?lines.join('\n'):part,state))));
  }
  if(conversation&&reply) history.append(el('section',{class:'chat-entry outgoing'},el('span',{class:'chat-sender'},state.settings.player),el('div',{class:'chat-bubble'},reply)));
  if(conversation?.response) history.append(conversation.response);
  if((conversation||!canReply&&!waiting)&&links.some(Boolean)) history.append(el('section',{class:'chat-related'},el('h3',{},'관련 원문'),rowList(...links)));
  let controls:HTMLElement;
  if(canReply) {
    const input=el('input',{name:'reply','aria-label':'답장 입력',placeholder:'메시지 입력',maxlength:500,autocomplete:'off'});
    const submit=iconButton('send','보내기',undefined,{disabled:true});
    submit.classList.add('chat-send');
    input.addEventListener('input',()=>{submit.disabled=!input.value.trim();});
    const form=el('form',{class:'chat-compose',submit:event=>{
      event.preventDefault();
      const text=input.value.trim();
      if(text) send(text);
    }},input,submit);
    const suggestions=el('details',{class:'chat-examples'},el('summary',{},'예시 문구'));
    suggestions.append(el('div',{class:'chat-suggestions'},...(doc.replyPrompts??[]).map(prompt=>button(fill(prompt,state),()=>{
      input.value=fill(prompt,state);submit.disabled=false;suggestions.open=false;input.focus();
    },'secondary'))));
    controls=el('footer',{class:'chat-controls'},suggestions,form);
  } else {
    controls=el('footer',{class:'chat-controls chat-readonly',role:'status'},
      waiting?fill(doc.author,state)+'님의 답변을 기다리는 중…':reply?'메시지를 보냈습니다.':'읽기 전용 대화');
  }
  return el('div',{class:'chat-thread'},history,conversation?.controls??controls);
}
