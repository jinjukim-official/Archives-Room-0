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
    await home();
    await evaluate('Array.from(document.querySelectorAll("#main details")).forEach(item=>item.open=true)');
    await click(fill(spec.title,state));
    for (const docId of engine.remaining(state,spec)) {
      const doc=engine.docById.get(docId);
      await click(fill(doc.title,state));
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
          await evaluate('(()=>{const list=document.querySelector("ol[aria-label]"); const x='+JSON.stringify(option)+'; while(Array.from(list.children).findIndex(li=>li.dataset.option===x)>'+index+') list.querySelector("[data-option="+x+"] [data-direction=up]").click();})()');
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
