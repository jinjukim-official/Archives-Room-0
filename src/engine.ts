import type {Answers,Chapter,Document,Event,Field,Game,Menu,Outcome,Save,Settings,Task,View} from './model.js';
import {cleanSettings,fill,normalizeText,virtualTime} from './format.js';
import {makePeople} from './people.js';
const clone = <T>(value:T):T => structuredClone(value);
const baseMenus:Menu[] = ['home','work','mail','messages','docs','people','notes'];
export function makeGame(settings:Settings,attempt=8,archivedAttempts:number[]=[]):Game {
  return {
    runId:globalThis.crypto.randomUUID(),settings,attempt,chapter:0,view:{menu:'home'},read:{},done:[],hints:{},flags:{},failures:{},
    people:makePeople(),records:{},notes:'',marked:[],events:[],candidate:'draft',queue:[],
    policy:{minimum:1,auto:true,exit:'archive',requireZero:false},authority:'staff',report:'pending',
    released:false,epilogue:'locked',archivedAttempts,
  };
}
export function checkpoint(save:Save,id:string,label:string) {
  const point = {id,label,game:clone(save.game)};
  save.checkpoints = [...save.checkpoints.filter(p=>p.id!==id),point].slice(-24);
}
export function newSave(settings:Settings,history:Save['endings']=[]):Save {
  const cleaned=cleanSettings(settings);
  if (!cleaned) throw Error('업무 환경의 이름이 올바르지 않습니다.');
  const save:Save = {version:1,game:makeGame(cleaned),checkpoints:[],endings:history};
  checkpoint(save,'chapter-0','인사 발령 · 시작');
  return save;
}
export function fieldChoices(field:Field,state:Game) {
  return typeof field.choices==='function'?field.choices(state):field.choices ?? [];
}
export function matches(field:Field,value:Answers[string]|undefined,state:Game) {
  if (value===undefined || value==='' || Array.isArray(value)&&!value.length) return !!field.optional;
  const expected = typeof field.answer==='function'?field.answer(state):field.answer;
  const choices = fieldChoices(field,state).map(choice=>choice.id);
  if (field.kind==='text') return typeof value==='string' && typeof expected==='string' && normalizeText(value)===normalizeText(expected);
  if (field.kind==='single') return typeof value==='string' && choices.includes(value) && (expected===undefined || value===expected);
  if (!Array.isArray(value) || new Set(value).size!==value.length || value.some(item=>!choices.includes(item))) return false;
  if (field.kind==='order') return value.length===choices.length &&
    (field.edges??[]).every(([left,right])=>value.indexOf(left)<value.indexOf(right));
  return expected===undefined || Array.isArray(expected) && expected.length===value.length && expected.every(item=>value.includes(item));
}
export function createEngine(chapters:Chapter[],now=Date.now,random=Math.random) {
  const documents = chapters.flatMap(chapter=>chapter.documents.map(document=>({...document,chapter:chapter.id})));
  const tasks = chapters.flatMap(chapter=>chapter.tasks.map(task=>({...task,chapter:chapter.id})));
  const docById = new Map(documents.map(doc=>[doc.id,doc]));
  const taskById = new Map(tasks.map(task=>[task.id,task]));
  function menuVisible(state:Game,menu:Menu) {
    if (state.released) return [...baseMenus,'exit'].includes(menu);
    return baseMenus.includes(menu) || chapters.some(ch=>ch.id<=state.chapter && ch.menus?.includes(menu));
  }
  function canRead(state:Game,doc:Document & {chapter:number}) {
    const afterRelease=typeof doc.afterRelease==='function'?doc.afterRelease(state):doc.afterRelease===true;
    return doc.chapter<=state.chapter && (!state.released || doc.chapter===0 && doc.evidence===false || afterRelease) && (!doc.show || !!doc.show(state));
  }
  function visibleDocs(state:Game,menu?:Menu) {
    return documents.filter(doc=>canRead(state,doc) && (!menu || doc.menu===menu));
  }
  function search(state:Game,query:string) {
    const term = normalizeText(query);
    return term ? visibleDocs(state).filter(doc=>(doc.searchable?.(state)??true) &&
      normalizeText(fill([doc.title,doc.author,doc.to,doc.date,doc.ref,doc.bodyFor?.(state)??doc.body,...doc.aliases??[]].join(' '),state)).includes(term)) : [];
  }
  function showTask(state:Game,task:Task & {chapter:number}) {
    return task.chapter<=state.chapter && task.after?.every(id=>state.done.includes(id))!==false &&
      (!task.available||!!task.available(state)) && !(task.hideWhenDone&&state.done.includes(task.id));
  }
  function activeTasks(state:Game,menu?:Menu) {
    if (state.terminal && state.epilogue!=='open') return tasks.filter(task=>task.postEnding===state.terminal && showTask(state,task) && (!menu || task.menu===menu));
    return tasks.filter(task=>showTask(state,task) && (!menu || task.menu===menu) &&
      (task.chapter===state.chapter || task.required===false && !state.released || state.released && task.available?.(state)));
  }
  function taskDocuments(state:Game,task:Task) {
    return [...new Set([...task.need??[],...task.needFor?.(state)??[]])];
  }
  function remaining(state:Game,task:Task) {
    return taskDocuments(state,task).filter(id=>!Object.hasOwn(state.read,id));
  }
  function ready(state:Game) {
    const chapter = chapters.find(ch=>ch.id===state.chapter);
    return !!chapter && chapter.advance!==false && chapters.some(ch=>ch.id===state.chapter+1) &&
      (chapter.complete?.(state) ?? chapter.tasks.filter(task=>task.required!==false).every(task=>state.done.includes(task.id)));
  }
  function rebasedView(game:Game):View {
    const view = game.view;
    if (view.document) {
      const doc = docById.get(view.document);
      if (!doc || !canRead(game,doc)) return {menu:'home'};
    }
    if (view.task) {
      const task = taskById.get(view.task);
      if (!task || !showTask(game,task)) return {menu:'home'};
    }
    if (isMenu(view.menu) && !menuVisible(game,view.menu)) return {menu:'home'};
    return view;
  }
  function dispatch(source:Save,event:Event,delivered=false):Outcome {
    const save = clone(source), state=save.game;
    const deny = (message:string):Outcome=>({save:source,ok:false,message});
    const ok = (message=''):Outcome=>{
      state.view=rebasedView(state);
      return {save,ok:true,message};
    };
    const log = (target:string)=>{
      state.events.push({type:event.type,target,chapter:state.chapter,at:virtualTime(state)});
      if (state.events.length>600) state.events.splice(0,state.events.length-600);
    };
    const acknowledgeWork=(id:string)=>{
      if(!state.seenWork?.includes(id)) state.seenWork=[...state.seenWork??[],id];
    };
    if (event.type==='view') {
      state.view=event.view;
      if(event.view.task&&activeTasks(state).some(task=>task.id===event.view.task)) acknowledgeWork(event.view.task);
      return ok();
    }
    if (event.type==='settings') {
      const settings = cleanSettings(event.settings);
      if (!settings) return deny('두 이름을 1~60자로 입력해 주세요.');
      state.settings=settings;
      for (const point of save.checkpoints) point.game.settings=settings;
      return ok('업무 환경을 변경했습니다.');
    }
    if (event.type==='restore') {
      const point=save.checkpoints.find(item=>item.id===event.id);
      if (!point) return deny('복원 지점을 찾을 수 없습니다.');
      save.game=clone(point.game);
      const index=save.checkpoints.indexOf(point);
      save.checkpoints=save.checkpoints.slice(0,index+1);
      return {save,ok:true,message:'이전 업무 세션을 복원했습니다.'};
    }
    if (event.type==='resume') {
      if (state.terminal==='E07' && state.epilogue==='locked') {
        state.epilogue='open'; state.view={menu:'home'}; log('epilogue');
      }
      return ok();
    }
    if (event.type==='repeat') {
      if (state.terminal!=='E06') return deny('재발령 기록이 없습니다.');
      save.game=makeGame(state.settings,state.attempt+1,[...state.archivedAttempts,state.attempt]);
      save.game.assignmentResets=state.assignmentResets;
      save.checkpoints=[];
      checkpoint(save,'chapter-0','인사 발령 · 시작');
      return {save,ok:true,message:'인사 발령이 접수되었습니다.'};
    }
    if (event.type==='note') {state.notes=event.text.slice(0,8000);return ok();}
    if (event.type==='read' || event.type==='mark' || event.type==='pin' || event.type==='reply' || event.type==='receive-reply') {
      const doc=docById.get(event.id);
      if (!doc || event.type!=='receive-reply'&&!canRead(state,doc)) return deny('현재 열람할 수 없는 자료입니다.');
      if(event.type==='reply') {
        const reply=event.text.trim();
        if(state.chatReplies?.[doc.id]||doc.mailReply&&
          (state.read[doc.mailReply.response]||state.chatReplies?.[doc.mailReply.response])) return deny('이미 발송했습니다.');
        const canReply=doc.mailReply?!!state.read[doc.id]:!!doc.replyPrompts?.length&&!state.read[doc.id];
        if(!canReply||state.view.document!==doc.id||!reply||reply.length>500)
          return deny('문의 문구를 1~500자로 입력해 주세요.');
        state.chatReplies={...state.chatReplies,[doc.id]:reply};
        state.replyDue={...state.replyDue,[doc.id]:now()+3000+Math.floor(random()*7001)};
        return ok();
      }
      if(event.type==='receive-reply') {
        const due=state.replyDue?.[doc.id];
        if(due===undefined||now()<due) return deny('답변을 기다리는 중입니다.');
        delete state.replyDue![doc.id];
        if(doc.conversation) {
          const task=taskById.get(doc.conversation.task);
          const field=task?.fields?.[0];
          const proposal=state.chatReplies?.[doc.id];
          if(task&&field&&proposal) {
            const result=dispatch(save,{type:'task',id:task.id,answers:{[field.id]:proposal}},true);
            return {...result,ok:true};
          }
        }
        if(doc.replyPrompts?.length&&state.view.document===doc.id) {
          state.read[doc.id]=(state.read[doc.id]??0)+1;
          log(doc.id);
        }
        return ok();
      }
      if (event.type==='mark'||event.type==='pin') {
        if (!state.read[doc.id]) return deny('먼저 원문을 열람해 주세요.');
        const collection=event.type==='mark'?'marked':'pins';
        const items=state[collection]??[];
        if (items.includes(doc.id)) {
          state[collection]=items.filter(id=>id!==doc.id);
          return ok(event.type==='pin'?'모은 자료에서 뺐습니다.':'');
        }
        state[collection]=[...items,doc.id];
        return ok(event.type==='pin'?'개인 업무 노트에 담았습니다.':'');
      }
      if(!doc.replyPrompts?.length||state.read[doc.id]||(state.chatReplies?.[doc.id]&&!state.replyDue?.[doc.id])) {
        state.read[doc.id]=(state.read[doc.id]??0)+1;
        log(doc.id);
      }
      state.view={menu:state.view.menu==='search'?'search':menuVisible(state,doc.menu)?doc.menu:'docs',document:doc.id,task:state.view.task,query:state.view.query,
        returnToWork:state.view.menu==='work'||state.view.returnToWork};
      return ok();
    }
    if (event.type==='advance') {
      if (state.terminal || !ready(state)) return deny('현재 장의 필수 업무를 처리해 주세요.');
      state.chapter+=1;chapters[state.chapter].enter?.(state);state.view={menu:'home'};log(String(state.chapter));
      checkpoint(save,'chapter-'+state.chapter,chapters.find(ch=>ch.id===state.chapter)!.title+' · 시작');
      return ok('다음 업무가 배정되었습니다.');
    }
    const task=taskById.get(event.id);
    if (!task || !showTask(state,task) || !activeTasks(state).some(item=>item.id===task.id)) return deny('현재 처리할 수 없는 업무입니다.');
    if (event.type==='hint') {
      state.hints[task.id]=Math.min(3,(state.hints[task.id]??0)+1);
      return ok();
    }
    if (state.done.includes(task.id)) return deny('이미 처리된 업무입니다.');
    if (remaining(state,task).length) return deny('아래에 표시된 필수 자료를 먼저 열람해 주세요.');
    const answers=event.answers??{};
    if(task.conversation&&!delivered) {
      if(state.view.document!==task.conversation) return deny('메신저 대화에서 제안을 보내 주세요.');
      if(state.replyDue?.[task.conversation]) return deny('답변을 기다리는 중입니다.');
      const field=task.fields?.[0];
      const proposal=field&&answers[field.id];
      if(typeof proposal!=='string'||!field||!fieldChoices(field,state).some(choice=>choice.id===proposal))
        return deny('보낼 제안을 선택해 주세요.');
      state.chatReplies={...state.chatReplies,[task.conversation]:proposal};
      state.replyDue={...state.replyDue,[task.conversation]:now()+3000+Math.floor(random()*7001)};
      return ok();
    }
    acknowledgeWork(task.id);
    const correct=(task.fields??[]).every(field=>matches(field,answers[field.id],state));
    if (task.danger) checkpoint(save,'danger-'+task.id,fill(task.title,state)+' · 처리 전');
    const transition=correct?task.succeed?.(state,answers):task.fail?.(state,answers);
    const complete=transition?.complete ?? correct;
    if (transition?.danger && !task.danger) {
      const point = {...save,game:source.game};
      checkpoint(point,'danger-'+task.id,fill(task.title,source.game)+' · 처리 전');
      save.checkpoints=point.checkpoints;
    }
    const message=transition?.message || (correct?'업무를 처리했습니다.':task.wrong??'선택한 답과 원자료가 일치하지 않습니다. 증거를 다시 확인해 주세요.');
    if (complete) {
      if (!task.repeatable) state.done.push(task.id);
      delete state.failures[task.id];
    } else if (transition || task.wrong) state.failures[task.id]=message;
    log(task.id);
    if (transition?.restart) {
      save.game=makeGame(state.settings,state.attempt+1,[...state.archivedAttempts,state.attempt]);
      save.game.assignmentResets=[...state.assignmentResets??[],state.attempt];
      checkpoint(save,'chapter-0','인사 발령 · 시작');
      return {save,ok:true,message};
    }
    if (state.terminal && !source.game.terminal) {
      save.endings.push({id:state.terminal,attempt:state.attempt,runId:state.runId});
      state.view={menu:'ending'};
    } else if (complete&&!task.conversation) state.view=state.view.menu==='work'?{menu:'work',task:task.id}:{menu:state.released?'home':task.menu};
    if (complete && transition?.advance && ready(state)) {
      state.chapter+=1;
      chapters[state.chapter].enter?.(state);
      state.view={menu:'home'};
      checkpoint(save,'chapter-'+state.chapter,chapters.find(ch=>ch.id===state.chapter)!.title+' · 시작');
    }
    return {save,ok:complete,message};
  }
  return {documents,tasks,docById,taskById,chapters,menuVisible,canRead,visibleDocs,search,showTask,activeTasks,taskDocuments,remaining,ready,
    dispatch:(source:Save,event:Event)=>dispatch(source,event)};
}
export type Engine = ReturnType<typeof createEngine>;
function isMenu(value:View['menu']):value is Menu {
  return !['search','profile','alerts','ending'].includes(value);
}
export function validateCatalog(chapters:Chapter[]) {
  const issues:string[]=[];
  const engine=createEngine(chapters);
  if (new Set(chapters.map(ch=>ch.id)).size!==chapters.length || chapters.some((ch,i)=>ch.id!==i)) issues.push('챕터 순번 오류');
  if (engine.docById.size!==engine.documents.length) issues.push('중복 문서 ID');
  if (engine.taskById.size!==engine.tasks.length) issues.push('중복 업무 ID');
  for (const doc of engine.documents) {
    if (!doc.title.trim() || !doc.body.trim()) issues.push(doc.id+' 문서 전문 누락');
    for (const link of [...doc.links??[],...doc.versions??[]]) if (!engine.docById.has(link)) issues.push(doc.id+' 링크 '+link);
  }
  for (const task of engine.tasks) {
    if (task.hints.length!==3 || task.hints.some(h=>!h.trim())) issues.push(task.id+' 힌트 누락');
    if (task.after?.some(id=>!engine.taskById.has(id))) issues.push(task.id+' 선행 업무 누락');
    if (task.need?.some(id=>!engine.docById.has(id) || engine.docById.get(id)!.chapter>task.chapter)) issues.push(task.id+' 증거 누락');
    const visit = (id:string,path:string[]):boolean => path.includes(id) || (engine.taskById.get(id)?.after??[]).some(next=>visit(next,[...path,id]));
    if (visit(task.id,[])) issues.push(task.id+' 순환 선행');
    for (const field of task.fields??[]) {
      if (Array.isArray(field.choices)) {
        const ids=field.choices.map(choice=>choice.id);
        if (new Set(ids).size!==ids.length) issues.push(task.id+' 중복 선택지');
        if ((field.edges??[]).some(edge=>edge.some(id=>!ids.includes(id)))) issues.push(task.id+' 순서 참조 오류');
        const ordered:string[]=[];
        for (let i=0;i<ids.length;i++) {
          const next=ids.find(id=>!ordered.includes(id) && !(field.edges??[]).some(([before,after])=>after===id && !ordered.includes(before)));
          if (next) ordered.push(next);
        }
        if (ordered.length!==ids.length) issues.push(task.id+' 순환 배열');
      }
    }
  }
  return issues;
}
