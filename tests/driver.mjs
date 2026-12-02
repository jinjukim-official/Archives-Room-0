import assert from 'node:assert/strict';
import {createEngine,fieldChoices,newSave} from '../dist/js/engine.js';
import {chapters} from '../dist/js/catalog.js';
export const engine=createEngine(chapters);
export function correct(task,game) {
  const answers={};
  for (const field of task.fields??[]) {
    if (field.kind==='order') {
      const ids=fieldChoices(field,game).map(o=>o.id);
      const values=[];
      while (ids.length) {
        const index=ids.findIndex(id=>!(field.edges??[]).some(([first,last])=>last===id && !values.includes(first)));
        assert.ok(index>=0);
        values.push(ids.splice(index,1)[0]);
      }
      answers[field.id]=values;
    } else {
      answers[field.id]=typeof field.answer==='function'?field.answer(game):field.answer;
    }
  }
  return answers;
}
export function driver(save=newSave({company:'하늘 & 연구',player:'서은채'})) {
  const perform=event=>{const result=engine.dispatch(save,event);save=result.save;return result;};
  const read=id=>assert.equal(perform({type:'read',id}).ok,true,'read '+id);
  const task=(id,answers,expected=true)=>{
    const spec=engine.taskById.get(id);
    assert.ok(spec,'unknown task '+id);
    for (const doc of engine.remaining(save.game,spec)) read(doc);
    const result=perform({type:'task',id,answers:answers??correct(spec,save.game)});
    assert.equal(result.ok,expected,id+' '+result.message);
    return result;
  };
  const next=()=>assert.equal(perform({type:'advance'}).ok,true);
  const reach=chapter=>{
    for (let i=0;i<85 && save.game.chapter<chapter;i++) {
      if (engine.ready(save.game)) { next(); continue; }
      const tasks=engine.activeTasks(save.game).filter(t=>t.required!==false && !save.game.done.includes(t.id));
      assert.ok(tasks.length,'교착: '+save.game.chapter+' '+JSON.stringify(save.game.done));
      task(tasks[0].id);
    }
    assert.equal(save.game.chapter,chapter);
  };
  return {read,task,next,reach,perform,get save(){return save;},get game(){return save.game;}};
}
