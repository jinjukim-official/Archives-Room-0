import type {Chapter,Document} from './model.js';
import {did,document,flag,message,pick,select,text,trash} from './content.js';
import {assignmentId,pad} from './format.js';
const journal:[string,string][]=[
 ['지시 준수','받은 문서의 사실 여부는 따로 확인하지 않았다. 증거 보존 요청을 취소하고 감사실 영구 전환 결재에 승인했다. 담당 기한에는 날짜 대신 상시라고 적혔다. 낮 업무가 끝나고도 퇴실 메뉴는 없었다.\n수칙을 모두 지켰는데 퇴실 권한이 없어졌다.'],
 ['발령 거부','발령 메일을 반송하고 업무를 시작하지 않았다. 담당자 자리가 비었을 때 시스템은 인사 대장에서 내 원본을 다시 읽었다. 아침의 본문을 기억하지 못하는데 반송 이력은 한 건 늘었다.\n발령을 거부해도 공석이 되면 다시 지정된다.'],
 ['자기 삭제','인사조회 원본 삭제를 별도 권한으로 승인했다. 메신저에서는 내 이름이 사라졌고 근무 기록에 미등록이라는 말만 남았다. 시스템은 인사 원본 백업에서 옛 키를 다시 읽어 발령했다.\n나를 없애는 것은 퇴근이 아니다.'],
 ['신규 등록','서은채라는 두 대화에 같은 사번이 표시됐다. 없는 사람을 등록하라는 문구대로 처리하자 원본이 다른 사람이 하나 더 생겼다. 둘이 서로 원본이라고 했다. 급여 백업을 먼저 봤어야 했다.\n복구와 신규 등록은 다른 일이다.'],
 ['최초 원본 조회','전산 대장은 종이 대장보다 앞선 08:59의 행을 갖고 있었다. 최초 행에서 사용자 삭제를 시험했지만 권한 검증이 반려했다. 최초 원본은 내 담당자 계정으로 고칠 수 없다.\nEMP-1998000. 최초 등록 인원의 동의가 필요하다.'],
 ['보고서 폐기','감사실 요청에 따라 C의 조사 근거를 폐기했다. 제목만 남은 당사자 원본은 의심할 근거가 없는 자료로 분류됐다. 다음 접속에서는 일반 재무 문서함의 사본만 같은 위치에서 열렸다.\n증거를 관리실 밖에 독립 보존해야 한다.'],
 ['안전 폐쇄 검증','[12.03 00:05] 폐쇄 요청 사전 검증에서 불일치. 이관 전에 담당자 권한을 해제하려 했다. 운영 종료까지 진행되지 않았고 피해자 자료는 그대로다.\n[손상 구간 1]\n[손상 구간 2]\n[12.03 00:08] 현재 연결은 곧 끊긴다. 편집 초안 자동 백업이 살아 있으면 두 구간을 이어 주세요.'],
];
const journalDocs:Document[]=journal.map(([title,body],i)=>trash('journal-'+(i+1),'업무 일지 '+pad(i+1)+' · '+title,'{{playerName}}','2026.12.'+(i%2?'02':'03'),
  '발령 '+assignmentId(i+1)+' · 작성자 원본 EMP-2024017\n독립 세션 미확정 사본\n\n'+body,
  {ref:assignmentId(i+1),source:'개인 업무 휴지통의 별도 스냅샷'}));
const damagedJournal=journalDocs[6];
damagedJournal.bodyFor=s=>did('journal-repair')(s)
  ? damagedJournal.body.replace('[손상 구간 1]','종속된 인물의 원본 기록을 이관해야 한다.')
    .replace('[손상 구간 2]','윤도현의 원본 식별번호를 잊지 말자.')
  : damagedJournal.body;
export const chapter5:Chapter={
  id:5,title:'전임자는 없었습니다',menus:['trash'],
  documents:[
    ...journalDocs,
    trash('journal-repeats','사망 결재 후 재발령 · 이후 업무 일지','{{playerName}}','2026.12.03',
      '이전 발령을 받은 세션의 실패 일지를 시간순으로 보존합니다.',
      {show:s=>s.archivedAttempts.length>0,bodyFor:s=>s.archivedAttempts.map(attempt=>
        '발령 '+assignmentId(attempt)+' / 작성자 {{playerName}} / EMP-2024017 / 2026.12.03\n'+
        (s.assignmentResets?.includes(attempt)?'발령만 삭제했다. 공석 자동 발령 정책이 원본을 다시 읽었다. 다음에는 ORG-000의 최소 인원부터 확인하자.':'00:00 업무 종료 요청을 보냈다. 인사정보 답신보다 먼저 사망 보고서가 확정되었다. 화면이 끊기기 직전 자동 발령 대기 문구를 봤다. 다음에는 퇴실 버튼을 누르기 전에 자동 확정 연결을 해제해야 한다.')
      ).join('\n\n')}),
    trash('journal-bak1','자동 백업 07 · 이관 문단','개인 세션 보존','2026.12.03 00:06',
      '자동 저장 ARC-2024017-07 / 손상 구간 1 / 검증 해시 A8F4\n종속된 인물의 원본 기록을 이관해야 한다.\n\n폐쇄 검증 결과에 붙이려던 문장입니다. 시스템 메모: 화면에서 사람을 지우는 절차와 기록의 보관 위치를 옮기는 절차는 다른 유형입니다.',
      {links:['journal-7','transfer-fragment']}),
    trash('journal-bak2','자동 백업 07 · 식별번호 문단','개인 세션 보존','2026.12.03 00:07',
      '자동 저장 ARC-2024017-07 / 손상 구간 2 / 검증 해시 E823\n윤도현의 원본 식별번호를 잊지 말자.\n\n관련 작업은 독립 보존함의 5차 업무 일지에 남아 있습니다. 다음 업무에는 위임 동의가 필요합니다.',
      {links:['journal-5','journal-7']}),
    document('transfer-fragment','폐쇄 신청 첨부 · 이관 안내 조각','ARC 원본 문서 중계','2026.12.03 00:04',
      '잔존 종속 기록 [미검증]. 원본 식별번호를 유지한 이관 승인이 필요합니다. 초안 검증에서 단순 삭제와 이관이 별도 작업으로 구분됩니다.\n접수 07 승인 취소 사유: 마지막 담당자 권한 종료가 원본 이관보다 선행.\n완전한 안내서는 원본 기록 조회에서 열람할 수 있습니다.',
      {links:['journal-7','journal-bak1']}),
    document('appointment-history','인사 원본과 발령 이력','인사 원장 독립 보존','2026.12.02 11:13',
      '사번 2024017 / 작성자 {{playerName}} / 원본 EMP-2024017\n최초 발령 ARC-2024017-01\n직전 발령 {{previousSession}}\n현재 발령 {{assignmentId}}\n\n{{attemptNumber}}개의 발령 행이 같은 원본에 연결됩니다. 발령 ID 변경은 같은 원본에 대한 새 지정입니다. 미확정 초안은 별도 세션에 남습니다. 재발송 횟수 {{failures}}.',
      {ref:'EMP-2024017',links:['journal-1','journal-7','journal-repeats']}),
    document('session-log','접속 중계 상세 · 제0기록관리실','ARC SYSTEM','2026.12.02 11:13',
      '슬롯 1 · {{assignmentId}} · 담당자 {{playerName}} · 현재\n슬롯 2 · {{previousSession}} · 현재 권한 없음 · 별도 세션 응답\n담당자로 표시된 사람 1명. 두 번째 행은 미확정 자료와 예약 메시지의 전달을 위한 이전 업무 세션입니다.\n\n정리 요청 전 백업을 개인 독립 보존함에 내보내야 합니다.',
      {links:['appointment-history','session-recovery'],bodyFor:s=>{
        const slots='슬롯 1 · {{assignmentId}} · 담당자 {{playerName}} · 현재\n슬롯 2 · {{previousSession}} · ';
        if (s.flags.previous_session_closed) return slots+'종료 · 독립 보존 완료\n\n접속 1명. 이력은 읽기 전용입니다.';
        if (s.flags.session_dropped) return slots+'연결 끊김 · 재연결 가능\n\n독립 백업 복원 안내를 확인하세요.';
        return slots+'현재 권한 없음 · 별도 세션 응답\n담당자 1명. 두 번째 행은 미확정 자료와 예약 메시지를 전달하는 이전 업무 세션입니다.\n\n정리 요청 전에 백업을 개인 독립 보존함에 내보내야 합니다.';
      }}),
    document('session-recovery','이전 세션 독립 백업 복원 안내','업무 세션 중계','2026.12.02 11:14',
      '이전 접속 종료 전에 세션을 삭제하면 예약 전달이 중단됩니다. 규정에 따라 업무를 되돌릴 수 있도록 비실행 사본이 개인 독립 보존함에 남습니다. 사본을 원래 세션 ID에 다시 연결한 뒤 미확정 자료를 내보내고 종료하세요.',
      {show:flag('session_dropped'),links:['journal-bak1','journal-bak2','session-log']}),
    message('previous-message','{{previousSession}} · 예약 메시지','{{playerName}}','2026.12.03 00:09',
      '내가 누군지 알았겠지. 이번에는 무조건 살아서 나가. 그런데 관리실을 없애는 것과 여기 있는 사람들을 없애는 건 다른 일이야. 그걸 착각하지 마.\n\n다음 접속 경로는 인사 원본 메뉴다. 작성자 그대로를 옮기는 방법부터 찾아.\n\n접속 중계: 1명 / 이전 미확정 세션 종료.',
      {show:flag('previous_session_closed'),links:['initial-paper','initial-log']}),
  ],
  tasks:[
    {id:'journal-repair',title:'손상된 7차 일지 복구',text:'사라진 두 문장을 5·6차 일지, 7차 자동 백업 두 건과 폐쇄 이관 조각에서 확인하세요.',
      menu:'trash',need:['journal-1','journal-2','journal-3','journal-4','journal-5','journal-6','journal-7','journal-bak1','journal-bak2','transfer-fragment'],
      fields:[pick('paragraphs','손상 구간에 들어갈 문장',[
        ['cut','종속된 인물의 원본 기록을 삭제해야 한다.'],['transfer','종속된 인물의 원본 기록을 이관해야 한다.'],
        ['id','윤도현의 원본 식별번호를 잊지 말자.'],['same','윤도현의 사번을 새로 만들자.'],
      ],['transfer','id'])],
      hints:['사람을 삭제하는 절차와 원본의 위치를 옮기는 절차를 구별하세요.','자동 백업 07 두 건의 구간 번호와 5차·6차 일지를 확인하세요.','원본 기록을 이관한다는 문장과 윤도현의 원본 식별번호를 기억한다는 문장을 선택하세요.'],
      wrong:'두 백업의 해시가 가리키는 문장과 일치하지 않습니다.'},
    {id:'session-identity',title:'현재 발령과 두 번째 접속 대조',text:'인사 원본, 현재 발령과 두 번째 접속을 구분하세요.',menu:'trash',after:['journal-repair'],need:['appointment-history','session-log'],
      fields:[text('person','동일한 인사 원본 ID','EMP-2024017'),text('current','현재 발령 ID',s=>assignmentId(s.attempt)),text('previous','두 번째 접속의 ID',s=>assignmentId(s.attempt-1))],
      hints:['인사 원본은 모든 발령에서 같습니다.','발령 이력과 슬롯 정보의 식별번호를 서로 비교하세요.','원본 EMP-2024017, 현재 {{assignmentId}}, 두 번째 접속 {{previousSession}}을 입력하세요.'],
      wrong:'현재 발령 ID와 두 번째 접속 ID가 서로 다릅니다. 원본 키는 발령 ID와 다른 접두사를 사용합니다.'},
    {id:'session-delete',title:'이전 세션 즉시 삭제 요청',text:'연결 슬롯의 업무 세션을 삭제합니다. 미확정 자료를 보존하지 않으면 예약 메시지에 접근할 수 없습니다.',
      menu:'trash',required:false,after:['session-identity'],available:s=>!s.flags.previous_logs_saved&&!s.flags.session_dropped,repeatable:true,
      need:['session-log'],confirm:'미확정 자료가 보존되기 전에 삭제할 수 있습니다.',
      hints:['세션에 미확정 자료가 붙어 있습니다.','중계 상세의 정리 안내를 읽으세요.','자료를 보존하기 전 삭제했다면 이전 세션 복원 업무를 처리하세요.'],
      succeed(s){s.flags.session_dropped=true;return {message:'세션 전달이 끊겼습니다. 독립 백업을 재연결하세요.'};}},
    {id:'session-restore',title:'이전 세션 독립 백업 재연결',text:'개인 독립 보존함에서 읽기 전용 세션을 복원합니다.',menu:'trash',required:false,
      available:flag('session_dropped'),repeatable:true,need:['session-recovery','journal-bak1','journal-bak2'],
      hints:['삭제 전 읽기 전용 사본이 남습니다.','복원 안내서와 두 백업에서 식별번호를 확인하세요.','재연결 후 미확정 자료 보존 절차를 처리하세요.'],
      succeed(s){s.flags.session_dropped=false;return {message:'이전 세션의 독립 백업을 다시 연결했습니다.'};}},
    {id:'session-preserve',title:'이전 세션의 미확정 자료 독립 보존',text:'업무 일지와 예약 메시지의 미확정 자료를 개인 보존함에 내보냅니다.',menu:'trash',after:['session-identity'],need:['session-log','journal-bak1','journal-bak2'],
      hints:['세션을 정리하려면 붙어 있는 자료를 분리하세요.','접속 상세에서 백업과 예약 메시지를 확인하세요.','독립 보존을 먼저 하고 이후에 지정된 세션만 종료하세요.'],
      succeed(s){if(s.flags.session_dropped)return {complete:false,message:'이전 세션을 먼저 재연결하세요.'};s.flags.previous_logs_saved=true;return {message:'미확정 자료를 개인 독립 보존함에 저장했습니다.'};}},
    {id:'session-close',title:'이전 업무 세션 종료',text:'독립 보존이 끝난 후 두 번째 접속을 종료하세요. 현재 발령과 인사 원본은 유지됩니다.',
      menu:'trash',after:['session-preserve'],need:['session-log'],fields:[text('session','종료 대상 세션 ID',s=>assignmentId(s.attempt-1))],
      confirm:'입력한 세션의 접속을 종료합니다. 사람의 인사 원본은 변경하지 않습니다.',
      hints:['종료 대상은 두 번째 접속에 표시된 ID입니다.','접속 중계의 슬롯 2를 확인하세요.','{{previousSession}}을 입력해 종료하고 예약 메시지를 확인하세요.'],
      succeed(s){s.flags.previous_session_closed=true;return {message:'이전 세션이 종료되었습니다. 접속 인원 1명.'};}},
    {id:'session-reply',title:'종료된 세션의 예약 메시지 열람',text:'예약 메시지를 확인하고 원본 조회로 이동하세요.',menu:'messages',after:['session-close'],need:['previous-message'],
      hints:['마지막 예약 메시지가 보존되었습니다.','이전 세션 ID가 표시된 메신저 원문을 여세요.','알림 내용을 확인한 뒤 다음 업무를 받으세요.'],succeed:()=>({message:'원본 기록 열람 경로가 확보되었습니다.',advance:true})},
  ],
};
