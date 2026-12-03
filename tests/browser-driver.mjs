import {engine,correct} from './driver.mjs';
import {fill} from '../dist/js/format.js';
export function browserDriver(api) {
  const {evaluate,click,wait,assert}=api;
  const readState=()=>evaluate('JSON.parse(localStorage.getItem("archive-zero.save")).game');
  const home=()=>evaluate('document.querySelector(".brand").click()');
  const search=async query=>evaluate('document.querySelector("[name=query]").value='+JSON.stringify(query)+'; document.querySelector("[role=search]").requestSubmit()');
  const task=async (id,answers)=>{
    let state=await readState();
    const spec=engine.taskById.get(id);
    assert.ok(spec,id);
    if(spec.conversation) {
      await evaluate('document.querySelector(\'nav button[aria-label="원본 기록"]\').click()');
      for(const docId of engine.remaining(state,spec).filter(docId=>docId!==spec.conversation)) {
        await click(fill(engine.docById.get(docId).title,state));
        await click('목록으로');
      }
      await evaluate('document.querySelector(\'nav button[aria-label="메신저"]\').click()');
      const thread=engine.docById.get(spec.conversation);
      await evaluate('Array.from(document.querySelectorAll(".record-row")).find(row=>row.getAttribute("aria-label")==='+JSON.stringify(fill(thread.title,state))+').click()');
      const field=spec.fields[0];
      const proposal=(answers??correct(spec,state))[field.id];
      await evaluate('document.getElementsByName('+JSON.stringify(field.id)+')[0].value='+JSON.stringify(proposal));
      await click('보내기');
      assert.ok((await readState()).replyDue[spec.conversation]);
      assert.match(await evaluate('document.querySelector(".chat-controls").innerText'),/답변을 기다리는 중/);
      await wait('!JSON.parse(localStorage.getItem("archive-zero.save")).game.replyDue?.['+JSON.stringify(spec.conversation)+']',12000);
      assert.match(await evaluate('document.querySelector(".chat-log").innerText'),(await readState()).done.includes(id)?/이번에는 믿어 보겠습니다/:/다시 말씀해 주세요/);
      return;
    }
    await home();
    await evaluate('Array.from(document.querySelectorAll("#main details")).forEach(item=>item.open=true)');
    await click(fill(spec.title,state));
    for (const docId of engine.remaining(state,spec)) {
      const doc=engine.docById.get(docId);
      const source=engine.documents.find(item=>item.mailReply?.response===docId);
      if(source&&!engine.canRead(await readState(),doc)) {
        await click(fill(source.title,state));
        if(!(await readState()).replyDue?.[source.id]) {
          await click('메일 회신');
          await click(fill(source.mailReply.prompts[0],state));
          await click('보내기');
        }
        await wait('!JSON.parse(localStorage.getItem("archive-zero.save")).game.replyDue?.['+JSON.stringify(source.id)+']',12000);
      }
      await click(fill(doc.title,state));
      if(doc.replyPrompts?.length&&await evaluate('!!document.querySelector(".chat-compose")')) {
        await evaluate('document.querySelector(".chat-examples summary").click()');
        await click(fill(doc.replyPrompts[0],state));
        await click('보내기');
      }
      if(doc.replyPrompts?.length) await wait('!document.querySelector(".chat-controls")?.innerText.includes("답변을 기다리는 중")',12000);
      await click('업무로 돌아가기');
    }
    state=await readState();
    const values=answers??correct(spec,state);
    for (const field of spec.fields??[]) {
      const value=values[field.id];
      if (value===undefined) continue;
      if (field.kind==='text') {
        await evaluate('(()=>{const input=document.getElementsByName('+JSON.stringify(field.id)+')[0]; input.value='+JSON.stringify(value)+'; input.dispatchEvent(new Event("input",{bubbles:true}));})()');
      } else if (field.kind==='order') {
        for (const [index,option] of value.entries()) {
          await evaluate('(()=>{const x='+JSON.stringify(option)+';const slots=document.querySelector(".timeline-slots");if(slots){document.querySelector("[data-evidence="+x+"]").click();slots.querySelector("[data-slot=\\"'+index+'\\"]").click();return;}const list=document.querySelector("ol[aria-label]");while(Array.from(list.children).findIndex(li=>li.dataset.option===x)>'+index+')list.querySelector("[data-option="+x+"] [data-direction=up]").click();})()');
        }
      } else {
        await evaluate('(()=>{const options=Array.from(document.getElementsByName('+JSON.stringify(field.id)+'));const ids='+JSON.stringify(Array.isArray(value)?value:[value])+';for(const input of options) if(input.checked!==ids.includes(input.value) && (input.type==="checkbox" || ids.includes(input.value))) input.click();})()');
      }
    }
    await click(spec.actionLabel??'업무 제출');
    if (spec.confirm) {
      await wait('!!document.querySelector("dialog[open]")');
      await click('확인');
    }
  };
  const reach=async chapter=>{
    for (let i=0;i<90;i++) {
      const state=await readState();
      if (state.chapter>=chapter) return;
      if (engine.ready(state)) {await home(); await click('다음 업무 받기'); continue;}
      const item=engine.activeTasks(state).find(t=>t.required!==false&&!state.done.includes(t.id));
      assert.ok(item,'업무 없음 Ch.'+state.chapter);
      await task(item.id);
    }
    throw Error('목표 장 진행 실패 '+chapter);
  };
  return {readState,task,reach,search,home};
}
