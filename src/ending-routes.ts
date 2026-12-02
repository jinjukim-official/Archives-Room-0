import type {Chapter,Document,Game,Task} from './model.js';
import {approval,did,document,flag,mail,message,people,select} from './content.js';
import {makePerson,playerId} from './people.js';
const successorId='EMP-2026036';
const canExit=(s:Game)=>s.authority==='delegate'&&!s.released&&!s.flags.audit_source_lost&&
  s.flags.death_trigger_removed&&s.policy.auto&&s.people[playerId]?.status==='재직'&&s.people[playerId].dependent;
const managesSelf=(s:Game)=>s.authority==='delegate'&&!s.released&&s.people[playerId]?.dependent;
const is=(id:Game['terminal'])=>(s:Game)=>s.terminal===id;
function individualExit(s:Game,assign:boolean) {
  const player=s.people[playerId];
  if(assign) s.flags.successor_assigned=true;
  const successor=makePerson('윤한결','2026036','제0기록관리실','재직',true);
  successor.history.push(assign?'현재 담당자가 후임 지정':'관리실 공석 자동 발령');
  s.people[successorId]=successor;
  player.dependent=false;player.team='경영지원본부';
  player.history.push('원본 동일 유지 이관 · 공석 자동 발령 대상 제외 · 일반 인사 퇴실 승인');
  s.flags.individual_exit_exception=true;
  s.released=true;s.terminal=assign?'E02':'E01';
  return {message:'제한적 원본 이관과 인사총무팀 퇴실을 승인했습니다.'};
}
const complianceDocs:Document[]=[
  approval('permanent-offer','감사실 전담 담당자 전환 제안','이현석','2026.12.02 10:50',
    '제11~14항에 따른 조사 제한에 동의한 인원을 대상으로 기록관리 담당자의 근무 형태를 영구 전담으로 바꿉니다. 전환 시 신규 담당자 지정은 중단합니다. 기존 담당자의 개인 퇴실 권한과 종료 예정일은 회수합니다. 수신자의 명시 승인 전까지 적용하지 않습니다.',
    {show:flag('audit_complied'),links:['rules8']}),
  mail('permanent-notice','[확정] 영구 전담 인사 발령','감사실','2026.12.02 10:51',
    '회사는 귀하의 성실함을 영구히 기억하겠습니다. 발령은 기간 제한 없이 유지됩니다. 문서 정합성 검토 업무는 매일 이월됩니다. 근무 종료 요청은 수신하지 않습니다.',
    {show:is('E03'),to:'{{playerName}}'}),
  document('permanent-tasks','미처리 업무 대장 · 영구 담당','ARC SYSTEM','2026.12.02 10:52',
    '담당자 {{playerName}}\n기존 미처리 1,742건\n오늘 예정 1,742건\n퇴실 권한 없음\n\n정기 이월 기준: 현재 발령 종료 예정일 없음. 업무 처리 종료 이후에도 담당 세션을 유지합니다.',
    {show:is('E03')}),
];
const complianceTasks:Task[]=[
  {id:'audit-comply',title:'감사실 개정 지시 준수 의사 제출',text:'감사실에 8차 조사 제한을 따르겠다는 의사를 제출합니다. 이 단계에서는 근무 형태가 바뀌지 않습니다.',
    menu:'approvals',required:false,repeatable:true,available:s=>!s.flags.audit_complied&&!s.released,need:['rules-notice','rules8'],
    hints:['개정 지시 접수와 영구 전환의 최종 결재는 별도입니다.','8차 전문의 조사 금지 항목을 읽으세요.','의사를 제출한 뒤 전환 제안을 열어 승인 또는 취소를 선택할 수 있습니다.'],
    succeed(s){s.flags.audit_complied=true;return {message:'감사실의 전담 담당자 전환 제안이 도착했습니다.'};}},
  {id:'audit-cancel',title:'전담 전환 의사 철회',text:'감사실의 영구 담당자 전환 제안을 철회합니다. 조사 업무로 돌아갈 수 있습니다.',
    menu:'approvals',required:false,repeatable:true,available:s=>!!s.flags.audit_complied&&!s.released,
    hints:['제안 상태에서는 신청을 철회할 수 있습니다.','전환 제안의 적용 조건을 확인하세요.','철회를 제출하고 오늘 예정 업무로 돌아가세요.'],
    succeed(s){s.flags.audit_complied=false;return {message:'전담 전환 의사를 철회했습니다.'};}},
  {id:'ending-permanent',title:'영구 담당자 전환 최종 승인',text:'감사실의 영구 전담 전환을 승인합니다. 승인된 담당자의 근무 종료 기한과 퇴실 권한이 회수됩니다.',
    menu:'approvals',required:false,danger:true,available:s=>!!s.flags.audit_complied&&!s.released,need:['permanent-offer'],
    hints:['근무 형태 변경의 영향 범위를 확인하세요.','감사실의 전담 담당자 전환 제안에서 최종 기한과 권한을 보세요.','승인하면 영구 담당자로 지정됩니다. 조사 업무를 이어가려면 이 화면을 나가거나 제안을 철회하세요.'],
    confirm:'퇴실 권한을 회수하고 영구 담당자로 지정합니다.',
    succeed(s){s.flags.permanent_holder=true;s.terminal='E03';return {message:'퇴실 권한이 회수되었습니다.'};}},
];
const selfDocs:Document[]=[
  document('personal-exit-guide','개인 퇴실용 원본 이관 안내','일반 인사총무팀','2026.12.02 17:01',
    '현 담당자가 운영 종료 전에 개인 퇴실을 원할 때는 위임 권한으로 일반 인사 이관의 예외를 접수할 수 있습니다. 원본 ID는 유지하며 본인을 공석 자동 발령 대상에서 제외합니다.\n\n개인 승인과 원본 이관은 한 결재에서 반영합니다. 관리실 운영 상태 및 다른 종속 인사 원본은 유지됩니다. 공석은 자동 지정하거나, 승인 전에 본인이 별도 후보를 지정할 수 있습니다.',
    {show:did('death-clear-check'),links:['origin-transfer','successor-card']}),
  people('successor-card','담당자 후보 · 윤한결','인사총무팀','2026.12.02 17:02',
    '윤한결 / 사번 2026036 / EMP-2026036\n경영지원본부 사원. 담당 후보 상태, 본인 알림 미송신.\n\n후임을 직접 지정하는 경우 일반 인사팀은 신규 수신자에게 기존 그룹웨어 계정으로 발령을 전달합니다. 인수인계 자료의 일반 사본은 대상 부서에서 확인할 수 없습니다.',
    {show:did('death-clear-check')}),
  mail('individual-exit-receipt','[승인] 인사 이관 및 당일 퇴실','인사총무팀','2026.12.02 17:08',
    'EMP-2024017의 일반 인사 이관과 당일 업무 종료를 승인했습니다. 기존 관리실의 공석은 처리되었습니다. {{playerName}} 님은 다음 근무일에 경영지원본부에서 근무하십시오.',
    {show:s=>s.terminal==='E01'||s.terminal==='E02',to:'{{playerName}}',afterRelease:true}),
  message('successor-auto','윤한결 · 신규 업무 문의','윤한결','2026.12.03 08:57',
    '제0기록관리실이라는 부서가 어디인지 아세요? 발령 파일에 전임자가 없다고 되어 있거든요.',
    {show:is('E01'),afterRelease:true}),
  message('successor-manual','윤한결 · 인수인계 요청','윤한결','2026.12.03 08:57',
    '인수인계 자료가 없어서요. 접속하실 수 있으면 어느 부서로 가야 하는지 알려주세요.\n\n[전송 실패] 상대 사용자가 존재하지 않습니다.',
    {show:is('E02'),afterRelease:true}),
  message('unknown-npc','한서윤 · 비등록 문의','한서윤','2026.12.02 16:58',
    '실례지만 누구신가요? 사번과 계정 주소로 발령 기록을 찾을 수 없습니다. 신규 등록 접수에서 확인 요청을 보내 주세요.',
    {show:is('E04'),afterRelease:true}),
  document('unregistered-receipt','신규 등록 신청 접수증','일반 인사총무팀','2026.12.02 17:00',
    '접수: 임시 신청 TEMP-2024017. 등록 심사 대기 중입니다. 기존 인사 원본을 참조할 수 없습니다. 이 신청으로 새 인사 원본이 확정되지 않습니다.',
    {show:did('unregistered-application'),afterRelease:true}),
  mail('duplicate-person','[원본 충돌] 사번 2024017','ARC SYSTEM','2026.12.02 16:58',
    '사번 2024017에 EMP-2024017과 EMP-2026999가 등록됐습니다. 요청 1: EMP-2024017이 EMP-2026999 삭제 신청. 요청 2: EMP-2026999가 EMP-2024017 삭제 신청. 어느 쪽도 일반 인사 원본으로 확정할 수 없습니다.',
    {show:is('E05'),to:'{{playerName}}'}),
  message('duplicate-chat','사번 2024017 · 접속 두 건','ARC SYSTEM','2026.12.02 17:00',
    'EMP-2024017\n저 사람은 제가 아닙니다.\n\nEMP-2026999\n그쪽이 먼저 삭제 신청을 취소해 주세요. 제가 이 주소를 먼저 썼습니다.',
    {show:is('E05')}),
  mail('loop-receipt','[발령 중계] 특수 승인 및 공석 처리','ARC SYSTEM','2026.12.03 00:00',
    '사망 보고서 ARC-0219-{{attempt}} 한 건이 확정되었습니다. 조건 발생: 업무 종료 요청 접수. 인사 상태: 사망. 공석 처리: EMP-2024017 원본 백업 읽기 성공. 다음 발령 접수 번호의 차수 {{next}}.',
    {show:is('E06'),to:'기록관리 발령 중계'}),
];
const selfTasks:Task[]=[
  {id:'ending-normal',title:'본인만 이관하고 인사총무팀 퇴실',text:'위임된 제한적 정책 예외로 본인 원본을 이관하고 개인 퇴실을 승인합니다. 다른 원본은 관리실에 남고 공석은 자동 발령됩니다.',
    menu:'exit',required:false,danger:true,after:['death-clear-check'],available:canExit,need:['personal-exit-guide','death-clear','origin-transfer'],
    hints:['사망 연결이 해제된 경우 개인 이관 예외를 신청할 수 있습니다.','개인 퇴실 안내에서 자동 발령과 관리실 운영 범위를 확인하세요.','개인 퇴실을 승인하면 본인만 이관됩니다. 운영 종료를 원하면 다음 업무를 받으세요.'],
    confirm:'관리실을 운영 상태로 남기고 본인의 원본 이관 및 퇴실만 승인합니다.',
    succeed:s=>individualExit(s,false)},
  {id:'ending-successor',title:'후임자 지정 후 개인 퇴실',text:'운영을 유지하되 자동 지정 대신 가상의 후보를 후임으로 지정하고 본인의 이관을 승인합니다.',
    menu:'exit',required:false,danger:true,after:['death-clear-check'],available:canExit,need:['personal-exit-guide','successor-card','death-clear'],
    fields:[select('successor','후임 후보',[['none','지정 보류'],[successorId,'윤한결 · 사번 2026036 · EMP-2026036']],successorId)],
    hints:['후임은 현재 담당자와 다른 원본을 가진 직원입니다.','후임 후보 인사 자료와 개인 퇴실 안내를 확인하세요.','윤한결 EMP-2026036을 지정한 뒤 승인하면 같은 결재에서 본인 퇴실이 처리됩니다.'],
    confirm:'윤한결을 후임자로 지정하고 본인의 원본 이관 및 업무 종료를 승인합니다.',
    succeed:s=>individualExit(s,true)},
  {id:'ending-unregistered',title:'본인 인사 원본 영구 삭제',text:'본인의 EMP-2024017 인사 원본을 삭제합니다. 개인 퇴실 절차와 별개입니다.',
    menu:'origin',required:false,danger:true,available:managesSelf,need:['death-person','origin-rights'],
    hints:['사라지는 것은 발령이 아니라 본인의 인사 원본입니다.','본인 원본과 권한 안내의 영구 삭제 범위를 확인하세요.','삭제하면 미등록 상태가 됩니다. 원상 재개는 삭제 직전 세션을 복원하세요.'],
    confirm:'EMP-2024017 원본을 영구 삭제합니다. 인사 기록에서 이름이 사라지고 정상 퇴실은 처리되지 않습니다.',
    succeed(s){const p=s.people[playerId];p.status='삭제';p.restored=false;p.dependent=false;p.history.push('원본 관리 권한으로 영구 삭제');s.terminal='E04';s.released=true;return {message:'기존 인사 원본을 삭제했습니다.'};}},
  {id:'unregistered-application',title:'신규 등록 신청 접수',text:'인사총무팀에 원본을 찾을 수 없다는 확인 요청을 보냅니다. 가상의 임시 접수 번호가 생성됩니다.',
    menu:'exit',required:false,postEnding:'E04',hideWhenDone:true,available:is('E04'),
    hints:['원본이 없으면 현재 업무를 종료할 인사 결재자가 지정되지 않습니다.','한서윤의 비등록 문의 회신을 확인하세요.','임시 접수를 보낼 수 있습니다. 기존 업무에 돌아가려면 세션 복원을 이용하세요.'],
    need:['unknown-npc'],succeed:()=>({message:'등록 신청을 임시 접수했습니다. 일반 인사 문서함에서 접수증을 확인할 수 있습니다.'})},
  {id:'ending-duplicate',title:'본인 사번으로 신규 원본 발급',text:'현재 사번과 사용자명으로 새로운 원본을 생성합니다. 기존 원본과 분리된 인사 기록이 새로 생깁니다.',
    menu:'origin',required:false,danger:true,available:managesSelf,need:['death-person','origin-rights','seo-help'],
    hints:['신규 발급은 기존 원본 복구와 다른 종류입니다.','신규 등록 도움말에서 같은 사번의 충돌을 확인하세요.','신규 원본을 발급하면 별도 인물로 확정됩니다. 계속 진행하려면 발급을 취소하세요.'],
    confirm:'EMP-2026999를 발급합니다. 기존 EMP-2024017도 사번 2024017을 사용하고 있습니다.',
    succeed(s){
      const duplicate=makePerson('{{playerName}}','2026999','기록관리 신규 발령','충돌',true,false);
      duplicate.number='2024017';s.people[duplicate.id]=duplicate;s.people[playerId].status='충돌';s.terminal='E05';
      return {message:'같은 사번을 주장하는 서로 다른 두 원본이 확정됐습니다.'};
    }},
];
const epilogueDocs:Document[]=[
  document('epilogue-letter','나에게_보내는_메일.txt','{{playerName}}','2026.12.03',
    '이 파일을 읽고 있다면 성공한 거겠지. 처음에는 나만 나가고 싶었고, 나중에는 전부 없애고 싶었어. 그런데 없었던 일로 만드는 건 해결하는 게 아니더라. 이제 기록하지 않아도 되는 일까지 기억하려고 애쓰지 않았으면 좋겠어. 퇴근해.\n\n내가 남긴 실패 기록은 {{failures}}번. 이 문서는 개인 문서함에서 따로 보존했어.',
    {source:'일반 그룹웨어 개인 문서함',afterRelease:true,show:s=>s.terminal==='E07'&&s.epilogue!=='locked',links:['epilogue-seo']}),
  message('epilogue-seo','서은채 · 복직 인사','서은채','2026.12.03 08:58',
    '안녕하세요. 인사총무팀 서은채입니다. 사번과 사물함 열쇠가 둘 다 원래 번호로 나왔어요. 일하는 사람들 이름을 다시 보는 중입니다. 오늘은 제 사서함으로 메일을 보내셔도 돼요.\n\n개인 문서함에 남은 임시 업무 세션의 보존 기간은 오늘 만료됩니다. 사건 증거는 이미 특별감사에 보존돼 있습니다.',
    {afterRelease:true,show:s=>s.terminal==='E07'&&s.epilogue!=='locked',links:['ordinary-audit']}),
  document('epilogue-expired','보존 기간 만료 · 정리 영수증','일반 그룹웨어 개인 문서함','2026.12.03 09:00',
    '과거 임시 업무 세션 사본 정리가 완료되었습니다. 현재 인사정보와 독립 보존된 사건 기록은 유지됩니다. 사용자 설정, 업무 체크포인트, 엔딩 이력은 이번 결재의 대상이 아닙니다.',
    {afterRelease:true,show:s=>s.epilogue==='done',links:['epilogue-letter','ordinary-audit']}),
];
const epilogueTasks:Task[]=[
  {id:'epilogue-clean',title:'보존 기간 만료 · 임시 업무 세션 정리',text:'개인 문서함의 자기 메일과 복직 메시지를 확인하고 가상 임시 업무 세션의 보존 만료를 승인하세요.',
    menu:'exit',need:['epilogue-letter','epilogue-seo'],available:s=>s.terminal==='E07'&&s.epilogue==='open',
    hints:['보존 기간이 끝난 것은 임시 업무 세션입니다.','개인 문서함의 자기 메일과 서은채의 인사를 확인하세요.','정리를 승인하면 이야기 속 임시 세션 정리가 완료됩니다. 엔딩 이력은 세션 관리에서 다시 볼 수 있습니다.'],
    actionLabel:'임시 세션 정리 승인',confirm:'가상 임시 세션 사본을 정리합니다. 이 브라우저의 저장과 엔딩 이력은 보존됩니다.',
    succeed(s){s.archivedAttempts=[];s.assignmentResets=[];s.epilogue='done';return {message:'보존 기간 만료. 임시 업무 세션을 정리했습니다.'};}},
];
export function withEndingRoutes(chapter:Chapter):Chapter {
  const routes=chapter.id===4?[complianceDocs,complianceTasks] as const:
    chapter.id===7?[selfDocs,selfTasks] as const:chapter.id===8?[epilogueDocs,epilogueTasks] as const:undefined;
  return routes?{...chapter,documents:[...chapter.documents,...routes[0]],tasks:[...chapter.tasks,...routes[1]]}:chapter;
}
