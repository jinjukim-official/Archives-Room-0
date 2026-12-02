import test from 'node:test';
import assert from 'node:assert/strict';
import {createEngine,newSave,validateCatalog,matches} from '../dist/js/engine.js';
import {fill} from '../dist/js/format.js';
import {decode,loadSave,storageKey,writeSave} from '../dist/js/store.js';
const doc=(id,show)=>({id,show,title:id,body:'점검 원문',author:'시설',date:'2026.12.02',menu:'docs'});
const fixture=[{id:0,title:'접수',documents:[doc('A'),doc('B',s=>s.done.includes('correct'))],tasks:[
  {id:'correct',title:'확정 정정',text:'원문과 결재 대조',menu:'docs',need:['A'],hints:['방향','위치','조작'],
    fields:[{id:'choice',label:'근거',kind:'single',choices:[{id:'replace',label:'대체'},{id:'wrong',label:'추가'}],answer:'replace'}],
    wrong:'정정 절차가 필요합니다.',
    succeed(s){s.records.X={id:'X',state:'정정'};return {message:'확정 대체'};}},
  {id:'follow',title:'후속 업무',text:'메일 확인',menu:'mail',need:['B'],after:['correct'],hints:['방향','위치','조작']},
]},{id:1,title:'다음 장',documents:[doc('secret')],tasks:[]}];
const engine=createEngine(fixture);
const fresh=()=>newSave({company:'  성운산업 ',player:'<연구원>'});
test('정정, 메일 개방, 후속 업무, 저장과 복원',()=>{
  let s=fresh();
  const run=event=>{const result=engine.dispatch(s,event);s=result.save;return result;};
  assert.deepEqual(validateCatalog(fixture),[]);
  assert.deepEqual(engine.activeTasks(s.game).map(t=>t.id),['correct']);
  assert.equal(run({type:'read',id:'B'}).ok,false);
  assert.equal(run({type:'task',id:'correct',answers:{choice:'replace'}}).ok,false);
  assert.equal(run({type:'read',id:'A'}).ok,true);
  assert.equal(run({type:'task',id:'correct',answers:{choice:'wrong'}}).ok,false);
  assert.match(s.game.failures.correct,/정정/);
  assert.equal(run({type:'hint',id:'correct'}).save.game.hints.correct,1);
  assert.equal(run({type:'task',id:'correct',answers:{choice:'replace'}}).ok,true);
  assert.equal(s.game.records.X.state,'정정');
  assert.equal(run({type:'task',id:'correct',answers:{choice:'replace'}}).ok,false);
  assert.equal(engine.search(s.game,'secret').length,0);
  assert.equal(engine.search(s.game,'점 검').length,2);
  assert.equal(run({type:'read',id:'B'}).ok,true);
  assert.equal(run({type:'task',id:'follow'}).ok,true);
  const encoded=JSON.stringify(s);
  s=decode(encoded);
  assert.equal(run({type:'advance'}).ok,true);
  assert.equal(s.game.chapter,1);
  assert.equal(run({type:'restore',id:'chapter-0'}).ok,true);
  assert.equal(s.game.done.length,0);
});
test('입력, 버전 이전, 손상 및 저장 공간 오류',()=>{
  const storage=new Map();
  const port={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  port.setItem(storageKey,JSON.stringify({version:0,settings:{company:' 성운산업 ',player:'서은채'}}));
  assert.equal(loadSave(port).save.game.settings.company,'성운산업');
  assert.equal(fill('{{playerName}} {{attempt}}',fresh().game),'<연구원> 08');
  assert.ok(writeSave({setItem(){throw Error();}},fresh()).includes('실패'));
  port.setItem(storageKey,'{"version":1}');
  assert.ok(loadSave(port).error);
});
test('DAG 독립 순서, 잘못된 순서 및 중복 배제',()=>{
  const field={id:'order',label:'순서',kind:'order',choices:['a','b','c'].map(id=>({id,label:id})),edges:[['a','c'],['b','c']]};
  assert.equal(matches(field,['a','b','c'],fresh().game),true);
  assert.equal(matches(field,['b','a','c'],fresh().game),true);
  assert.equal(matches(field,['c','a','b'],fresh().game),false);
  assert.equal(matches(field,['a','a','c'],fresh().game),false);
});
