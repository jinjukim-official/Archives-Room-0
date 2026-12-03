import type {Answers,Document,Event,Field,Game,Menu,Save,Task,View} from './model.js';
import {createEngine,fieldChoices,newSave} from './engine.js';
import {fill,virtualTime,cleanSettings,normalizeText} from './format.js';
import {loadSave,storageKey,writeSave} from './store.js';
import {button,confirmAction,el,graphic,iconButton,identityForm,menus,panel,panelWithTools,rowList,setupScreen,table} from './ui.js';
import {chapters} from './catalog.js';
import {playerId,auditId,roster,seoId,victims} from './people.js';
import {endingDetails,endingName} from './endings.js';
import {chatTranscript,collection,collectionLabels,documentIndex,isCollection} from './records-ui.js';

const app=document.querySelector('#app')!;
const engine=createEngine(chapters);
let saved:Save|undefined;
let storageError='';
let startScreen=false;
let message='';
let invalid=false;
let supportTaskId:string|undefined;
let supportOpen=false;
let headerOverlay:'profile'|'alerts'|undefined;
let toastMessage='';
let toastTimer:number|undefined;
let replyTimer:number|undefined;
let composingMail:string|undefined;
const mailDrafts=new Map<string,string>();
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
  window.clearTimeout(replyTimer);
  const pending=Object.entries(saved?.game.replyDue??{}).sort((a,b)=>a[1]-b[1])[0];
  if(pending) replyTimer=window.setTimeout(()=>dispatch({type:'receive-reply',id:pending[0]}),
    Math.min(2147483647,Math.max(0,pending[1]-Date.now())));
}
function dispatch(event:Event) {
  if (!saved) return;
  const result=engine.dispatch(saved,event);
  saved=result.save;
  if(event.type==='receive-reply') {
    if(!result.ok) {
      if((saved.game.replyDue?.[event.id]??0)>Date.now()) persist();
      return;
    }
    persist();
    const state=saved.game;
    const alertButton=app.querySelector<HTMLButtonElement>('.header-alert');
    if(alertButton) paintAlertButton(alertButton,state);
    const doc=engine.docById.get(event.id);
    const menu=doc?.mailReply||event.id==='han-first'?'mail':'messages';
    const nav=app.querySelector('.rail button[aria-label="'+(menu==='mail'?'메일':'메신저')+'"]');
    const count=unreadAlerts(state).docs.filter(item=>item.menu===menu).length;
    nav?.querySelector('.nav-count')?.remove();
    if(count) nav?.append(el('span',{class:'nav-count mono'},count));
    const current=state.view.task?engine.taskById.get(state.view.task):undefined;
    const activeMailProof=doc?.mailReply&&current&&engine.taskDocuments(state,current).includes(doc.mailReply.response);
    const pane=app.querySelector('#main')?.lastElementChild;
    if(pane&&(state.view.menu===menu||state.view.document===event.id||!state.view.document&&activeMailProof)) {
      const replacement=currentView(state);
      pane.replaceWith(replacement);
      const history=state.view.document===event.id?replacement.querySelector<HTMLElement>('.chat-log'):null;
      if(history) history.scrollTop=history.scrollHeight;
    } else if(state.view.menu==='alerts') {
      render();
    }
    if(headerOverlay==='alerts') {
      const popover=headerMenu(state);
      if(popover) app.querySelector('.alert-popover')?.replaceWith(popover);
    }
    return;
  }
  message=result.message;
  invalid=!result.ok;
  if(event.type==='view'||event.type==='read'||event.type==='advance'||event.type==='restore'||event.type==='repeat') {
    headerOverlay=undefined;supportOpen=false;composingMail=undefined;
  }
  if(event.type==='view'&&event.view.task) supportTaskId=event.view.task;
  if(event.type==='restore'||event.type==='advance'||event.type==='repeat') supportTaskId=undefined;
  if (event.type==='restore' || event.type==='advance' || event.type==='repeat') {drafts.clear();mailDrafts.clear();}
  if(event.type==='reply'&&result.ok&&composingMail===event.id) {
    composingMail=undefined;mailDrafts.delete(event.id);
  }
  if (event.type==='task' && result.ok) drafts.delete(event.id);
  persist();
  render(event.type==='reply'&&result.ok);
  if (!['hint','mark','pin','note'].includes(event.type)) {
    document.querySelector<HTMLElement>(event.type==='task'&&invalid?'[role=alert]':'#main')?.focus();
  }
  if (['view','read','advance','restore','repeat'].includes(event.type)) window.scrollTo(0,0);
}
function toast(text:string) {
  toastMessage=text;
  window.clearTimeout(toastTimer);
  const target=document.querySelector('.toast');
  if(target) target.textContent=text;
  toastTimer=window.setTimeout(()=>{
    toastMessage='';
    const next=document.querySelector('.toast');
    if(next) next.textContent='';
  },2600);
}
function go(menu:View['menu'],extra:Partial<View>={}) {dispatch({type:'view',view:{menu,...extra}});}
function docLink(state:Game,id:string,label?:string) {
  const doc=engine.docById.get(id);
  if (!doc || !engine.canRead(state,doc)) return null;
  return button(label??fill(doc.title,state),()=>dispatch({type:'read',id}),'link');
}
function taskLink(state:Game,task:Task,menu:Menu=task.menu) {
  return button(fill(task.title,state),()=>go(menu,{task:task.id}),'link');
}
function dateLabel(state:Game,doc:Document) {return fill(doc.date,state);}
function accessPanel(state:Game,docs:Document[]) {
  const rows=docs.flatMap(doc=>{
    const date=doc.date.slice(0,10);
    return doc.body.split('\n').flatMap(line=>{
      const [,time,entry]=line.match(/^(\d{2}:\d{2})\s+(.+)$/u)??[];
      return time?[{date,time,entry,doc}]:[];
    });
  });
  const dates=['전체',...new Set(rows.map(row=>row.date))];
  let selected='전체';
  const tableHost=el('div');
  const tabs=dates.map(date=>button(date,()=>{selected=date;update();},'chip'));
  function update() {
    tabs.forEach((tab,index)=>tab.setAttribute('aria-pressed',String(dates[index]===selected)));
    tableHost.replaceChildren(rows.length?table(['통과 일시','출입기록','출처'],rows.filter(row=>selected==='전체'||row.date===selected).map(row=>[
      el('span',{class:'mono'},row.date+' '+row.time),row.entry,docLink(state,row.doc.id,'관제 원문'),
    ])):el('p',{class:'muted'},'열람할 통행 기록이 없습니다.'));
  }
  update();
  return panel('출입 타임라인',el('div',{class:'filter-chips'},...tabs),tableHost);
}
function recordsTable(state:Game,docs:Document[],kind:Menu|'search') {
  const actor=kind==='mail'?'발신':kind==='messages'?'보낸 사람':'작성 부서';
  if (!docs.length) return el('p',{class:'muted'},kind==='search'?'일치하는 자료가 없습니다. 날짜, 원본 ID, 사건 번호 또는 짧은 제목을 입력하거나 업무 링크에서 원문을 확인하세요.':'현재 열람 가능한 항목이 없습니다.');
  return table([kind==='mail'?'제목':'자료명',actor,'일시','상태'],docs.map(doc=>[
    docLink(state,doc.id),fill(doc.author,state),dateLabel(state,doc),
    el('span',{class:'status'},state.read[doc.id]?'열람':'미열람'),
  ]));
}
function composeMail(state:Game,doc:Document,reply:NonNullable<Document['mailReply']>) {
  const input=el('textarea',{name:'mail-reply',id:'mail-reply',rows:5,maxlength:500,placeholder:'문의사항을 입력해 주세요.'});
  input.value=mailDrafts.get(doc.id)??'';
  const send=el('button',{type:'submit',class:'primary',disabled:!input.value.trim()},'보내기');
  const update=()=>{mailDrafts.set(doc.id,input.value);send.disabled=!input.value.trim();};
  input.addEventListener('input',update);
  const cancel=button('답장 닫기',()=>{composingMail=undefined;render();});
  return panelWithTools('메일 답장',[cancel],
    el('dl',{class:'meta'},el('dt',{},'받는 사람'),el('dd',{},fill(reply.recipient,state)),
      el('dt',{},'제목'),el('dd',{},'RE: '+fill(doc.title,state))),
    el('form',{class:'stack mail-compose',submit:event=>{
      event.preventDefault();
      if(input.value.trim()) dispatch({type:'reply',id:doc.id,text:input.value});
    }},
    el('label',{for:'mail-reply'},'문의 내용'),input,
    el('div',{},el('h3',{},'예시 문구'),el('div',{class:'chat-suggestions'},...reply.prompts.map(prompt=>button(fill(prompt,state),()=>{
      input.value=fill(prompt,state);update();input.focus();
    },'secondary')))),
    el('div',{class:'actions'},send)));
}
function viewDoc(state:Game,doc:Document) {
  const reply=doc.mailReply;
  const sent=state.chatReplies?.[doc.id];
  const canCompose=reply&&!sent&&!state.read[reply.response]&&!state.chatReplies?.[reply.response];
  if(canCompose&&composingMail===doc.id) return composeMail(state,doc,reply);
  const links=(doc.links??[]).map(id=>docLink(state,id)).filter(Boolean);
  const versions=(state.flags.rules_verified?[]:doc.versions??[]).map(id=>docLink(state,id)).filter(Boolean);
  const count=state.read[doc.id]??0;
  const activeTask=state.view.task?engine.taskById.get(state.view.task):undefined;
  const marked=state.marked.includes(doc.id);
  const markButton=iconButton('star',marked?'중요 표시 해제':'중요 표시',()=>dispatch({type:'mark',id:doc.id}));
  markButton.setAttribute('aria-pressed',String(marked));
  const pinned=state.pins?.includes(doc.id)??false;
  const pinButton=iconButton('bookmark',pinned?'모은 자료에서 빼기':'노트에 담기',()=>dispatch({type:'pin',id:doc.id}));
  pinButton.setAttribute('aria-pressed',String(pinned));
  const tools=[iconButton('back','목록으로',()=>go(state.view.menu,{query:state.view.query}),{visibleLabel:true}),
    activeTask&&button('업무로 돌아가기',()=>go(state.view.returnToWork?'work':activeTask.menu,{task:activeTask.id})),count>0&&markButton,count>0&&pinButton,
    canCompose&&button('메일 회신',()=>{composingMail=doc.id;render();document.getElementById('mail-reply')?.focus();},'primary')];
  if(doc.menu==='messages') {
    const task=doc.conversation?engine.taskById.get(doc.conversation.task):undefined;
    const field=task?.fields?.[0];
    const choices=field?fieldChoices(field,state):[];
    const pending=!!state.replyDue?.[doc.id];
    const proposal=choices.find(choice=>choice.id===sent);
    const responseId=doc.conversation&&!pending&&task?(state.done.includes(task.id)?doc.conversation.accepted:
      state.failures[task.id]?doc.conversation.declined:undefined):undefined;
    const response=responseId?engine.docById.get(responseId):undefined;
    const controls=task&&field&&!state.done.includes(task.id)&&!pending?el('footer',{class:'chat-controls'},
      engine.remaining(state,task).length
        ? el('p',{class:'muted'},'관련 원문에서 원본과 접근 권한, 이관 절차를 확인한 뒤 제안을 보낼 수 있습니다.')
        : el('form',{class:'chat-compose',submit:event=>{
          event.preventDefault();
          const input=(event.currentTarget as HTMLFormElement).elements.namedItem(field.id) as HTMLSelectElement;
          if(input.value) submitTask(state,task,{[field.id]:input.value});
        }},el('select',{name:field.id,'aria-label':'보낼 제안',required:true},
          el('option',{value:'',disabled:true,selected:true},'보낼 제안을 선택하세요'),...choices.map(choice=>el('option',{value:choice.id},choice.label))),
        el('button',{class:'primary',type:'submit'},'보내기'))):undefined;
    const view=panelWithTools(fill(doc.title,state),tools,chatTranscript(doc,state,links,text=>dispatch({type:'reply',id:doc.id,text}),
      task?{controls,outgoing:proposal?.label,response:response&&el('section',{class:'chat-entry'},
        el('span',{class:'chat-sender'},fill(response.author,state)),el('div',{class:'chat-bubble'},fill(response.body,state)),
        docLink(state,response.id,'회신 원문 열기'))}:undefined));
    view.classList.add('chat-panel');
    return view;
  }
  const fields=[
    [doc.menu==='mail'?'발신':'작성',doc.author],['일시',doc.date],['수신',doc.to],['문서 번호',doc.ref],
    ['소장 출처',doc.source],['결재 상태',doc.ref?state.records[fill(doc.ref,state)]?.state:undefined],
  ];
  return panelWithTools(fill(doc.title,state),tools,
    el('dl',{class:'meta'},...fields.flatMap(([label,value])=>value?[el('dt',{},String(label)),el('dd',{},fill(value,state))]:[])),
    doc.menu==='mail'&&el('div',{class:'mail-header'},el('strong',{},'메일 헤더'),el('pre',{},fill('처리 시스템  '+(doc.department??'사내 메일')+'\n수신 시각  '+doc.date+'\n재발송  '+(doc.id==='assignment'?'{{failures}}':'0')+'회',state))),
    el('div',{class:'paper '+(doc.menu==='mail'?'mail-body':'document-body')},fill(doc.bodyFor?.(state)??doc.body,state)),
    reply&&sent&&el('section',{class:'notice'},el('h3',{},'보낸 답장'),el('p',{class:'mail-body'},sent),
      state.replyDue?.[doc.id]?el('p',{role:'status'},'문의 메일을 보냈습니다. 회신을 기다리는 중…'):docLink(state,reply.response)),
    doc.id==='assignment'&&el('div',{class:'notice'},
      el('p',{},'신규 부서 문서함은 왼쪽 메뉴의 문서함입니다.'),
      state.read['han-first']
        ? button('문서함 열기',()=>go('docs'),'link')
        : el('p',{},'첨부 수칙은 한서윤 대리의 회신을 열면 열람할 수 있습니다.')),
    links.length>0 && el('section',{},el('h3',{},doc.menu==='mail'?'첨부 및 관련 원문':'관련 원문'),rowList(...links)),
    versions.length>0 && el('section',{},el('h3',{},'열람 가능한 개정판'),rowList(...versions)),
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
    if(field.id==='order') {
      const slots=Array.isArray(draft[field.id])?draft[field.id] as string[]:Array<string>(choices.length).fill('');
      draft[field.id]=slots;
      let selected='';
      const tray=el('div',{class:'timeline-evidence','aria-label':'사건 카드'});
      const list=el('ol',{class:'timeline-slots','aria-label':'시간순 배치'});
      const name=(id:string)=>fill(choices.find(choice=>choice.id===id)?.label??'빈 슬롯',state);
      function update(focus?:HTMLElement) {
        tray.replaceChildren(...choices.map(choice=>{
          const item=button(name(choice.id),()=>{selected=choice.id;update();},'secondary');
          item.dataset.evidence=choice.id;
          item.setAttribute('aria-pressed',String(choice.id===selected));
          if(slots.includes(choice.id)) item.classList.add('placed');
          return item;
        }));
        list.replaceChildren(...slots.map((id,index)=>el('li',{},el('button',{type:'button',class:'timeline-slot','data-slot':index,
          click:()=>{
            const previous=slots.indexOf(selected);
            if(selected&&previous>=0&&previous!==index) slots[previous]=slots[index];
            slots[index]=selected;
            selected='';
            update(list);
            list.querySelector<HTMLButtonElement>('[data-slot="'+index+'"]')?.focus();
          }},el('span',{class:'mono'},String(index+1).padStart(2,'0')),name(id)))));
        if(selected&&!focus)tray.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
      }
      update();
      container.append(el('p',{class:'muted'},'사건을 고른 다음 배치할 칸을 누르세요. 선택 없이 채워진 칸을 누르면 빠집니다.'),
        el('div',{class:'timeline-builder'},tray,list));
      return container;
    }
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
function submitTask(state:Game,task:Task,answers?:Answers) {
  const submit=()=>dispatch({type:'task',id:task.id,answers});
  if(task.confirm) confirmAction(fill(task.title,state),fill(task.confirm,state),submit);
  else submit();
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
  const proof=attachments.length>0 && el('section',{},el('h3',{},'필수 참고 자료'),table(['원문','확인'],attachments.map(id=>[docLink(state,id),state.read[id]?'열람 완료':'미열람'])));
  const form=el('form',{class:'stack',submit:event=>{event.preventDefault();submitTask(state,task,draft);}},
    ...(task.fields??[]).map(field=>renderField(state,field,draft)),
    missing.length>0&&el('p',{class:'muted'},'미열람 원문 '+missing.length+'건을 확인하면 제출할 수 있습니다.'),
    el('div',{class:'actions'},el('button',{class:'primary',disabled:missing.length>0,type:'submit'},task.actionLabel??'업무 제출')));
  const body=el('div',{class:'paper'},fill(task.text,state));
  const taskStatus=el('span',{class:'status','data-status':status(state,task)},status(state,task));
  if(state.view.menu!=='work'&&task.menu==='approvals') {
    const related=engine.activeTasks(state,'approvals');
    return el('div',{class:'approval-layout'},
      panel('결재함',rowList(...related.map(item=>taskLink(state,item)))),
      el('div',{class:'approval-paper'},panel(fill(task.title,state),taskStatus,
        el('dl',{class:'meta'},el('dt',{},'담당 부서'),el('dd',{},task.department??'기록관리'),el('dt',{},'기안 일시'),el('dd',{},virtualTime(state))),
        body,rowList(...attachments.map(id=>docLink(state,id))))),
      el('div',{},panel('필수 참고 자료',proof||el('p',{class:'muted'},'참고 자료가 없습니다.')),
        panel('판단',state.failures[task.id]&&el('p',{class:'error'},fill(state.failures[task.id],state)),
          completed?el('p',{class:'notice'},'이 업무의 처리가 완료되었습니다.'):form)));
  }
  if(state.view.menu!=='work'&&task.menu==='investigation') {
    return el('div',{class:'analysis-layout'},panel('증거함',proof||el('p',{class:'muted'},'참고 자료가 없습니다.')),
      panel(fill(task.title,state),taskStatus,body,state.failures[task.id]&&el('p',{class:'error'},fill(state.failures[task.id],state)),
        completed?el('p',{class:'notice'},'이 업무의 처리가 완료되었습니다.'):form));
  }
  return panel(fill(task.title,state),
    taskStatus,body,
    task.review&&el('p',{class:'muted'},fill(task.review,state)),
    state.failures[task.id]&&el('p',{class:'error'},fill(state.failures[task.id],state)),
    proof,completed?el('p',{class:'notice'},'이 업무의 처리가 완료되었습니다.'):form);
}
function scheduledWork(state:Game) {
  const pending=engine.activeTasks(state).filter(task=>!task.conversation&&!state.done.includes(task.id));
  return [...pending.filter(task=>task.required!==false),...pending.filter(task=>task.required===false)];
}
function unreadAlerts(state:Game) {
  return {
    docs:engine.visibleDocs(state).filter(doc=>(doc.menu==='mail'||doc.menu==='messages')&&!state.read[doc.id]&&!state.replyDue?.[doc.id]).reverse(),
    tasks:scheduledWork(state).filter(task=>!state.seenWork?.includes(task.id)),
  };
}
function paintAlertButton(control:HTMLButtonElement,state:Game) {
  const unread=unreadAlerts(state);
  const labels=[unread.docs.length&&'미열람 '+unread.docs.length+'건',unread.tasks.length&&'신규 업무 '+unread.tasks.length+'건'].filter(Boolean);
  const label=['알림',...(labels.length?labels:['미열람 없음'])].join(' · ');
  control.title=label;
  control.setAttribute('aria-label',label);
  const dot=control.querySelector('.alert-dot');
  if(labels.length&&!dot) control.append(el('span',{class:'alert-dot','aria-hidden':'true'}));
  if(!labels.length) dot?.remove();
}
function workList(state:Game,selected?:Task) {
  const tasks=scheduledWork(state);
  const open=(id:string)=>go('work',{task:id});
  const list=rowList(...tasks.map(task=>{
    const direct=!task.fields?.length&&engine.remaining(state,task).length===0;
    const link=taskLink(state,task,'work');
    if(task.id===selected?.id)link.setAttribute('aria-current','true');
    return el('div',{class:'work-row'},
      el('div',{},link,el('small',{},fill(task.department??'기록관리팀',state))),
      el('span',{class:'status','data-status':status(state,task)},status(state,task)),
      button(direct?'완료 처리':'처리하기',()=>{
        if(direct)submitTask(state,task);
        else open(task.id);
      }));
  }));
  const queue=panel('오늘 예정 업무',tasks.length?list:el('p',{class:'muted'},'현재 예정 업무를 모두 확인했습니다.'),advanceButton(state));
  const detail=selected?viewTask(state,selected):panel('업무 상세',el('p',{class:'muted'},'목록에서 업무를 선택하세요.'));
  return el('div',{class:'work-layout'},queue,detail);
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
  aside.append(panel('업무 지원',chooser,button('선택한 업무 열기',()=>go('work',{task:task.id}),'link'),
    state.failures[task.id]&&el('p',{class:'notice'},fill(state.failures[task.id],state)),
    ...task.hints.slice(0,level).map((hint,i)=>el('section',{},el('h3',{},['조사 방향','자료 위치','처리 방법'][i]),el('p',{},fill(hint,state)),
      i===1&&rowList(...engine.taskDocuments(state,task).map(id=>docLink(state,id))))),
    hintButton,level===3&&el('p',{tabindex:-1,'data-next-hint':true,class:'muted'},'모든 힌트를 확인했습니다.')));
  return aside;
}
function supportOverlay(state:Game) {
  const close=()=>{
    supportOpen=false;
    render();
    document.querySelector<HTMLElement>('.sidebar-tools [aria-label="업무 지원"]')?.focus();
  };
  return el('dialog',{class:'support-dialog','data-support-dialog':true,'aria-label':'업무 지원',
    cancel:event=>{event.preventDefault();close();},click:event=>{if(event.target===event.currentTarget)close();}},
    el('div',{class:'support-overlay-body'},el('div',{class:'support-overlay-close'},button('닫기',close)),supportPanel(state)));
}
function taskTable(state:Game,tasks:Task[],menu?:Menu) {
  return table(['업무','담당','상태'],tasks.map(task=>[taskLink(state,task,menu),fill(task.department??'기록관리팀',state),el('span',{class:'status'},status(state,task))]));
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
  const people=personRows(state);
  const teamName=(person:Game['people'][string])=>fill(person.team,state);
  const teamList=['전체',...new Set(people.map(teamName))];
  let team='전체';
  const query=el('input',{type:'search',placeholder:'이름, 사번, 원본 ID','aria-label':'인사 대장 검색',value:state.view.query??''});
  const list=el('div',{class:'org-table'});
  const teams=teamList.map(name=>button(name+' '+(name==='전체'?people.length:people.filter(p=>teamName(p)===name).length)+'명',
    ()=>{team=name;refresh();},'org-team'));
  function refresh() {
    teams.forEach((item,index)=>item.setAttribute('aria-pressed',String(teamList[index]===team)));
    const term=normalizeText(query.value);
    const rows=people.filter(p=>(team==='전체'||teamName(p)===team)&&normalizeText(fill([p.name,p.number,p.id].join(' '),state)).includes(term));
    list.replaceChildren(rows.length?table(['이름','사번','원본 ID','소속','상태','변경 이력'],rows.map(p=>[
      fill(p.name,state),el('span',{class:'mono'},p.number),el('span',{class:'mono'},p.id),fill(p.team,state)+(p.hire?' · '+p.hire:''),
      el('span',{class:'status','data-status':p.status},p.status),p.history.length?el('details',{open:state.view.query===p.id},
        el('summary',{},p.history.length+'건'),...p.history.map(entry=>el('p',{},fill(entry,state)))):'—',
    ])):el('p',{class:'muted'},'일치하는 인사기록이 없습니다.'));
  }
  query.addEventListener('input',refresh);
  refresh();
  return el('div',{class:'org-layout'},panel('조직도',el('strong',{},state.settings.company),rowList(...teams)),
    panelWithTools('인사 대장',[query],list));
}
function notesPanel(state:Game) {
  const scope=state.view.query??'all';
  const notes=el('textarea',{'aria-label':'개인 메모',placeholder:'확인한 날짜, 이름, 원본 ID를 적어 두세요.',maxlength:8000});
  notes.value=state.notes;
  const seen=engine.visibleDocs(state).filter(doc=>state.read[doc.id]&&doc.evidence!==false&&(scope==='all'||String(doc.chapter)===scope));
  const select=el('select',{'aria-label':'기록 필터',change:event=>go('notes',{query:(event.target as HTMLSelectElement).value})},
    el('option',{value:'all',selected:scope==='all'},'모든 업무'),
    ...chapters.filter(ch=>ch.id<=state.chapter).map(ch=>el('option',{value:ch.id,selected:scope===String(ch.id)},ch.title)));
  const pins=(state.pins??[]).map(id=>docLink(state,id)).filter(Boolean);
  return el('div',{class:'notes-layout'},panel('메모',notes,button('메모 저장',()=>dispatch({type:'note',text:notes.value}),'primary')),
    el('div',{},panel('모은 자료',pins.length?rowList(...pins):el('p',{class:'muted'},'원문에서 책갈피를 눌러 자료를 담을 수 있습니다.')),
      panelWithTools('열람한 증거',[select],seen.length?table(['원문','열람 횟수','중요'],seen.map(doc=>[docLink(state,doc.id),state.read[doc.id],state.marked.includes(doc.id)?'중요':'—'])):el('p',{class:'muted'},'원문을 열람하면 여기에 추가됩니다.'))));
}
function home(state:Game) {
  const docs=engine.visibleDocs(state);
  const assigned=scheduledWork(state);
  const priority=assigned.slice(0,3);
  const mails=docs.filter(doc=>doc.menu==='mail').reverse();
  const latestReads=[...new Set(state.events.filter(event=>event.type==='read').map(event=>event.target).reverse())];
  const read=latestReads.flatMap(id=>docs.filter(doc=>doc.id===id&&doc.menu!=='mail'));
  const show=(label:string,docs:Document[])=>panel(label,docs.length?rowList(...docs.slice(0,4).map(doc=>docLink(state,doc.id))):el('p',{class:'muted'},'표시할 자료가 없습니다.'));
  const kpi=(label:string,value:string|number)=>el('div',{class:'kpi'},el('small',{},label),el('strong',{},value));
  const remainingRoster=Object.values(state.people).filter(p=>p.dependent).length;
  const connection=state.released?'일반 그룹웨어 연결':state.chapter===0&&!state.read.assignment?'일반 그룹웨어 연결':'기록관리 시스템 연결';
  const registered=state.terminal!=='E04';
  const hasArchiveSession=!!state.read.assignment&&!state.released;
  const detail=(label:string,value:string,action?:HTMLElement)=>el('div',{class:'home-detail-row'},el('span',{class:'muted'},label),
    el('span',{class:'home-detail-value',title:value},value),action);
  return el('div',{class:'home-view'},
    el('div',{class:'home-heading'},el('h2',{},'좋은 아침입니다, '+(state.terminal==='E04'?'미등록 사용자':state.settings.player)+' 님'),advanceButton(state)),
    el('div',{class:'kpis'},kpi('읽지 않은 메일',mails.filter(doc=>!state.read[doc.id]).length),kpi('처리할 결재',assigned.filter(task=>task.menu==='approvals').length),kpi('예정 업무',assigned.length),
      el('div',{class:'kpi'},el('small',{},'시스템 상태'),el('strong',{class:'system-indicator'},el('span',{},''),state.flags.audit_source_lost?'검증 중단':'정상'),el('small',{},connection))),
    el('div',{class:'home-grid'},show('최근 메일',mails),show('최근 문서',read),el('div',{class:'home-agenda'},
      panel(button('오늘 예정 업무',()=>go('work'),'link panel-title-link'),state.epilogue==='done'&&docLink(state,'epilogue-expired'),state.flags.audit_source_lost&&el('div',{class:'notice'},'감사실 원본 삭제로 검증이 중단됐습니다. ',button('삭제 직전 세션 복원',()=>confirmAction('업무 세션 복원','이현석 인사 원본을 삭제하기 전으로 돌아갑니다.',()=>dispatch({type:'restore',id:'danger-audit-delete'})))),priority.length?taskTable(state,priority,'work'):el('p',{class:'muted'},state.terminal?'이 세션의 업무가 종료되었습니다.':'현재 배정된 필수 업무를 처리했습니다.'),
        assigned.length>priority.length&&el('details',{},el('summary',{},'그 밖의 업무 '+(assigned.length-priority.length)+'건'),taskTable(state,assigned.slice(priority.length),'work')),
        state.terminal&&state.epilogue!=='open'&&button('종료 처리 내역',()=>go('ending'))),
      show('공지',docs.filter(doc=>doc.aliases?.includes('공지')).reverse()))),
    el('div',{class:'home-details'},panel('인사정보',rowList(
      detail('이름',registered?state.settings.player:'미등록 사용자',button('인사정보 열기',()=>go('people'),'link')),
      registered&&detail('사번','2024017'),
      registered&&detail('소속',hasArchiveSession?'기록관리팀':'경영지원본부'))),
      panel('접속 정보',rowList(detail('연결',connection),
        hasArchiveSession&&detail('접속',(state.flags.previous_session_closed?'1':'2')+'명'),
        hasArchiveSession&&detail('담당','1명'),
        state.chapter>=8&&!state.released&&detail('잔존 종속 원본',remainingRoster+'건')))));
}
function profile(state:Game) {
  return el('div',{class:'profile-view'},panel('업무 환경',identityForm(state.settings.company,state.settings.player,(company,player)=>{
    const settings=cleanSettings({company,player});
    if (!settings) return '두 이름을 1~60자로 입력해 주세요.';
    confirmAction('이름 표시 변경','현재 세션과 복원 지점의 이름 표시를 바꿉니다.',()=>dispatch({type:'settings',settings}));
  },'이름 변경')),
  panel('이전 업무 세션',rowList(...saved!.checkpoints.slice().reverse().map(point=>button(fill(point.label,state),()=>confirmAction('업무 세션 복원','복원 지점 이후의 현재 세션 진행을 되돌립니다. 엔딩 이력은 보관됩니다.',()=>dispatch({type:'restore',id:point.id})),'link')))),
  panel('엔딩 이력',saved!.endings.length?table(['결과','발령 차수','장면'],saved!.endings.map(entry=>[
    endingName(entry.id,entry.attempt),entry.attempt,button('다시 보기',()=>go('ending',{query:entry.id+'-'+entry.attempt}),'link'),
  ])):el('p',{class:'muted'},'기록된 엔딩이 없습니다.')),
  panel('게임 세션',el('div',{class:'actions'},button('신규 게임',()=>confirmAction('신규 게임','현재 업무 세션을 종료하고 새 발령을 받습니다. 엔딩 이력은 보관됩니다.',()=>{startScreen=true;message='';render();})),
    button('저장 초기화',()=>confirmAction('저장 초기화','현재 세션, 복원 지점, 엔딩 이력을 이 브라우저에서 삭제합니다.',reset),'danger'))));
}
function reset() {
  try {storage?.removeItem(storageKey);storage?.removeItem('archive-zero.setup');saved=undefined;storageError='';startScreen=false;message='';
    headerOverlay=undefined;supportOpen=false;drafts.clear();composingMail=undefined;mailDrafts.clear();persist();render();}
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
    iconButton('reset','리셋',()=>confirmAction('전체 저장 리셋','현재 진행, 복원 지점과 엔딩 이력을 이 브라우저에서 삭제합니다.',reset,true),{visibleLabel:true}));
}
function headerMenu(state:Game) {
  if(headerOverlay==='alerts') {
    const unread=unreadAlerts(state);
    return el('section',{class:'header-popover alert-popover','aria-label':'알림 목록'},
      el('h2',{},'알림'),
      unread.tasks.length>0&&el('section',{class:'alert-group'},el('h3',{},'신규 예정 업무'),
        rowList(...unread.tasks.slice(0,5).map(task=>taskLink(state,task,'work')))),
      unread.docs.length>0&&el('section',{class:'alert-group'},el('h3',{},'미열람 메일·대화'),
        rowList(...unread.docs.slice(0,8).map(doc=>docLink(state,doc.id)))),
      !unread.docs.length&&!unread.tasks.length&&el('p',{class:'muted'},'미열람 알림이 없습니다.'),
      button('전체 알림 보기',()=>go('alerts'),'link'));
  }
  if(headerOverlay==='profile') {
    const person=state.people[playerId];
    return el('section',{class:'header-popover profile-popover','aria-label':'프로필 메뉴'},
      el('div',{class:'profile-card'},el('span',{class:'profile-glyph'},graphic('person')),
        el('div',{},el('strong',{},state.terminal==='E04'?'미등록 사용자':state.settings.player),
          state.terminal!=='E04'&&el('small',{},person.number+' · '+fill(person.team,state)))),
      button('내 인사정보',()=>go('people',{query:playerId}),'link'),
      button('이름 변경',()=>go('profile'),'link'),
      button('세션 복원',()=>go('profile',{query:'restore'}),'link'),
      button('엔딩 다시 보기',()=>go('profile',{query:'endings'}),'link'),
      button('신규 게임',()=>go('profile',{query:'session'}),'link'),
      sessionControls(state));
  }
  return null;
}
const menuGroups:Menu[][]=[['home','work'],['mail','messages','people','approvals'],['docs','access','queue','investigation','origin'],['notes','exit']];
const menuIcons={
  home:'home',work:'queue',mail:'mail',messages:'chat',notes:'note',people:'org',docs:'archive',approvals:'approval',
  access:'access',queue:'queue',investigation:'search',origin:'origin',exit:'exit',trash:'reset',
} as const;
function navigateMenu(state:Game,menu:Menu) {
  if(engine.menuVisible(state,menu)) {go(menu);return;}
  const first=chapters.find(chapter=>chapter.menus?.includes(menu))?.id;
  if(first!==undefined) toast('Ch.'+String(first).padStart(2,'0')+'부터 열리는 메뉴입니다.');
}
function sidebar(state:Game) {
  const mailCount=(menu:Menu)=>engine.visibleDocs(state,menu).filter(doc=>!state.read[doc.id]&&!state.replyDue?.[doc.id]).length;
  const counts:Partial<Record<Menu,number>>={mail:mailCount('mail'),messages:mailCount('messages'),
    approvals:engine.activeTasks(state,'approvals').filter(task=>!state.done.includes(task.id)).length};
  const nav=el('nav',{class:'rail','aria-label':'업무 메뉴'},...menuGroups.map(group=>el('div',{class:'nav-group'},...group
    .filter(menu=>!state.released||engine.menuVisible(state,menu)).map(menu=>{
      const label=menus.find(([id])=>id===menu)![1];
      const open=engine.menuVisible(state,menu),active=state.view.menu===menu,count=counts[menu]??0;
      return el('button',{type:'button',class:(active?'selected ':'')+(open?'':'locked'),'aria-current':active?'page':false,
        'aria-label':label+(open?'':' (잠김)'),click:()=>navigateMenu(state,menu)},graphic(menuIcons[menu]),
        el('span',{class:'nav-label'},label),!open&&graphic('lock'),open&&count>0&&el('span',{class:'nav-count mono'},count));
    }))));
  const help=iconButton('help','업무 지원',()=>{headerOverlay=undefined;supportOpen=true;render();});
  help.setAttribute('aria-expanded',String(supportOpen));
  help.setAttribute('aria-haspopup','dialog');
  const trash=!state.released&&iconButton('reset','휴지통',()=>navigateMenu(state,'trash'));
  if(trash&&!engine.menuVisible(state,'trash')) trash.classList.add('locked');
  return el('div',{class:'sidebar'},el('div',{class:'sidebar-inner'},nav,
    el('div',{class:'sidebar-tools'},help,trash,el('span',{class:'mono'},'Ch.'+String(state.chapter).padStart(2,'0')))));
}
function searchBox(state:Game) {
  const input=el('input',{type:'search',name:'query','aria-label':'통합 검색',placeholder:'메일, 문서, 사람 검색',value:state.view.menu==='search'?state.view.query??'':'',maxlength:100});
  const results=el('div',{class:'header-popover search-popover',hidden:true});
  input.addEventListener('input',()=>{
    const query=input.value.trim(),term=normalizeText(query);
    results.hidden=!term;
    if(!term)return;
    const docs=engine.search(state,query);
    const people=personRows(state).filter(person=>normalizeText(fill(person.name+' '+person.number+' '+person.id,state)).includes(term));
    const hits=[...docs.map(doc=>button(fill(doc.title,state),()=>dispatch({type:'read',id:doc.id}),'link')),
      ...people.map(person=>button(fill(person.name,state)+' · '+person.number,()=>go('people',{query:person.id}),'link'))];
    results.replaceChildren(el('h2',{},'검색 결과 '+hits.length+'건'),
      hits.length?rowList(...hits.slice(0,8)):el('p',{class:'muted'},'일치하는 자료가 없습니다.'));
  });
  input.addEventListener('keydown',event=>{if(event.key==='Escape')results.hidden=true;});
  return el('form',{class:'header-search',role:'search',submit:e=>{e.preventDefault();go('search',{query:input.value});}},iconButton('search','검색'),input,results);
}
document.addEventListener('click',event=>{
  if(!(event.target instanceof Element))return;
  if(!event.target.closest('.header-search')) {
    const results=document.querySelector<HTMLElement>('.search-popover');
    if(results)results.hidden=true;
  }
  if(headerOverlay&&!event.target.closest('.header-actions')&&event.target.isConnected) {
    headerOverlay=undefined;
    render();
  }
});
document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k') {
    event.preventDefault();document.querySelector<HTMLInputElement>('.header-search input')?.focus();
  }
  if(event.key==='Escape'&&headerOverlay) {headerOverlay=undefined;render();}
});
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
    if(view.menu==='docs'&&doc.menu==='docs') {
      const close=()=>task?go(state.view.returnToWork?'work':task.menu,{task:task.id}):go('docs');
      return el('div',{},documentIndex(state,engine.visibleDocs(state,'docs').reverse(),id=>dispatch({type:'read',id})),
        el('dialog',{class:'paper-dialog','data-document-dialog':true,'aria-label':fill(doc.title,state),
          cancel:event=>{event.preventDefault();close();}},viewDoc(state,doc)));
    }
    if(view.menu===doc.menu&&doc.menu!=='trash'&&isCollection(doc.menu)) return collection(state,doc.menu,engine.visibleDocs(state,doc.menu).reverse(),
      doc,id=>dispatch({type:'read',id}),viewDoc(state,doc));
    return viewDoc(state,doc);
  }
  if (view.menu==='work') return workList(state,task&&engine.showTask(state,task)?task:undefined);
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
    const unread=unreadAlerts(state);
    return el('div',{class:'layout'},
      panel('신규 예정 업무',unread.tasks.length?taskTable(state,unread.tasks,'work'):el('p',{class:'muted'},'신규 예정 업무가 없습니다.')),
      panel('미열람 메일·대화',recordsTable(state,unread.docs,'mail')));
  }
  if (!engine.menuVisible(state,view.menu)) return panel('접근 제한',el('p',{},'현재 권한으로 이 메뉴를 사용할 수 없습니다.'),button('업무 홈',()=>go('home')));
  const docs=engine.visibleDocs(state,view.menu).reverse();
  if(view.menu==='mail'||view.menu==='messages') {
    return collection(state,view.menu,docs,undefined,id=>dispatch({type:'read',id}));
  }
  const items=engine.activeTasks(state,view.menu).filter(task=>!task.conversation);
  const parts=[];
  if (view.menu==='docs'&&state.chapter===0&&state.read.assignment) {
    parts.push(panel('신규 부서 문서함',state.read['han-first']
      ? docLink(state,'rules7','발령 메일 첨부 수칙 열기')
      : el('div',{},
        el('p',{},'한서윤 대리의 회신을 확인하면 발령 메일 첨부 수칙을 여기서 열 수 있습니다.'),
        docLink(state,'assignment','발령 메일 열기'))));
  }
  if (view.menu==='people') parts.push(peoplePanel(state));
  if (view.menu==='access') parts.push(accessPanel(state,docs));
  if (view.menu==='queue') parts.push(panel('원본 복구 큐',state.queue.length?
    table(['원본 ID','처리 상태'],state.queue.map(id=>[id,state.people[id]?.restored?'원본 복구 완료':'원본 관리 권한 대기'])):el('p',{class:'muted'},'현재 대기 중인 원본이 없습니다.'),
    el('p',{},'복제 후보  '+({draft:'미확정',isolated:'격리 보관',conflict:'동일 사번 충돌',deleted:'백업 복원 필요',disabled:'미확정 보존 · 생성 종료'}[state.candidate]))));
  if (view.menu==='origin') parts.push(panel('ORIGINAL RECORD TERMINAL',el('p',{},'EMPLOYEE_ORIGIN · DEPARTMENT_ORIGIN · ACCESS_AUTHORITY · ORIGINAL_RECORD_TRANSFER'),
    el('p',{},'접근 권한  '+({staff:'제한 열람',read:'원본 읽기',delegate:'원본 관리 위임',closed:'종료'}[state.authority])),
    state.authority==='read'&&docLink(state,'origin-rights','읽기 권한과 위임 절차 확인')));
  if (view.menu==='exit'&&!items.length) parts.push(panel('업무 종료 안내',el('p',{},'열려 있는 업무가 있으면 홈에서 처리할 수 있습니다. 자동 저장 후 브라우저를 닫을 수 있습니다.'),advanceButton(state)));
  if (items.length) parts.push(panel(view.menu==='approvals'?'결재함':view.menu==='exit'?'퇴실 결재':view.menu==='queue'?'복구 결재':'처리 업무',
    taskTable(state,items),advanceButton(state)));
  if (view.menu==='docs') parts.push(documentIndex(state,docs,id=>dispatch({type:'read',id})));
  else if (view.menu==='trash') {
    const restore=items.find(item=>item.id==='session-restore');
    parts.push(panel('삭제된 문서',docs.length?table(['제목','작성자','기록 일시','처리'],docs.map(doc=>[
      docLink(state,doc.id),fill(doc.author,state),el('time',{class:'mono'},fill(doc.date,state)),
      doc.id==='journal-7'&&state.done.includes('journal-repair')?'복원됨':
        doc.id==='journal-7'&&items.some(item=>item.id==='journal-repair')?button('복원',()=>go('trash',{task:'journal-repair'})):
        restore&&restore.need?.includes(doc.id)?button('백업 재연결',()=>go('trash',{task:restore.id})):'열람',
    ])):el('p',{class:'muted'},'표시할 삭제 자료가 없습니다.')));
  }
  else if (isCollection(view.menu)) parts.push(collection(state,view.menu,docs,undefined,id=>dispatch({type:'read',id})));
  else if (docs.length || !parts.length) parts.push(panel(collectionLabels[view.menu]??'관련 자료',recordsTable(state,docs,view.menu)));
  return el('div',{class:view.menu==='exit'?'exit-layout':''},...parts);
}
function start(company:string,player:string) {
  const settings=cleanSettings({company,player});
  if (!settings) return '두 이름을 공백이나 제어문자 없이 1~60자로 입력해 주세요.';
  saved=newSave(settings,saved?.endings);
  supportTaskId=undefined;
  startScreen=false;message='';drafts.clear();composingMail=undefined;mailDrafts.clear();persist();render();
}
function render(followChat=false) {
  if (!saved || startScreen) {
    app.replaceChildren(setupScreen(el('h2',{},'업무 환경 설정'),el('p',{},'이 게임의 기업과 업무 시스템은 허구입니다.'),
      storageError&&el('p',{class:'error',role:'alert'},storageError),
      identityForm('성운산업','',start),saved&&button('기존 업무 계속',()=>{startScreen=false;render();}),
      !saved&&storageError&&storage&&button('손상된 저장 초기화',()=>confirmAction('저장 초기화','이 브라우저의 손상된 게임 저장을 삭제합니다.',reset),'danger')));
    return;
  }
  const state=saved.game, nav=menus.find(([key])=>key===state.view.menu);
  const workspaceTop=app.querySelector<HTMLElement>('#main')?.scrollTop??0;
  const navigationTop=app.querySelector<HTMLElement>('.rail')?.scrollTop??0;
  const viewKey=JSON.stringify([state.runId,state.view.menu,state.view.task,state.view.document,state.view.query]);
  const sameView=app.getAttribute('data-view-key')===viewKey;
  const previousChatTop=sameView&&!followChat?app.querySelector<HTMLElement>('.chat-log')?.scrollTop:undefined;
  const scrollState=sameView
    ? Array.from(app.querySelectorAll<HTMLElement>('#main .panel-body, #main .record-items'),node=>node.scrollTop)
    : [];
  app.setAttribute('data-view-key',viewKey);
  const toggleHeader=(type:NonNullable<typeof headerOverlay>)=>{
    headerOverlay=headerOverlay===type?undefined:type;
    render();
    document.querySelector<HTMLElement>(type==='profile'?'.profile':'.header-alert')?.focus();
  };
  const alerts=iconButton('bell','알림',()=>toggleHeader('alerts'));
  alerts.classList.add('header-alert');
  alerts.setAttribute('aria-expanded',String(headerOverlay==='alerts'));
  paintAlertButton(alerts,state);
  const titles={search:'통합 검색',profile:'세션 관리',alerts:'알림',ending:'종료 처리'};
  const title=nav?.[1]??titles[state.view.menu as keyof typeof titles]??'업무 홈';
  const messenger=state.view.menu==='messages'&&(!state.view.task||!!state.view.document);
  const brand=el('button',{type:'button',class:'brand',click:()=>go('home')},
    el('span',{class:'brand-mark mono','aria-hidden':'true'},'0'),el('span',{class:'brand-words'},el('strong',{},state.settings.company),
      ' ',el('small',{class:'mono'},'GROUPWARE')));
  const profileButton=iconButton('person',state.terminal==='E04'?'미등록 사용자':state.settings.player+' · 2024017',()=>toggleHeader('profile'));
  profileButton.classList.add('profile');
  profileButton.setAttribute('aria-expanded',String(headerOverlay==='profile'));
  app.replaceChildren(el('header',{class:'top'},brand,searchBox(state),
    el('div',{class:'header-actions'},el('time',{class:'mono'},virtualTime(state)),alerts,profileButton,headerMenu(state))),
    el('div',{class:'shell'},sidebar(state),
      el('main',{id:'main',class:'workspace'+(state.view.menu==='origin'?' terminal':'')+(messenger?' messenger-view':''),tabindex:-1},
      el('h1',{class:'sr-only'},title),
      storageError&&el('p',{class:'error',role:'alert',tabindex:-1},storageError),
      message&&el('p',{class:invalid?'error':'notice',role:invalid?'alert':'status',tabindex:-1},fill(message,state)),currentView(state))),
    el('div',{class:'toast',role:'status'},toastMessage),...(supportOpen?[supportOverlay(state)]:[]));
  document.querySelector<HTMLDialogElement>('[data-document-dialog]')?.showModal();
  document.querySelector<HTMLDialogElement>('[data-support-dialog]')?.showModal();
  if(scrollState.length) app.querySelectorAll<HTMLElement>('#main .panel-body, #main .record-items').forEach((node,index)=>{
    node.scrollTop=scrollState[index]??0;
  });
  const workspace=app.querySelector<HTMLElement>('#main');
  if(workspace&&sameView) workspace.scrollTop=workspaceTop;
  const navigation=app.querySelector<HTMLElement>('.rail');
  if(navigation) navigation.scrollTop=navigationTop;
  const history=app.querySelector<HTMLElement>('.chat-log');
  if(history) history.scrollTop=previousChatTop??history.scrollHeight;
  if(state.view.menu==='profile'&&state.view.query) {
    const section=['settings','restore','endings','session'].indexOf(state.view.query);
    if(section>=0) window.requestAnimationFrame(()=>document.querySelectorAll('.profile-view > section')[section]?.scrollIntoView({block:'nearest'}));
  }
}
persist();
render();
