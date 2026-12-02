import type {Chapter,Field,Game} from './model.js';
import {approval,did,document,flag,mail,message,opts,order,origin,pick,select} from './content.js';
import {closureProblems,statistics} from './closing.js';
import {candidateId,parkId,playerId,roster,seoId,victims,yunId} from './people.js';
const delegate=(s:Game)=>s.authority==='delegate'&&!s.released&&!s.flags.audit_source_lost;
const applicableVictims=(s:Game)=>victims.filter(p=>!s.people[p.id].restored);
const restoreField:Field={
  id:'origins',label:'이번에 복구할 피해자 원본을 모두 선택하세요.',kind:'multiple',
  choices:s=>opts([
    ...applicableVictims(s).map(p=>[p.id,p.name+' · '+p.team+' · '+p.id] as [string,string]),
    ['EMP-2004017','이현석 · 감사실 · EMP-2004017'],['EMP-2018031','한서윤 · 인사총무팀 · EMP-2018031'],
    ['TMP-SEO-20261202','서은채 B · TMP-SEO-20261202 · 임시 후보'],
  ]),
  answer:s=>applicableVictims(s).map(p=>p.id),
};
const transferTaskFields=[
  select('minimum','설립 원본의 최소 담당자 수',[['one','1명 유지'],['zero','0명으로 변경']],'zero'),
  select('auto','공석 시 자동 발령',[['on','자동 발령 유지'],['off','자동 발령 중지']],'off'),
  select('issuer','운영 종료 이후 개인 퇴실 결재자',[['archive','제0기록관리실'],['audit','감사실'],['personnel','일반 인사총무팀']],'personnel'),
  select('left','폐쇄 직전 상태 검증',[['ignore','잔존 원본을 자동 삭제'],['zero','잔존 종속 원본 0건이어야 승인']],'zero'),
  select('holder','마지막 담당자 이관과 정책 적용 방식',[
    ['first','먼저 담당자를 이관하고 나중에 정책 정정'],['atomic','정책 정정과 마지막 담당자 이관을 한 결재에서 적용'],
  ],'atomic'),
];
export const chapter8:Chapter={
  id:8,title:'최종 기록 확정',advance:false,
  documents:[
    mail('final-offer','[ARC SYSTEM] 운영 종료 사전 검증','ARC SYSTEM','2026.12.02 17:45',
      '사망 보고서 연동 해제와 현 담당자 정상 상태를 확인했습니다. 설립 원본에 따라 운영 종료 절차를 제안합니다.\n\n종속 인원을 일반 인사 원장에 이관하기 전에 폐쇄하면 자료와 사람의 원본이 소실됩니다. 회사의 책임을 입증할 독립 사본, 복구해야 할 원본, 종료 이후 승인 주체를 검증하십시오.',
      {to:'{{playerName}}',links:['final-guide','final-roster','origin-founder']}),
    origin('final-guide','운영 종료 결재 지침 · ORG-000','ARC 원본 운영','2026.12.02 17:45',
      '일반 감사에 조작 및 사건 기록의 읽기 전용 원본 사본을 접수합니다. 출처가 관리실에만 연결되어 있으면 종료 검증 시 보존으로 인정하지 않습니다.\n피해자 원본 복구, 서은채 원본 복구, 미확정 등록 후보 조정은 독립 업무입니다. 그 세 업무를 마치고 동일 원본을 이관하십시오.\n마지막 담당자 이관과 설립 정책 변경은 같은 결재로 적용합니다. 최소 인원 0 / 자동 발령 중지 / 일반 인사총무팀 승인 / 잔존 종속 0 검증.\n기록관리실 운영 종료 시 위임을 폐기합니다. 개인 업무 종료는 운영 종료 후 일반 인사팀에 요청합니다.',
      {ref:'ORG-000-GUIDE',links:['origin-transfer','origin-founder','final-roster','final-queue']}),
    origin('final-roster','이관 확인용 독립 원본 명세','일반 인사 대장','2026.12.02 17:46',
      '확인 기준 15건: 사건 피해자 12명, 대기 중인 서은채, 윤도현, 현재 담당자. 기록이 손상되지 않았다면 원본별 기존 ID를 유지합니다.\n피해자마다 승인 대기·재직이 섞여 있을 수 있습니다. 아래 표에서 현재 상태를 확인하고 복구 대상을 확정합니다.',
      {source:'일반 인사팀 검증 사본',bodyFor:s=>[
        '종속 원본 '+statistics(s).dependent+'건 / 사건 피해 원본 '+statistics(s).victimsRestored+'건 복구 확인',
        ...roster.map(id=>{const p=s.people[id];return id+'  '+p.name+'  '+p.status+'  '+(p.dependent?'종속':'일반 인사 보존');}),
        '\n피해자 명단 지급 검증 기준 12명. 박정우 선복구 건을 중복 집계하지 않습니다.',
      ].join('\n'),links:['i-payroll','i-reconstructed','seo-backup','origin-id']}),
    document('final-queue','복구 대기열 및 생성 제한 비교표','일반 인사총무팀','2026.12.02 17:46',
      '복구 대상 A  EMP-2016028 / 원본 키 S21-48C / 백업 통신 복구 대기\n미확정 후보 B  TMP-SEO-20261202 / 기존 원본 없음 / 기록만 따로 보존 후 생성 해제\n추가 확정 원본 EMP-2026998이 별도로 존재하는 경우: 같은 사번 주장을 분리하여 기존 ID를 유지한 채 사번만 재배정하고 이관합니다. 신규 원본을 다시 만들거나 기존 서은채 원본을 지우지 마십시오.',
      {links:['seo-help','seo-log','origin-transfer']}),
    document('final-copy-receipt','독립 보존 영수증 · 사건 및 승인 권한','일반 감사 문서함','2026.12.02 17:48',
      '특별감사 예비 접수 SG-2026-1203. ARC-0007 보고서 세 건과 통합 정정, 지급 명세, 인사 전이 증거, 출입 사본, 감사실 조작 및 자동 결재 관련 변경 로그를 독립 저장했습니다.\n\n저장 위치 일반 감사 문서함. 소장 부서의 운영 여부에 따라 지워지지 않습니다. 해당 사람들의 인사 정정은 이 영수증과 별도 결재입니다.',
      {show:flag('evidence_preserved'),afterRelease:true,links:['audit-independent','i-reconstructed','incident-a','incident-b','incident-c',
        'i-payroll','i-stop','i-outage','i-deletion','p-a','p-b','p-exit','p-chat','p-approval','p-check','death-audit','death-trigger','death-policy']}),
    approval('final-sign','최종 이관 및 설립 정책 승인 내역','원본 관리 위임','2026.12.02 18:02',
      'ORG-000 정정. 최소 0명 / 공석 자동 발령 비활성화 / 일반 인사팀 업무 종료 승인 / 잔존 종속 0 확인.\n\n위임 원본 검증 후 각 대상의 기존 원본 ID를 유지하여 일반 인사 대장으로 이관했습니다. 마지막 담당자 이관과 정책 변경 시점은 동일합니다. 운영 종료가 승인될 때까지 위임이 유효합니다.',
      {show:flag('persons_transferred'),ref:'ORG-000',afterRelease:true,links:['final-copy-receipt']}),
    document('ordinary-audit','[공지] 기록 관련 특별감사 안내','일반 감사 접수','2026.12.02 18:12',
      '특별감사 SG-2026-1203을 개시합니다. 시설 사고 보고와 인사 원장 정정에 관련된 독립 사본을 일반 감사 문서함에 접수했습니다. 근무 중 증거를 보존한 임직원은 일반 절차에 따라 특별감사팀으로 연락하시기 바랍니다.',
      {show:flag('archive_closed'),afterRelease:true,aliases:['공지'],links:['final-copy-receipt']}),
    message('ordinary-han','한서윤 · 당일 인사 퇴실 안내','한서윤','2026.12.02 18:12',
      '혹시 오늘 연차 사용하셨나요? 오전부터 메신저가 연결이 안 되시더라고요. 오늘은 그냥 퇴근하시고 내일 뵙겠습니다.\n\n퇴실 승인은 인사총무팀으로 보내 주시면 됩니다. 오늘 근무 처리에 누락이 없는지도 제가 확인해 둘게요.',
      {show:flag('archive_closed'),afterRelease:true}),
  ],
  tasks:[
    {id:'final-copy',title:'사건 및 권한 조작 증거 독립 보존',text:'사건 정정 및 조작 자료를 일반 감사 문서함에 별도 보관하세요. 원본 복구·이관보다 먼저 처리합니다.',menu:'origin',available:delegate,
      need:['final-offer','i-reconstructed','i-payroll','audit-independent','death-audit'],
      hints:['기록관리실에서만 읽히는 증거는 폐쇄에 취약합니다.','사건 정정본과 원본 명단, 감사 접수 자료를 확인하세요.','위 자료를 일반 감사 문서함에 독립 보존하고 영수증을 확인하세요.'],
      succeed(s){s.flags.evidence_preserved=true;return {message:'사건 및 권한 조작 증거를 일반 감사 문서함에 독립 보존했습니다.'};}},
    {id:'final-plan',title:'운영 종료 절차 초안 배열',text:'서로의 결과에 선행할 필요가 없는 업무는 어느 순서로 배치해도 됩니다. 마지막 담당자 이관과 정책 정정은 한 업무입니다.',
      menu:'origin',available:delegate,need:['final-guide','origin-founder','origin-transfer','final-roster','final-queue'],
      fields:[order('plan','처리 순서',[
        ['close','운영 종료 검증 및 승인'],['seo','서은채 기존 원본 복구'],['safe','일반 인사팀 최종 업무 종료'],
        ['victims','피해자 기존 원본 복구'],['apply','정책 정정과 동일 원본 이관 동시 적용'],
        ['candidate','후보 B 독립 보관 및 활성 생성 중지'],['copy','사건과 권한 조작 증거 독립 보존'],
      ],[['copy','seo'],['copy','victims'],['copy','candidate'],['seo','apply'],['victims','apply'],['candidate','apply'],['apply','close'],['close','safe']])],
      hints:['폐쇄 전 필요한 권한·출처·이관 순서를 나누어 보세요.','설립 원본과 운영 종료 지침의 선행 조건을 확인하세요.','보존 → 피해자·서은채·후보 처리(서로 자유 순서) → 정책 정정과 이관의 단일 결재 → 폐쇄 → 일반 인사 퇴실입니다.'],
      wrong:'독립 보존은 복구·후보 처리 전에, 세 처리는 이관 전에 와야 합니다. 인사팀 퇴실은 폐쇄 이후입니다.'},
    {id:'final-restore-victims',title:'피해자 기존 원본 복구 결재',text:'지급 원본 명단과 현재 상태를 대조해 남은 피해자 원본을 복구하세요. 이미 정상인 박정우는 다시 결재할 필요가 없습니다.',menu:'queue',
      available:delegate,after:['final-copy'],need:['final-roster','i-payroll','final-copy-receipt'],fields:[restoreField],confirm:'선택된 피해자의 기존 원본을 재직 상태로 정정합니다.',
      hints:['현재 복구 필요 인원은 피해자 원본 12명에서 선복구된 사람을 뺀 수입니다.','지급 대장과 이관 명세가 원본의 근거입니다.','명세의 12명 가운데 미복구된 기존 원본을 모두 선택하고 서은채·감사실·인사팀 사번은 제외하세요.'],
      wrong:'원본 집합이 지급 명세의 미복구 피해자와 일치하지 않습니다.',
      succeed(s,a){
        for(const id of a.origins as string[]) {
          const p=s.people[id];p.status='재직';p.restored=true;p.history.push('원본 '+id+' 복구 및 인사 상태 정정');
        }
        s.flags.park_restored=s.people[parkId].restored;
        if (s.records['ARC-0217-B']?.state!=='확정') {
          s.records['ARC-0217-A']={id:'ARC-0217-A',state:'정정'};s.records['ARC-0217-B']={id:'ARC-0217-B',state:'확정'};
        }
        s.flags.victims_restored=true;
        return {message:'피해자 12명의 원본과 재직 상태를 확인했습니다.'};
      }},
    {id:'final-restore-seo',title:'서은채 기존 원본 복구 결재',text:'대기열에서 2021년 원본 스냅샷과 일치하는 복구 대상을 선택하세요.',menu:'queue',available:delegate,
      after:['final-copy'],need:['final-queue','seo-backup','seo-pay'],
      fields:[select('original','서은채가 사용하는 기존 원본',[
        ['TMP-SEO-20261202','TMP-SEO-20261202 · 현재 후보'],['EMP-2026998','EMP-2026998 · 신규 원본 후보'],[seoId,'EMP-2016028 · 2021년 급여 원본'],
      ],seoId)],
      hints:['계정 표시명과 원본 식별번호를 구분하세요.','백업 스냅샷과 급여대장에서 같은 원본 번호를 확인하세요.','대기 중인 EMP-2016028의 기존 원본을 복구하세요.'],
      wrong:'급여대장과 백업에 있는 기존 연결을 선택하세요.',
      confirm:'이 복구는 새 원본을 생성하지 않고 기존 서은채를 복원합니다.',
      succeed(s){if(!s.queue.includes(seoId))return {complete:false,message:'ARC-0218 원본 대기열 접수를 확인하세요.'};
        const p=s.people[seoId];p.status='재직';p.restored=true;p.history.push('EMP-2016028 대기열에서 기존 원본 복구');
        return {message:'서은채의 기존 원본을 복구했습니다.'};}},
    {id:'final-candidate',title:'복제 후보 보존 및 생성 기능 해제',text:'미확정 후보의 기록을 독립 보관하고 생성 기능을 해제합니다. 이미 확정한 원본이 있다면 사번 충돌도 함께 해소해야 합니다.',menu:'queue',available:delegate,
      after:['final-copy'],need:['final-queue','seo-log','origin-transfer'],
      fields:[{id:'resolution',label:'후보 처리 방식',kind:'single',choices:s=>opts(s.candidate==='conflict'?[
        ['reassign','EMP-2026998 원본 유지 · 사번 2026998로 분리 · B 생성 해제'],['erase','기존 서은채 또는 추가 원본 삭제'],['leave','기존 사번 2016028을 함께 유지'],
      ]:[['preserve','미확정 기록 독립 보존 · 자동 생성 해제'],['erase','후보 기록 모두 폐기'],['create','새 원본 추가 확정']]),
      answer:s=>s.candidate==='conflict'?'reassign':'preserve'}],
      hints:['확정된 추가 원본이 있다면 별도 인물입니다.','복구 대기열 비교표와 동일 원본 이관 안내를 보세요.','후보 자료를 보존하고 생성을 중지하세요. 이미 확정된 추가 원본이 있으면 원본 유지와 번호 재배정을 선택하세요.'],
      wrong:'기존 원본을 유지하고 식별 충돌을 제거하는 방식이 필요합니다.',
      confirm:'임시 후보를 독립 보존합니다. 확정한 별도 원본이 있다면 기존 원본을 유지하고 사번을 분리합니다.',
      succeed(s){
        const candidate=s.people[candidateId];
        if(candidate){candidate.number='2026998';candidate.status='재직';candidate.restored=true;candidate.team='인사총무팀';candidate.history.push('기존 원본 유지 · 사번 중복 해소');}
        s.candidate='disabled';return {message:'후보 자료를 독립 보존했고 생성 기능을 해제했습니다.'};
      }},
    {id:'final-transfer',title:'원본 이관 및 설립 정책 정정 통합 결재',text:'최소 인원, 자동 발령, 유효한 퇴실 결재자와 잔존 검증을 설정하세요. 마지막 담당자 이관이 정책 정정과 함께 적용됩니다.',
      menu:'origin',available:delegate,after:['final-plan','final-copy','final-restore-victims','final-restore-seo','final-candidate'],
      need:['final-guide','final-roster','origin-founder','origin-transfer','final-copy-receipt'],fields:transferTaskFields,
      confirm:'일반 인사 대장으로의 원본 이관과 설립 정책 정정을 한 건으로 적용합니다. 조건이 맞지 않으면 아무 상태도 바뀌지 않습니다.',
      hints:['마지막 담당자를 먼저 이관하면 기존 정책에 따라 재발령됩니다.','설립 원본과 동일 원본 이관 안내를 함께 확인하세요.','최소 0, 자동 발령 중지, 일반 인사총무팀, 잔존 0, 마지막 이관 동시 적용을 선택하세요.'],
      wrong:'승인 보류. 최소 인원·자동 발령·승인 주체·잔존 검증·동시 적용을 확인하세요.',
      succeed(s){
        const pending=Object.values(s.people).filter(p=>p.dependent);
        if(s.authority!=='delegate'||!s.flags.evidence_preserved||!s.flags.death_trigger_removed||
          s.candidate!=='disabled'||statistics(s).conflicts||!roster.every(id=>s.people[id]?.dependent)||
          pending.some(p=>!p.restored||p.status!=='재직')) {
          return {complete:false,message:'복구, 증거 보존, 사망 연결 해제, 후보 처리 또는 원본 검증에 누락이 있습니다. 해당 업무를 재검토하거나 세션을 복원하세요.'};
        }
        s.policy={minimum:0,auto:false,exit:'personnel',requireZero:true};
        for(const p of pending) {
          p.dependent=false;
          if(p.id===playerId||p.id===yunId)p.team='경영지원본부';
          if(p.id===seoId)p.team='인사총무팀';
          p.history.push('기존 원본 '+p.id+' 일반 인사 시스템 이관');
        }
        s.flags.persons_transferred=true;
        s.flags.auto_assignment_off=true;
        s.flags.exit_authority_changed=true;
        s.records['ORG-000']={id:'ORG-000',state:'정정'};
        return {message:'정책 정정과 마지막 담당자 이관을 완료했습니다. 종속 원본 0건. 폐쇄 승인까지 위임은 유지됩니다.'};
      }},
    {id:'final-close',title:'운영 종료 검증 및 폐쇄 승인',text:'폐쇄 전 잔존 원본과 확정 상태를 확인하세요. 규정에 맞지 않으면 남은 업무를 알려 주고 결재를 중단합니다.',
      menu:'approvals',available:delegate,need:['final-offer','final-guide'],confirm:'폐쇄 사전 검증을 실행합니다. 모든 항목이 충족될 경우 운영을 종료합니다.',
      hints:['운영 종료는 사람의 원본이 이관된 뒤에 가능합니다.','최종 이관 및 설립 정책 승인 내역과 독립 보존 영수증을 확인하세요.','종속 0, 정상 원본 15건, 충돌 0, 사망 연계 해제, 증거와 정책을 검사한 뒤 폐쇄를 승인하세요.'],
      succeed(s){
        const problems=closureProblems(s);
        if(problems.length)return {complete:false,message:'폐쇄 보류. 남은 업무 '+problems.join(' / ')};
        s.flags.archive_closed=true;s.released=true;s.authority='closed';
        return {message:'제0기록관리실 운영을 종료했습니다. 일반 인사총무팀에서 업무 종료를 받으세요.'};
      }},
    {id:'final-exit',title:'인사총무팀으로 정상 퇴근 요청',text:'관리실 운영이 종료되었습니다. 일반 인사총무팀에 당일 업무 종료를 접수하세요.',
      menu:'exit',after:['final-close'],available:s=>s.released&&s.flags.archive_closed&&!s.terminal,
      need:['ordinary-audit','ordinary-han'],actionLabel:'최종 퇴근',confirm:'일반 인사총무팀에 업무 종료를 제출합니다.',
      hints:['관리실 폐쇄와 당일 업무 종료는 별도 승인입니다.','일반 공지와 한서윤의 회신을 확인하세요.','최종 퇴근을 누르고 일반 인사총무팀의 승인을 확인하세요.'],
      succeed(s){if(s.policy.exit!=='personnel'||!s.flags.archive_closed||statistics(s).dependent)return {complete:false,message:'업무 종료 승인 정책을 확인하세요.'};
        s.terminal='E07';return {message:'인사총무팀 업무 종료 승인.'};}},
  ],
};
