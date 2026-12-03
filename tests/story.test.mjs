import test from 'node:test';
import assert from 'node:assert/strict';
import {driver,engine} from './driver.mjs';
import {fill,virtualTime} from '../dist/js/format.js';
import {decode} from '../dist/js/store.js';
test('프롤로그 발령, 조직도, 반려, 수칙, 배정',()=>{
  const d=driver();
  assert.equal(virtualTime(d.game),'2026.12.02 08:57');
  assert.equal(d.perform({type:'read',id:'rules7'}).ok,false);
  assert.equal(engine.search(d.game,'전임자').length,1);
  d.task('appointment');
  d.task('assignment-deny');
  assert.match(fill(engine.docById.get('deny-assignment').body,d.game),/7회/);
  assert.match(engine.docById.get('han-first').body,/메시지가 삭제되었습니다/);
  d.task('office-enter');
  d.task('desk-check');
  assert.equal(d.game.people['EMP-2024017'].team,'기록관리팀');
  assert.match(engine.docById.get('rules7').body,/10\. 본 관리실/);
  assert.match(fill(engine.docById.get('assignment').body,d.game),/ARC-2024017-08/);
  if (engine.chapters.length>1) assert.equal(d.game.chapter,1);
});
test('발령 메일에 직접 답장하면 반려 회신이 늦게 도착하고 첨부 수칙으로 이어진다',()=>{
  const d=driver();
  assert.equal(engine.taskById.has('han-inquiry'),false);
  d.read('assignment');
  assert.equal(d.perform({type:'read',id:'han-first'}).ok,false);
  assert.equal(d.perform({type:'reply',id:'assignment',text:' '}).ok,false);
  assert.equal(d.perform({type:'reply',id:'assignment',text:'발령을 확인해 주세요.'}).ok,true);
  assert.equal(d.perform({type:'reply',id:'assignment',text:'두 번째 문의'}).ok,false);
  assert.equal(d.game.replyDue.assignment,4000);
  assert.equal(d.game.read['han-first'],undefined);
  assert.equal(d.perform({type:'read',id:'rules7'}).ok,false);
  d.tick(2999);
  assert.equal(d.perform({type:'receive-reply',id:'assignment'}).ok,false);
  assert.equal(engine.search(d.game,'인사발령 문의 회신').length,0);
  const loaded=driver(decode(JSON.stringify(d.save)));
  loaded.perform({type:'view',view:{menu:'home'}});
  loaded.tick(3000);
  assert.equal(loaded.perform({type:'receive-reply',id:'assignment'}).ok,true);
  assert.equal(loaded.game.read['han-first'],undefined);
  loaded.read('han-first');
  assert.equal(loaded.game.read['han-first'],1);
  assert.equal(loaded.game.chatReplies.assignment,'발령을 확인해 주세요.');
  assert.equal(loaded.perform({type:'receive-reply',id:'assignment'}).ok,false);
  loaded.read('rules7');
  loaded.task('appointment');
});

test('이전 메신저 문의가 전송 대기 중인 저장은 받은 메일에서 이어진다',()=>{
  const old=driver();
  old.read('assignment');
  old.save.game.done.push('appointment');
  old.save.game.chatReplies={'han-first':'발령을 확인해 주세요.'};
  old.save.game.replyDue={'han-first':4000};
  const loaded=driver(decode(JSON.stringify(old.save)));
  loaded.tick(3000);
  assert.equal(loaded.perform({type:'receive-reply',id:'han-first'}).ok,true);
  loaded.read('han-first');
  loaded.task('office-enter');
});

test('ARC-0217 대체 정정 및 오답별 복원',()=>{
  for (const [decision,record,status] of [['retain','폐기','사망'],['append','충돌','충돌'],['discard','폐기','사망']]) {
    const d=driver();d.reach(1);
    assert.equal(d.game.records['ARC-0217-A'].state,'확정');
    d.task('park-decide',{decision},false);
    assert.equal(d.game.records['ARC-0217-B'].state,record);
    assert.equal(d.game.people['EMP-2017042'].status,status);
    if (decision==='retain') d.task('park-fallback');
    assert.equal(d.game.flags.park_resolved,decision==='retain'?true:undefined);
    d.task('park-decide');
    assert.equal(d.game.people['EMP-2017042'].status,'재직');
    assert.equal(d.game.records['ARC-0217-A'].state,'정정');
    assert.equal(d.game.records['ARC-0217-B'].state,'확정');
    assert.equal(d.game.flags.park_restored,true);
  }
});

test('서은채 원본과 복제, 접근 권한 및 삭제 복구',()=>{
  const d=driver();d.reach(1);
  d.task('park-decide',{decision:'retain'},false);
  d.task('park-fallback');d.next();
  assert.equal(d.game.flags.park_restored,undefined);
  assert.equal(d.game.chapter,2);
  d.task('seo-process',{a:'now',b:'isolate'},false);
  assert.equal(d.game.people['EMP-2016028'].restored,false);
  d.task('seo-process',{a:'delete',b:'delete'},false);
  assert.equal(d.game.candidate,'deleted');
  d.task('seo-process',undefined,false);
  d.task('seo-reimport');
  assert.equal(d.game.candidate,'draft');
  d.task('seo-process');
  assert.equal(d.game.candidate,'isolated');
  assert.deepEqual(d.game.queue,['EMP-2016028']);
  assert.equal(d.game.people['EMP-2016028'].status,'삭제');
  d.task('seo-archive');
  if (engine.chapters.length>3) assert.equal(d.game.chapter,3);
});
test('서은채 신규 등록은 별도 원본이며 체크포인트에서 복원',()=>{
  const d=driver();d.reach(2);
  d.task('seo-process',{a:'new',b:'isolate'},false);
  assert.equal(d.game.people['EMP-2026998'].number,'2016028');
  assert.equal(d.game.people['EMP-2016028'].status,'삭제');
  assert.equal(d.game.candidate,'conflict');
  assert.equal(d.perform({type:'restore',id:'danger-seo-process'}).ok,true);
  assert.equal(d.game.people['EMP-2026998'],undefined);
  d.task('seo-process');
});

test('ARC-0007 사건 순서, 12명 대조, 분류와 미래 회신',()=>{
  const d=driver();
  d.reach(2);
  assert.equal(engine.search(d.game,'조사 범위 초과').length,0);
  d.reach(3);
  d.task('incident-order',{order:['death']},false);
  d.task('incident-order');
  d.task('incident-roster',{missing:['EMP-2016028']},false);
  d.task('incident-roster');
  d.task('incident-claims');
  d.task('incident-submit',{result:'erase'},false);
  d.read('i-discard');
  d.task('incident-submit');
  assert.equal(d.game.flags.incident_verified,true);
  assert.equal(d.game.records['ARC-0007-A'].state,'확정');
  assert.equal(d.game.records['ARC-0007-R2'].state,'확정');
  const reply=engine.docById.get('i-reply');
  assert.equal(reply.date,'2026.12.03');
  assert.equal(fill(reply.author,d.game),'서은채');
  d.task('incident-reply');
  assert.equal(Object.values(d.game.people).filter(p=>p.dependent).length,15);
});

test('수칙 전문과 분류, 검색 제한 후 첨부 원문 유지',()=>{
  const d=driver();d.reach(4);
  d.task('rules-open');
  assert.ok(engine.search(d.game,'1998 초판').some(doc=>doc.id==='rules1'));
  d.task('rules-classify',{'rule-1':'protect'},false);
  d.task('rules-classify');
  assert.equal(d.game.flags.rules_verified,true);
  assert.ok(!engine.search(d.game,'1998 초판').some(doc=>doc.id==='rules1'));
  assert.equal(d.perform({type:'read',id:'rules1'}).ok,true);
  d.task('rules-trash');
  if (engine.chapters.length>5) assert.equal(d.game.chapter,5);
});

test('7차 일지 복원, 발령 식별, 세션 삭제 복구 및 접속 종료',()=>{
  const d=driver();d.reach(5);
  d.task('journal-repair');
  d.task('session-identity',{person:'EMP-2024017',current:'ARC-2024017-07',previous:'ARC-2024017-08'},false);
  d.task('session-identity');
  d.task('session-delete');
  assert.equal(d.game.flags.session_dropped,true);
  d.task('session-preserve',undefined,false);
  d.task('session-restore');
  d.task('session-preserve');
  assert.equal(d.game.flags.previous_logs_saved,true);
  d.task('session-close');
  assert.equal(d.game.flags.previous_session_closed,true);
  d.task('session-reply');
  if (engine.chapters.length>6) assert.equal(d.game.chapter,6);
});

test('최초 원본 읽기 권한과 위임, 거절 후 재협의',()=>{
  const d=driver();d.reach(6);
  assert.equal(d.game.authority,'staff');
  assert.equal(d.perform({type:'read',id:'origin-founder'}).ok,false);
  assert.equal(d.perform({type:'task',id:'origin-find',answers:{id:'EMP-1998000',proof:['paper','log']}}).ok,false);
  d.task('origin-find',{id:' emp-1998000 ',proof:['paper','log']});
  assert.equal(d.game.authority,'read');
  d.task('origin-delegate',{proposal:'new'},false);
  d.read('yun-declined');
  assert.equal(d.game.authority,'read');
  d.task('origin-delegate');
  assert.equal(d.game.authority,'delegate');
  d.task('origin-policy');
  if (engine.chapters.length>7) assert.equal(d.game.chapter,7);
});

test('사망 설정과 보고서 상태의 분리, 증거 보존, 권한 회수 및 반려',()=>{
  const d=driver();d.reach(6);
  assert.equal(d.perform({type:'task',id:'audit-revoke'}).ok,false);
  d.reach(7);
  d.task('death-reject-first',undefined,false);
  assert.equal(d.game.report,'regenerated');
  assert.equal(d.game.flags.death_link_disabled,undefined);
  d.task('death-contest');
  d.task('audit-copy');
  d.task('audit-delete');
  assert.equal(d.game.flags.audit_source_lost,true);
  assert.equal(d.perform({type:'read',id:'death-audit'}).ok,false);
  assert.equal(d.perform({type:'restore',id:'danger-audit-delete'}).ok,true);
  assert.equal(d.game.flags.audit_source_lost,undefined);
  d.task('audit-revoke');
  assert.equal(d.game.people['EMP-2004017'].status,'재직');
  d.task('death-disable');
  assert.equal(d.game.flags.death_trigger_removed,undefined);
  d.task('death-reject');
  assert.equal(d.game.report,'rejected');
  assert.equal(d.game.flags.death_trigger_removed,true);
  assert.equal(d.perform({type:'task',id:'death-exit-trap'}).ok,false);
  d.task('death-clear-check');
});
test('발령 삭제로 인한 공석과 활성 사망 연동 퇴실을 구분',()=>{
  const d=driver();d.reach(7);
  d.task('appointment-erase');
  assert.equal(d.game.chapter,0);
  assert.equal(d.game.attempt,9);
  assert.deepEqual(d.game.assignmentResets,[8]);
  assert.equal(d.save.endings.length,0);
  assert.equal(d.perform({type:'restore',id:'danger-appointment-erase'}).ok,true);
  d.task('death-exit-trap');
  assert.equal(d.game.terminal,'E06');
  assert.equal(d.game.people['EMP-2024017'].status,'사망');
});

test('폐쇄 차단, 독립 절차 순서, 복구 및 원자 이관',()=>{
  const d=driver();d.reach(8);
  d.task('final-close',undefined,false);
  assert.match(d.game.failures['final-close'],/잔존 종속 0건/);
  assert.equal(d.perform({type:'task',id:'final-transfer'}).ok,false);
  d.task('final-plan',{plan:['copy','candidate','seo','victims','apply','close','safe']});
  d.task('final-copy');d.task('final-restore-seo');d.task('final-candidate');d.task('final-restore-victims');
  const before=structuredClone(d.game.people);
  d.task('final-transfer',{minimum:'zero',auto:'off',issuer:'personnel',left:'zero',holder:'first'},false);
  assert.equal(d.game.policy.minimum,1);
  assert.deepEqual(d.game.people,before);
  d.task('final-transfer');
  assert.deepEqual(d.game.policy,{minimum:0,auto:false,exit:'personnel',requireZero:true});
  assert.equal(Object.values(d.game.people).filter(p=>p.dependent).length,0);
  assert.equal(Object.keys(d.game.people).length,17);
  assert.equal(d.game.authority,'delegate');
  d.task('final-close');
  assert.equal(d.game.released,true);
  assert.equal(d.game.authority,'closed');
  assert.equal(engine.menuVisible(d.game,'origin'),false);
  assert.ok(engine.search(d.game,'특별감사').length);
  assert.equal(d.perform({type:'read',id:'origin-founder'}).ok,false);
  d.task('final-exit');
  assert.equal(d.game.terminal,'E07');
});
test('이전 박정우 미복구 및 확정 복제 후보 분기에서 최종 복구',()=>{
  const d=driver();d.reach(1);
  d.task('park-decide',{decision:'append'},false);
  d.task('park-fallback');
  d.reach(2);d.task('seo-process',{a:'new',b:'isolate'},false);
  d.reach(8);
  assert.equal(Object.values(d.game.people).filter(p=>p.dependent).length,16);
  d.task('final-copy');d.task('final-plan');d.task('final-restore-victims');d.task('final-restore-seo');d.task('final-candidate');
  assert.equal(d.game.people['EMP-2017042'].status,'재직');
  assert.equal(d.game.flags.park_restored,true);
  assert.equal(d.game.people['EMP-2026998'].number,'2026998');
  d.task('final-transfer');d.task('final-close');d.task('final-exit');
  assert.equal(d.game.terminal,'E07');
});

test('정상 퇴근, 후임자, 영구 보존, 미등록, 충돌 엔딩 및 복원 이력',()=>{
  const d=driver();d.reach(4);
  d.task('audit-comply');d.task('audit-cancel');
  assert.equal(d.perform({type:'task',id:'ending-permanent'}).ok,false);
  d.task('audit-comply');d.task('ending-permanent');
  assert.equal(d.game.terminal,'E03');
  assert.ok(engine.visibleDocs(d.game).some(doc=>doc.id==='permanent-notice'));
  assert.equal(d.perform({type:'restore',id:'danger-ending-permanent'}).ok,true);
  d.reach(7);
  d.task('ending-unregistered');
  assert.equal(d.game.terminal,'E04');
  d.task('unregistered-application');
  assert.equal(d.game.terminal,'E04');
  assert.equal(d.perform({type:'restore',id:'danger-ending-unregistered'}).ok,true);
  d.task('ending-duplicate');
  assert.equal(d.game.terminal,'E05');
  assert.equal(d.game.people['EMP-2026999'].number,'2024017');
  assert.equal(d.perform({type:'task',id:'death-exit-trap'}).ok,false);
  assert.equal(d.perform({type:'restore',id:'danger-ending-duplicate'}).ok,true);
  d.task('death-contest');d.task('audit-copy');d.task('audit-revoke');d.task('death-disable');d.task('death-reject');d.task('death-clear-check');
  d.task('ending-normal');
  assert.equal(d.game.terminal,'E01');
  assert.equal(d.game.people['EMP-2024017'].dependent,false);
  assert.equal(d.game.policy.auto,true);
  assert.equal(d.perform({type:'restore',id:'danger-ending-normal'}).ok,true);
  d.task('ending-successor');
  assert.equal(d.game.terminal,'E02');
  assert.equal(d.game.flags.successor_assigned,true);
  assert.deepEqual(d.save.endings.map(e=>e.id),['E03','E04','E05','E01','E02']);
});
test('8→9→10차 발령, 동적 헤더, 업무 일지 및 이전 세션 일치',()=>{
  const d=driver();
  for (const expected of [9,10,11]) {
    d.reach(7); d.task('death-exit-trap');
    assert.equal(d.game.terminal,'E06');
    assert.equal(d.perform({type:'repeat'}).ok,true);
    assert.equal(d.game.attempt,expected);
    assert.equal(d.game.people['EMP-2024017'].status,'재직');
    assert.match(fill(engine.docById.get('assignment').body,d.game),new RegExp('ARC-2024017-'+String(expected).padStart(2,'0')));
  }
  d.reach(5);
  assert.match(fill(engine.docById.get('session-log').body,d.game),/슬롯 2 · ARC-2024017-10/);
  const repeats=engine.docById.get('journal-repeats');
  for (const id of ['08','09','10']) assert.match(fill(repeats.bodyFor(d.game),d.game),new RegExp('ARC-2024017-'+id));
  assert.deepEqual(d.save.endings.map(e=>e.attempt),[8,9,10]);
});
test('에필로그는 E07 재접속 후 열리고 임시 세션 정리 후 저장 이력 유지',()=>{
  const d=driver();
  assert.equal(d.perform({type:'read',id:'epilogue-letter'}).ok,false);
  d.reach(8);
  for(const id of ['final-copy','final-plan','final-restore-victims','final-restore-seo','final-candidate','final-transfer','final-close','final-exit']) d.task(id);
  assert.equal(d.perform({type:'read',id:'epilogue-letter'}).ok,false);
  assert.equal(d.perform({type:'resume'}).ok,true);
  assert.equal(d.game.epilogue,'open');
  d.task('epilogue-clean');
  assert.equal(d.game.epilogue,'done');
  assert.equal(d.game.terminal,'E07');
  assert.equal(d.save.endings.length,1);
  assert.ok(d.save.checkpoints.length>0);
  assert.equal(d.perform({type:'resume'}).save.game.epilogue,'done');
});
