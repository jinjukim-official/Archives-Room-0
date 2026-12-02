import type {Answers,Document,Event,Field,Game,Menu,Save,Task,View} from './model.js';
import {createEngine,fieldChoices,newSave} from './engine.js';
import {fill,virtualTime,cleanSettings} from './format.js';
import {loadSave,storageKey,writeSave} from './store.js';
import {button,confirmAction,el,iconButton,identityForm,menus,panel,setupScreen,table} from './ui.js';
import {chapters} from './catalog.js';
import {playerId,auditId,roster,seoId,victims} from './people.js';
import {endingDetails,endingName} from './endings.js';
import {chatTranscript,collection,collectionLabels,isCollection} from './records-ui.js';

const app=document.querySelector('#app')!;
const engine=createEngine(chapters);
let saved:Save|undefined;
let storageError='';
let startScreen=false;
let message='';
let invalid=false;
let supportTaskId:string|undefined;
let storage:Storage|undefined;
const drafts=new Map<string,Answers>();
try {
  storage=window.localStorage;
  const result=loadSave(storage);
  saved=result.save;
  storageError=result.error??'';
} catch {storageError='브라우저 저장소에 접근할 수 없습니다. 이 창을 닫으면 진행 상황이 저장되지 않습니다.';}
if (saved) saved=engine.dispatch(saved,{type:'resume'}).save;

function persist() {
  if (saved && storage) storageError=writeSave(storage,saved);
}
function dispatch(event:Event) {
  if (!saved) return;
  const result=engine.dispatch(saved,event);
  saved=result.save;
  message=result.message;
  invalid=!result.ok;
  if(event.type==='view'&&event.view.task) supportTaskId=event.view.task;
  if(event.type==='restore'||event.type==='advance'||event.type==='repeat') supportTaskId=undefined;
  if (event.type==='restore' || event.type==='advance' || event.type==='repeat') drafts.clear();
  if (event.type==='task' && result.ok) drafts.delete(event.id);
  persist();
  render();
  if (!['hint','mark','note'].includes(event.type)) {
    document.querySelector<HTMLElement>(event.type==='task'&&invalid?'[role=alert]':'#main')?.focus();
  }
  if (['view','read','advance','restore','repeat'].includes(event.type)) window.scrollTo(0,0);
}
function go(menu:View['menu'],extra:Partial<View>={}) {dispatch({type:'view',view:{menu,...extra}});}
function docLink(state:Game,id:string,label?:string) {
  const doc=engine.docById.get(id);
  if (!doc || !engine.canRead(state,doc)) return null;
  return button(label??fill(doc.title,state),()=>dispatch({type:'read',id}),'link');
}
function taskLink(state:Game,task:Task) {
  return button(fill(task.title,state),()=>go(task.menu,{task:task.id}),'link');
}
function dateLabel(state:Game,doc:Document) {return fill(doc.date,state);}
function accessPanel(state:Game,docs:Document[]) {
  const rows=docs.flatMap(doc=>{
    const date=doc.date.slice(0,10);
    return doc.body.split('\n').flatMap(line=>{
      const [,time,entry]=line.match(/^(\d{2}:\d{2})\s+(.+)$/u)??[];
      return time?[[date+' '+time,entry,docLink(state,doc.id,'관제 원문')]]:[];
    });
  });
  return panel('출입 타임라인',rows.length?table(['통과 일시','출입기록','출처'],rows):el('p',{class:'muted'},'열람할 통행 기록이 없습니다.'));
}
function recordsTable(state:Game,docs:Document[],kind:Menu|'search') {
  const actor=kind==='mail'?'발신':kind==='messages'?'보낸 사람':'작성 부서';
  if (!docs.length) return el('p',{class:'muted'},kind==='search'?'일치하는 자료가 없습니다. 날짜, 원본 ID, 사건 번호 또는 짧은 제목을 입력하거나 업무 링크에서 원문을 확인하세요.':'현재 열람 가능한 항목이 없습니다.');
  return table([kind==='mail'?'제목':'자료명',actor,'일시','상태'],docs.map(doc=>[
    docLink(state,doc.id),fill(doc.author,state),dateLabel(state,doc),
    el('span',{class:'status'},state.read[doc.id]?'열람':'미열람'),
  ]));
}
function viewDoc(state:Game,doc:Document) {
  const links=(doc.links??[]).map(id=>docLink(state,id)).filter(Boolean);
  const versions=(state.flags.rules_verified?[]:doc.versions??[]).map(id=>docLink(state,id)).filter(Boolean);
  const count=state.read[doc.id]??0;
  const activeTask=state.view.task?engine.taskById.get(state.view.task):undefined;
  const marked=state.marked.includes(doc.id);
  const markButton=iconButton('bookmark',marked?'중요 표시 해제':'중요 표시',()=>dispatch({type:'mark',id:doc.id}));
  markButton.setAttribute('aria-pressed',String(marked));
  const fields=[
    [doc.menu==='mail'?'발신':'작성',doc.author],['일시',doc.date],['수신',doc.to],['문서 번호',doc.ref],
    ['소장 출처',doc.source],['결재 상태',doc.ref?state.records[fill(doc.ref,state)]?.state:undefined],
  ];
  return panel(fill(doc.title,state),
    el('div',{class:'actions'},iconButton('back','목록으로',()=>go(state.view.menu,{query:state.view.query}),{visibleLabel:true}),
      activeTask&&button('업무로 돌아가기',()=>go(activeTask.menu,{task:activeTask.id})),count>0&&markButton),
    el('dl',{class:'meta'},...fields.flatMap(([label,value])=>value?[el('dt',{},String(label)),el('dd',{},fill(value,state))]:[])),
    doc.menu==='mail'&&el('details',{},el('summary',{},'메일 헤더'),el('div',{class:'paper'},fill('처리 시스템  '+(doc.department??'사내 메일')+'\n수신 시각  '+doc.date+'\n재발송  '+(doc.id==='assignment'?'{{failures}}':'0')+'회',state))),
    doc.menu==='messages'?chatTranscript(doc,state):
      el('div',{class:'paper '+(doc.menu==='mail'?'mail-body':'document-body')},fill(doc.bodyFor?.(state)??doc.body,state)),
    doc.id==='assignment'&&el('div',{class:'notice'},
      el('p',{},'신규 부서 문서함은 왼쪽 메뉴의 기록보관소입니다.'),
      state.read['han-first']
        ? button('기록보관소 열기',()=>go('docs'),'link')
        : el('p',{},'첨부 수칙을 열려면 아래에서 내 부서 및 인사 발령을 조회한 뒤 한서윤 대리의 회신을 확인하세요.')),
    links.length>0 && el('div',{class:'stack'},el('h3',{},doc.menu==='mail'?'첨부 및 관련 원문':'관련 원문'),...links),
    versions.length>0 && el('div',{class:'stack'},el('h3',{},'열람 가능한 개정판'),...versions),
    count===3&&doc.id==='rules7'&&el('p',{class:'notice'},'열람 안내  네 번째 열람 시에는 발견될 수 있습니다. 열람하지 마십시오.'));
}
function renderField(state:Game,field:Field,draft:Answers) {
  const container=el('fieldset',{},el('legend',{},fill(field.label,state)+(field.optional?' (선택)':'')));
  const choices=fieldChoices(field,state);
  if (field.kind==='text') {
    container.append(el('input',{name:field.id,'aria-label':fill(field.label,state),value:String(draft[field.id]??''),maxlength:80,input:event=>{
      draft[field.id]=(event.target as HTMLInputElement).value;
    }}));
  } else if (field.kind==='order') {
    const rows=el('ol',{'aria-label':fill(field.label,state)});
    const initial=choices.map(choice=>choice.id);
    const order=Array.isArray(draft[field.id])?draft[field.id] as string[]:[...initial];
    draft[field.id]=order;
    function move(from:number,to:number,direction:string) {
      [order[from],order[to]]=[order[to],order[from]];
      redraw();
      rows.children[to]?.querySelector<HTMLButtonElement>('[data-direction="'+direction+'"]:not(:disabled)')?.focus();
    }
    function redraw() {
      rows.replaceChildren(...order.map((id,i)=>{
        const label=fill(choices.find(choice=>choice.id===id)!.label,state);
        const up=iconButton('up','위로',()=>move(i,i-1,'up'),{disabled:i===0});
        const down=iconButton('down','아래로',()=>move(i,i+1,'down'),{disabled:i===order.length-1});
        up.setAttribute('aria-label',label+' 위로'); up.dataset.direction='up';
        down.setAttribute('aria-label',label+' 아래로'); down.dataset.direction='down';
        return el('li',{class:'order','data-option':id},el('span',{},(i+1)+'. '+label),el('div',{class:'actions'},up,down));
      }));
    }
    redraw();container.append(rows);
  } else {
    for (const option of choices) {
      const label=fill(option.label,state);
      const checked=field.kind==='single'?draft[field.id]===option.id:(draft[field.id]??[]).includes(option.id);
      container.append(el('label',{class:'option'},el('input',{name:field.id,type:field.kind==='single'?'radio':'checkbox',value:option.id,checked,change:event=>{
        const input=event.target as HTMLInputElement;
        if (field.kind==='single') draft[field.id]=option.id;
        else {
          const selected=Array.isArray(draft[field.id])?draft[field.id] as string[]:[];
          draft[field.id]=input.checked?[...selected,option.id]:selected.filter(id=>id!==option.id);
        }
      }}),el('span',{},label)));
    }
  }
  return container;
}
function status(state:Game,task:Task) {
  if (state.done.includes(task.id)) return '완료';
  if (state.failures[task.id]) return '정정 필요';
  const missing=engine.remaining(state,task).length;
  return missing===0?'처리 가능':missing===engine.taskDocuments(state,task).length?'대기':'진행 중';
}
function viewTask(state:Game,task:Task) {
  const completed=state.done.includes(task.id);
  const missing=engine.remaining(state,task);
  const draft=drafts.get(task.id)??{};
  drafts.set(task.id,draft);
  const requiredDocs=engine.taskDocuments(state,task);
  const attachments=requiredDocs.filter(id=>{
    const doc=engine.docById.get(id);
    return doc&&engine.canRead(state,doc);
  });
  const submit=()=>{
    const action=()=>dispatch({type:'task',id:task.id,answers:draft});
    if (task.confirm) confirmAction(fill(task.title,state),fill(task.confirm,state),action);
    else action();
  };
  const proof=attachments.length>0 && el('section',{},el('h3',{},'필수 참고 자료'),table(['원문','확인'],attachments.map(id=>[docLink(state,id),state.read[id]?'열람 완료':'미열람'])));
  const form=el('form',{class:'stack',submit:event=>{event.preventDefault();submit();}},
    ...(task.fields??[]).map(field=>renderField(state,field,draft)),
    missing.length>0&&el('p',{class:'muted'},'미열람 원문 '+missing.length+'건을 확인하면 제출할 수 있습니다.'),
    el('div',{class:'actions'},el('button',{class:'primary',disabled:missing.length>0,type:'submit'},task.actionLabel??'업무 제출')));
  return panel(fill(task.title,state),
    el('span',{class:'status'},status(state,task)),el('div',{class:'paper'},fill(task.text,state)),
    task.review&&el('p',{class:'muted'},fill(task.review,state)),
    state.failures[task.id]&&el('p',{class:'error'},fill(state.failures[task.id],state)),
    proof,completed?el('p',{class:'notice'},'이 업무의 처리가 완료되었습니다.'):form);
}
function supportPanel(state:Game) {
  const tasks=engine.activeTasks(state).filter(task=>!state.done.includes(task.id));
  const preferred=supportTaskId??state.view.task;
  const task=tasks.find(item=>item.id===preferred)??tasks.find(item=>item.required!==false)??tasks[0];
  const aside=el('aside',{class:'support','aria-label':'업무 지원'});
  if(!task) {
    aside.append(panel('업무 지원',el('p',{class:'muted'},state.terminal?'이 세션의 예정 업무가 끝났습니다.':'현재 예정 업무를 처리했습니다.'),
      advanceButton(state)));
    return aside;
  }
  const chooser=el('select',{'aria-label':'지원할 업무',change:event=>{
    supportTaskId=(event.target as HTMLSelectElement).value;
    render();
    document.querySelector<HTMLElement>('.support select')?.focus();
  }},...tasks.map(item=>el('option',{value:item.id,selected:item.id===task.id},fill(item.title,state))));
  const level=state.hints[task.id]??0;
  const hintButton=level<3&&button((level+1)+'단계 힌트 보기',()=>{
    dispatch({type:'hint',id:task.id});
    document.querySelector<HTMLElement>('[data-next-hint]')?.focus();
  });
  if(hintButton) hintButton.dataset.nextHint='true';
  aside.append(panel('업무 지원',chooser,button('선택한 업무 열기',()=>go(task.menu,{task:task.id}),'link'),
    state.failures[task.id]&&el('p',{class:'notice'},fill(state.failures[task.id],state)),
    ...task.hints.slice(0,level).map((hint,i)=>el('section',{},el('h3',{},['조사 방향','자료 위치','처리 방법'][i]),el('p',{},fill(hint,state)),
      i===1&&el('div',{class:'stack'},...engine.taskDocuments(state,task).map(id=>docLink(state,id))))),
    hintButton,level===3&&el('p',{tabindex:-1,'data-next-hint':true,class:'muted'},'모든 힌트를 확인했습니다.')));
  return aside;
}
function taskTable(state:Game,tasks:Task[]) {
  return table(['업무','담당','상태'],tasks.map(task=>[taskLink(state,task),task.department??'기록관리',el('span',{class:'status'},status(state,task))]));
}
function advanceButton(state:Game) {
  return !state.terminal&&engine.ready(state)&&button('다음 업무 받기',()=>dispatch({type:'advance'}),'primary');
}
function personRows(state:Game) {
  let ids=[playerId,'EMP-2018031'];
  if (state.chapter>=1 || state.released) ids.push('EMP-2017042');
  if (state.chapter>=2) ids.push(seoId);
  if (state.chapter>=3 || state.released) ids.push(...victims.map(person=>person.id));
  if (state.authority==='read' || state.authority==='delegate' || state.released) ids.push('EMP-1998000');
  if (state.chapter>=7) ids.push(auditId);
  if (state.released || state.terminal) ids=[...ids,...Object.keys(state.people).filter(id=>!roster.includes(id))];
  return [...new Set(ids)].map(id=>state.people[id]).filter(p=>p&&(state.terminal!=='E04'||p.id!==playerId));
}
function peoplePanel(state:Game) {
  return panel('인사 대장',table(['이름','사번','원본 ID','소속','상태','변경 이력'],personRows(state).map(p=>[
    fill(p.name,state),p.number,p.id,fill(p.team,state)+(p.hire?' · '+p.hire:''),
    el('span',{class:'status'},p.status),p.history.length?el('details',{},el('summary',{},p.history.length+'건'),...p.history.map(entry=>el('p',{},fill(entry,state)))):'—',
  ])));
}
function notesPanel(state:Game) {
  const scope=state.view.query??'all';
  const notes=el('textarea',{'aria-label':'개인 메모',placeholder:'확인한 날짜, 이름, 원본 ID를 적어 두세요.',maxlength:8000});
  notes.value=state.notes;
  const seen=engine.visibleDocs(state).filter(doc=>state.read[doc.id]&&doc.evidence!==false&&(scope==='all'||String(doc.chapter)===scope));
  const select=el('select',{'aria-label':'기록 필터',change:event=>go('notes',{query:(event.target as HTMLSelectElement).value})},
    el('option',{value:'all',selected:scope==='all'},'모든 업무'),
    ...chapters.filter(ch=>ch.id<=state.chapter).map(ch=>el('option',{value:ch.id,selected:scope===String(ch.id)},ch.title)));
  return el('div',{},panel('개인 메모',notes,button('메모 저장',()=>dispatch({type:'note',text:notes.value}),'primary')),
    panel('열람한 증거',select,seen.length?table(['원문','열람 횟수','중요'],seen.map(doc=>[docLink(state,doc.id),state.read[doc.id],state.marked.includes(doc.id)?'중요':'—'])):el('p',{class:'muted'},'원문을 열람하면 여기에 추가됩니다.')));
}
function home(state:Game) {
  const docs=engine.visibleDocs(state);
  const allTasks=engine.activeTasks(state);
  const assigned=allTasks.filter(task=>!state.done.includes(task.id));
  const required=assigned.filter(task=>task.required!==false);
  const priority=(required.length?required:assigned).slice(0,3);
  const mails=docs.filter(doc=>doc.menu==='mail').reverse();
  const latestReads=[...new Set(state.events.filter(event=>event.type==='read').map(event=>event.target).reverse())];
  const read=latestReads.flatMap(id=>docs.filter(doc=>doc.id===id&&doc.menu!=='mail'));
  const show=(label:string,docs:Document[])=>panel(label,docs.length?el('div',{class:'stack'},...docs.slice(0,4).map(doc=>docLink(state,doc.id))):el('p',{class:'muted'},'표시할 자료가 없습니다.'));
  const kpi=(label:string,value:string|number)=>el('div',{class:'kpi'},el('small',{},label),el('strong',{},value));
  const remainingRoster=Object.values(state.people).filter(p=>p.dependent).length;
  return el('div',{},
    el('div',{class:'kpis'},kpi('읽지 않은 메일',mails.filter(doc=>!state.read[doc.id]).length),kpi('처리할 결재',assigned.filter(task=>task.menu==='approvals').length),kpi('예정 업무',assigned.length)),
    el('div',{class:'layout'},el('div',{},
      panel('오늘 예정 업무',state.epilogue==='done'&&docLink(state,'epilogue-expired'),state.flags.audit_source_lost&&el('div',{class:'notice'},'감사실 원본 삭제로 검증이 중단됐습니다. ',button('삭제 직전 세션 복원',()=>confirmAction('업무 세션 복원','이현석 인사 원본을 삭제하기 전으로 돌아갑니다.',()=>dispatch({type:'restore',id:'danger-audit-delete'})))),priority.length?taskTable(state,priority):el('p',{class:'muted'},state.terminal?'이 세션의 업무가 종료되었습니다.':'현재 배정된 필수 업무를 처리했습니다.'),
        advanceButton(state),assigned.length>priority.length&&el('details',{},el('summary',{},'그 밖의 업무 '+(assigned.length-priority.length)+'건'),taskTable(state,assigned.filter(task=>!priority.includes(task)))),
        state.terminal&&state.epilogue!=='open'&&button('종료 처리 내역',()=>go('ending'))),
      show('최근 메일',mails),show('최근 열람 문서',read)),
    el('div',{},panel('인사정보',el('strong',{},state.terminal==='E04'?'미등록 사용자':state.settings.player),
      el('p',{},state.terminal==='E04'?'일치하는 원본 인사정보 없음':'사번 2024017 · '+(state.read.assignment&&!state.released?'제0기록관리실':'경영지원본부')),
      button('인사정보 열기',()=>go('people'),'link')),
      show('공지',docs.filter(doc=>doc.aliases?.includes('공지')).reverse()),
      panel('시스템 상태',el('p',{},state.released?'일반 그룹웨어 연결':state.chapter===0&&!state.read.assignment?'일반 그룹웨어 연결':'기록관리 시스템 연결'),
        state.read.assignment&&!state.released&&el('p',{class:'muted'},'접속 '+(state.flags.previous_session_closed?'1':'2')+'명 · 담당 1명'),
        state.chapter>=8&&!state.released&&el('p',{},'잔존 종속 원본 '+remainingRoster+'건')))));
}
function profile(state:Game) {
  return el('div',{},panel('업무 환경',identityForm(state.settings.company,state.settings.player,(company,player)=>{
    const settings=cleanSettings({company,player});
    if (!settings) return '두 이름을 1~60자로 입력해 주세요.';
    confirmAction('이름 표시 변경','현재 세션과 복원 지점의 이름 표시를 바꿉니다.',()=>dispatch({type:'settings',settings}));
  },'이름 변경')),
  panel('이전 업무 세션',...saved!.checkpoints.slice().reverse().map(point=>el('p',{},button(fill(point.label,state),()=>confirmAction('업무 세션 복원','복원 지점 이후의 현재 세션 진행을 되돌립니다. 엔딩 이력은 보관됩니다.',()=>dispatch({type:'restore',id:point.id})))))),
  panel('엔딩 이력',saved!.endings.length?table(['결과','발령 차수','장면'],saved!.endings.map(entry=>[
    endingName(entry.id,entry.attempt),entry.attempt,button('다시 보기',()=>go('ending',{query:entry.id+'-'+entry.attempt}),'link'),
  ])):el('p',{class:'muted'},'기록된 엔딩이 없습니다.')),
  panel('게임 세션',el('div',{class:'actions'},button('신규 게임',()=>confirmAction('신규 게임','현재 업무 세션을 종료하고 새 발령을 받습니다. 엔딩 이력은 보관됩니다.',()=>{startScreen=true;message='';render();})),
    button('저장 초기화',()=>confirmAction('저장 초기화','현재 세션, 복원 지점, 엔딩 이력을 이 브라우저에서 삭제합니다.',reset),'danger'))));
}
function reset() {
  try {storage?.removeItem(storageKey);storage?.removeItem('archive-zero.setup');saved=undefined;storageError='';startScreen=false;message='';drafts.clear();render();}
  catch {storageError='브라우저에서 저장을 삭제할 수 없습니다.';render();}
}
function sessionControls(state:Game) {
  const checkpoint=saved?.checkpoints.find(point=>point.id==='chapter-'+state.chapter&&point.game.runId===state.runId);
  return el('section',{class:'sidebar-session','aria-label':'세션 변경'},
    iconButton('restart','이번 챕터 다시 시작',()=>{
      if(!checkpoint) return;
      confirmAction('이번 챕터 다시 시작','현재 챕터의 시작점으로 돌아갑니다. 이 챕터의 진행은 되돌아가고 엔딩 이력은 유지됩니다.',
        ()=>dispatch({type:'restore',id:checkpoint.id}));
    },{visibleLabel:true,disabled:!checkpoint}),
    iconButton('reset','리셋',()=>confirmAction('전체 저장 리셋','현재 진행, 복원 지점과 엔딩 이력을 이 브라우저에서 삭제합니다.',reset),{visibleLabel:true}));
}
function ending(state:Game) {
  const [historical,attempt]=state.view.query?.split('-')??[];
  const result=historical?saved!.endings.find(e=>e.id===historical&&e.attempt===Number(attempt)):
    state.terminal?{id:state.terminal,attempt:state.attempt}:undefined;
  if (!result) return panel('업무 종료',el('p',{},'아직 종료된 업무 세션이 없습니다.'));
  const detail=endingDetails[result.id];
  const scene={...state,attempt:result.attempt};
  return el('div',{class:'layout'},el('div',{},panel(endingName(result.id,result.attempt),
    el('p',{class:'notice'},fill(detail.effect,scene)),el('h3',{},'수신 메일 · '+detail.actor),el('div',{class:'paper'},fill(detail.mail,scene))),
    panel('메신저',el('div',{class:'paper message'},fill(detail.message,scene)))),
    panel('업무 세션',...(result.id==='E04'?[el('p',{},'인사정보 원본 없음'),el('h3',{},'신규 등록 신청'),el('p',{},'등록 기안 접수는 인사총무팀의 신원 확인 이후 진행됩니다.'),...(historical?[]:engine.activeTasks(state,'exit').map(item=>taskLink(state,item)))]:[]),
      !historical&&result.id==='E06'&&button('재발령 확인',()=>dispatch({type:'repeat'}),'primary'),
      !historical&&result.id==='E07'&&state.epilogue==='locked'&&button('업무 시스템 재접속',()=>dispatch({type:'resume'}),'primary'),
      state.epilogue==='open'&&button('업무 홈으로',()=>go('home'),'primary'),
      button('세션 관리',()=>go('profile'))));
}
function currentView(state:Game) {
  const view=state.view;
  const doc=view.document?engine.docById.get(view.document):undefined;
  const task=view.task?engine.taskById.get(view.task):undefined;
  if (doc&&engine.canRead(state,doc)) {
    if(view.menu===doc.menu&&isCollection(doc.menu)) return collection(state,doc.menu,engine.visibleDocs(state,doc.menu).reverse(),
      doc,id=>dispatch({type:'read',id}),viewDoc(state,doc));
    return viewDoc(state,doc);
  }
  if (task&&engine.showTask(state,task)) return viewTask(state,task);
  if (view.menu==='home') return home(state);
  if (view.menu==='notes') return notesPanel(state);
  if (view.menu==='profile') return profile(state);
  if (view.menu==='ending') return ending(state);
  if (view.menu==='search') {
    const query=view.query??'';
    return panel('통합 검색 결과',el('p',{},query?'검색어  '+query:'검색어를 입력해 주세요.'),
      state.flags.rules_verified&&!state.released&&el('p',{class:'notice'},'검색 권한이 제한되었습니다. 열람한 원문과 메일 첨부는 계속 확인할 수 있습니다.'),
      recordsTable(state,engine.search(state,query),'search'));
  }
  if (view.menu==='alerts') {
    return panel('알림',recordsTable(state,engine.visibleDocs(state).filter(doc=>doc.menu==='mail'||doc.menu==='messages').filter(doc=>!state.read[doc.id]).reverse(),'mail'));
  }
  if (!engine.menuVisible(state,view.menu)) return panel('접근 제한',el('p',{},'현재 권한으로 이 메뉴를 사용할 수 없습니다.'),button('업무 홈',()=>go('home')));
  const items=engine.activeTasks(state,view.menu);
  const docs=engine.visibleDocs(state,view.menu).reverse();
  const parts=[];
  if (view.menu==='docs'&&state.chapter===0&&state.read.assignment) {
    parts.push(panel('신규 부서 문서함',state.read['han-first']
      ? docLink(state,'rules7','발령 메일 첨부 수칙 열기')
      : el('div',{},
        el('p',{},'한서윤 대리의 회신을 확인하면 발령 메일 첨부 수칙을 여기서 열 수 있습니다.'),
        docLink(state,'org-new','인사 발령 조회로 이동'))));
  }
  if (view.menu==='people') parts.push(peoplePanel(state));
  if (view.menu==='access') parts.push(accessPanel(state,docs));
  if (view.menu==='queue') parts.push(panel('원본 복구 큐',state.queue.length?
    table(['원본 ID','처리 상태'],state.queue.map(id=>[id,state.people[id]?.restored?'원본 복구 완료':'원본 관리 권한 대기'])):el('p',{class:'muted'},'현재 대기 중인 원본이 없습니다.'),
    el('p',{},'복제 후보  '+({draft:'미확정',isolated:'격리 보관',conflict:'동일 사번 충돌',deleted:'백업 복원 필요',disabled:'미확정 보존 · 생성 종료'}[state.candidate]))));
  if (view.menu==='origin') parts.push(panel('ORIGINAL RECORD TERMINAL',el('p',{},'EMPLOYEE_ORIGIN · DEPARTMENT_ORIGIN · ACCESS_AUTHORITY · ORIGINAL_RECORD_TRANSFER'),
    el('p',{},'접근 권한  '+({staff:'제한 열람',read:'원본 읽기',delegate:'원본 관리 위임',closed:'종료'}[state.authority]))));
  if (view.menu==='exit'&&!items.length) parts.push(panel('업무 종료 안내',el('p',{},'열려 있는 업무가 있으면 홈에서 처리할 수 있습니다. 자동 저장 후 브라우저를 닫을 수 있습니다.'),advanceButton(state)));
  if (items.length) parts.push(panel(view.menu==='approvals'?'결재함':view.menu==='exit'?'퇴실 결재':view.menu==='queue'?'복구 결재':'처리 업무',
    taskTable(state,items),advanceButton(state)));
  if (isCollection(view.menu)) parts.push(collection(state,view.menu,docs,undefined,id=>dispatch({type:'read',id})));
  else if (docs.length || !parts.length) parts.push(panel(collectionLabels[view.menu]??'관련 자료',recordsTable(state,docs,view.menu)));
  return el('div',{},...parts);
}
function start(company:string,player:string) {
  const settings=cleanSettings({company,player});
  if (!settings) return '두 이름을 공백이나 제어문자 없이 1~60자로 입력해 주세요.';
  saved=newSave(settings,saved?.endings);
  supportTaskId=undefined;
  startScreen=false;message='';drafts.clear();persist();render();
}
function render() {
  if (!saved || startScreen) {
    app.replaceChildren(setupScreen(el('h2',{},'업무 환경 설정'),el('p',{},'이 게임의 기업과 업무 시스템은 허구입니다.'),
      storageError&&el('p',{class:'error',role:'alert'},storageError),
      identityForm('성운산업','',start),saved&&button('기존 업무 계속',()=>{startScreen=false;render();}),
      !saved&&storageError&&storage&&button('손상된 저장 초기화',()=>confirmAction('저장 초기화','이 브라우저의 손상된 게임 저장을 삭제합니다.',reset),'danger')));
    return;
  }
  const state=saved.game, nav=menus.find(([key])=>key===state.view.menu);
  const search=el('input',{type:'search',name:'query','aria-label':'통합 검색',placeholder:'문서, 인물, 사건 번호 검색',value:state.view.query??'',maxlength:100});
  const count=engine.visibleDocs(state).filter(doc=>(doc.menu==='mail'||doc.menu==='messages')&&!state.read[doc.id]).length;
  const alerts=iconButton('bell','알림',()=>go('alerts'));
  alerts.setAttribute('aria-label',count?'알림 · 미열람 '+count+'건':'알림 · 미열람 없음');
  alerts.title=alerts.getAttribute('aria-label')!;
  if(count) alerts.append(el('span',{class:'alert-dot','aria-hidden':'true'}));
  const titles={search:'통합 검색',profile:'세션 관리',alerts:'알림',ending:'종료 처리'};
  const title=nav?.[1]??titles[state.view.menu as keyof typeof titles]??'업무 홈';
  const brand=button(state.settings.company+' GROUPWARE',()=>go('home'),'link brand');
  const navBar=el('nav',{class:'rail','aria-label':'업무 메뉴'},el('p',{},state.released?'사내 업무 시스템':state.read.assignment?'기록관리 시스템':'사내 업무 시스템'),
    ...menus.filter(([key])=>engine.menuVisible(state,key)).map(([key,label,icon])=>el('button',{type:'button',class:state.view.menu===key?'selected':'',
      'aria-current':state.view.menu===key?'page':false,click:()=>go(key)},el('span',{class:'icon','aria-hidden':'true'},icon),label)));
  app.replaceChildren(el('header',{class:'top'},brand,
    el('form',{role:'search',submit:e=>{e.preventDefault();go('search',{query:search.value});}},search,iconButton('search','검색')),
    alerts,el('time',{class:'muted'},virtualTime(state)),
    button(state.terminal==='E04'?'미등록 사용자':state.settings.player+' · 2024017',()=>go('profile'),'secondary profile')),
    el('div',{class:'shell'},el('div',{class:'sidebar'},el('div',{class:'sidebar-inner'},navBar,supportPanel(state),sessionControls(state))),
      el('main',{id:'main',class:'workspace'+(state.view.menu==='origin'?' terminal':''),tabindex:-1},
      el('div',{class:'pagehead'},el('p',{class:'muted'},state.released?'경영지원본부':state.chapter===0?'경영지원본부':chapters[state.chapter]?.title),el('h1',{},title)),
      storageError&&el('p',{class:'error',role:'alert',tabindex:-1},storageError),
      message&&el('p',{class:invalid?'error':'notice',role:invalid?'alert':'status',tabindex:-1},fill(message,state)),currentView(state))));
}
persist();
render();
