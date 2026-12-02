import type {Game} from './model.js';
import {roster,seoId,victims} from './people.js';
export function statistics(s:Game) {
  const registered=Object.values(s.people);
  const conflictNumbers=new Set<string>();
  const claims=new Set<string>();
  for (const person of registered) {
    if (person.status==='삭제') continue;
    if (claims.has(person.number)||person.status==='충돌') conflictNumbers.add(person.number);
    claims.add(person.number);
  }
  return {
    victimsRestored:victims.filter(p=>s.people[p.id]?.restored && s.people[p.id]?.status==='재직').length,
    transferred:roster.filter(id=>s.people[id]?.restored && !s.people[id]?.dependent).length,
    dependent:registered.filter(p=>p.dependent).length,
    conflicts:conflictNumbers.size,
  };
}
export function closureProblems(s:Game) {
  const stats=statistics(s);
  const problems:string[]=[];
  if(s.authority!=='delegate') problems.push('위임 원본 관리 권한 확보');
  if(s.flags.audit_source_lost||!s.flags.audit_evidence_preserved||!s.flags.evidence_preserved||!s.flags.incident_verified) problems.push('사건 및 권한 조작 증거 독립 보존');
  if(!s.flags.death_trigger_removed||s.report!=='rejected'||!s.flags.audit_rights_revoked) problems.push('부당 설정 권한 회수, 사망 연결 해제 및 종결 반려');
  if(stats.victimsRestored!==victims.length||!s.people[seoId]?.restored) problems.push('피해자 및 서은채의 기존 원본 복구');
  if(stats.conflicts||s.candidate!=='disabled') problems.push('후보 B 보존·생성 중지 및 확정 후보의 동일 사번 충돌 해소');
  if(!s.done.includes('final-plan')) problems.push('폐쇄 업무 절차 초안 검증');
  if(stats.dependent||stats.transferred!==roster.length||!s.flags.persons_transferred) problems.push('동일 원본 이관 완료와 잔존 종속 0건 확인 (현재 '+stats.dependent+'건)');
  if(s.policy.minimum!==0||s.policy.auto||s.policy.exit!=='personnel'||!s.policy.requireZero) problems.push('최소 0명, 공석 발령 중지, 일반 인사팀 승인, 잔존 0 검증 정책 적용');
  return problems;
}
