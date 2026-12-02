import test from 'node:test';
import assert from 'node:assert/strict';
import {driver,engine,correct} from './driver.mjs';
import {validateCatalog,newSave} from '../dist/js/engine.js';
import {cleanSettings,fill,virtualTime} from '../dist/js/format.js';
import {decode} from '../dist/js/store.js';
import {missingVictims,roster,victims} from '../dist/js/people.js';
import {statistics} from '../dist/js/closing.js';

test('콘텐츠 참조, 챕터, ID, 명단, 타임스탬프 정합성',()=>{
  assert.deepEqual(validateCatalog(engine.chapters),[]);
  assert.deepEqual(engine.chapters.map(c=>c.id),[0,1,2,3,4,5,6,7,8]);
  assert.equal(new Set(roster).size,15);
  assert.equal(victims.length,12);
  assert.deepEqual(missingVictims,['EMP-2016022','EMP-2018020','EMP-2019033']);
  const timeline=[['i-memo','18:10'],['i-restore','18:46'],['i-stop','19:05'],['i-outage','19:40'],
    ['i-safety','19:42'],['i-cover','20:10'],['i-close','20:35'],['i-deletion','21:00'],['p-approval','10:30']];
  for (const [index,[id,time]] of timeline.entries())
    assert.equal(engine.docById.get(id).date,(index===8?'2021.11.20':'2021.11.17')+' '+time);
  for (const victim of victims) {
    assert.equal(engine.docById.get('i-payroll').body.split(victim.id).length-1,1);
    assert.equal(engine.docById.get('i-restore').body.includes(victim.id),victim.listed);
  }
  assert.equal(engine.docById.get('rules7').date,'2026.12.03');
  assert.equal(engine.docById.get('origin-founder').ref,'ORG-000');
});
test('모든 필수 업무의 진입, 증거 차단 및 힌트 3단계',()=>{
  const d=driver();
  const completed=new Set();
  for(let i=0;i<72&&!d.game.terminal;i++) {
    const reachable=engine.activeTasks(d.game).filter(t=>t.required!==false&&!d.game.done.includes(t.id));
    if (!reachable.length) {assert.equal(engine.ready(d.game),true,'Ch '+d.game.chapter);d.next();continue;}
    const target=reachable.find(t=>t.id!=='final-close')??reachable[0];
    if (engine.remaining(d.game,target).length) {
      const result=d.perform({type:'task',id:target.id,answers:correct(target,d.game)});
      assert.equal(result.ok,false,target.id+' evidence guard');
    }
    for(const level of [1,2,3]) {
      assert.equal(d.perform({type:'hint',id:target.id}).ok,true);
      assert.equal(d.game.hints[target.id],level);
    }
    d.task(target.id);
    completed.add(target.id);
    assert.equal(decode(JSON.stringify(d.save)).game.runId,d.game.runId);
    if(d.game.terminal) assert.equal(d.game.terminal,'E07');
  }
  assert.equal(d.game.terminal,'E07');
  assert.deepEqual(statistics(d.game),{victimsRestored:12,transferred:15,dependent:0,conflicts:0});
  const receipt=engine.docById.get('final-copy-receipt');
  assert.ok(receipt.links.every(id=>engine.canRead(d.game,engine.docById.get(id))));
  assert.ok(completed.size>25);
  assert.ok(engine.documents.every(doc=>!/(TODO|Lorem ipsum)/.test(doc.body)));
});
test('입력 범위, 제어문자, 토큰 미재치환 및 동명이인',()=>{
  const safe={company:'성운산업',player:'박정우'};
  assert.equal(cleanSettings({company:'   ',player:safe.player}),undefined);
  assert.equal(cleanSettings({company:'성운산업',player:''}),undefined);
  assert.equal(cleanSettings({...safe,company:'가'.repeat(61)}),undefined);
  assert.equal(cleanSettings({...safe,company:'가'.repeat(60)}).company.length,60);
  assert.equal(cleanSettings({...safe,player:'홍\u0000길동'}),undefined);
  const d=driver(newSave({...safe,player:'박정우'}));d.reach(1);
  assert.equal(d.game.people['EMP-2017042'].name,'박정우');
  assert.equal(fill(d.game.people['EMP-2024017'].name,d.game),'박정우');
  assert.notEqual(d.game.people['EMP-2017042'].id,d.game.people['EMP-2024017'].id);
  const marker='{{companyName}} <script>';
  assert.equal(fill('{{playerName}}',newSave({...safe,player:marker}).game),marker);
  assert.equal(virtualTime(d.game),'2026.12.02 09:08');
});
test('손상된 구조를 복원 전에 거절',()=>{
  const original=newSave({company:'성운산업',player:'한서윤'});
  for (const mutation of [
    s=>delete s.game.people['EMP-2017042'],
    s=>s.game.hints={'appointment':7},
    s=>s.game.view={menu:'random'},
    s=>s.game.records={foo:{id:'foo',state:'unknown'}},
    s=>s.checkpoints[0].game.policy.minimum=99,
  ]) {
    const current=structuredClone(original);
    mutation(current);
    assert.throws(()=>decode(JSON.stringify(current)),/저장 형식/);
  }
});
