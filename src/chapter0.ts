import type {Chapter} from './model.js';
import {did,document,mail,people,read} from './content.js';
import {printable,rules7} from './rules-text.js';

export const prologue:Chapter = {
  id:0,title:'인사 발령',
  documents:[
    document('general-notice','12월 근태 마감 및 사내 일정','인사총무팀','2026.12.02 08:45',
      '12월 근태 마감 자료를 오늘 17시까지 팀별로 확인해 주세요. 직속 결재자 부재 시 팀 대리 결재자에게 이관하십시오. 금일 교육장 정기 점검으로 14시 이후 회의실 B를 사용할 수 있습니다.',
      {aliases:['공지','일정'],evidence:false}),
    mail('regular-mail','12월 부서 일정 공유','한서윤','2026.12.02 08:54',
      '{{playerName}} 님, 안녕하세요. 팀 주간 일정표에 월말 재고 실사 항목을 추가했습니다. 오늘은 회의실 B 사용 시간만 확인해 주시면 됩니다. 감사합니다.',
      {to:'{{playerName}}',links:['general-notice'],evidence:false}),
    mail('assignment','[인사발령] 부서 이동 및 신규 업무 안내','인사총무팀','2026.12.02 09:00',
      '{{playerName}} 님께\n\n금일부로 귀하를 기록관리팀 기록관리 담당자로 발령합니다. 전임자는 해당 없음이며 근무 장소는 현 근무지를 유지합니다. 기존 소속 직원에게 발령 사실을 알리지 마시기 바랍니다. 인수인계 자료는 신규 부서 문서함에서 확인할 수 있습니다.\n\n발령 부서 조회나 첨부 자료 열람에 문의사항이 있으시면 이 메일에 회신해 주세요. 인사총무팀 한서윤 대리가 확인하겠습니다.\n\n발령 식별번호 {{assignmentId}}\n첨부 신규 담당자 업무 수칙 1부',
      {to:'{{playerName}}',ref:'{{assignmentId}}',links:['rules7','org-new'],department:'인사 발령 중계',
        mailReply:{recipient:'한서윤 대리 · 인사총무팀',response:'han-first',prompts:[
          '발령 메일에 적힌 부서가 조직도에 조회되지 않습니다. 어디에서 확인할 수 있나요?',
          '기록관리팀으로 발령받았습니다. 첨부 업무 수칙은 어떻게 열 수 있나요?',
          '전임자가 해당 없음으로 표시됩니다. 인수인계 자료를 어디서 확인할 수 있나요?',
        ]}}),
    people('org-new','내 부서 및 인사 발령 조회','인사총무팀','2026.12.02 09:00',
      '{{companyName}} 조직코드 조회\n경영지원본부 / 인사총무팀 / 시설관리팀 / 감사실\n\n사번 2024017  {{playerName}}\n인사 원본 EMP-2024017\n변경 부서 기록관리팀\n조직도 조회 결과 0건\n근무지 기존 유지\n전임자 해당 없음\n\n인사정보와 조직도 코드가 일치하지 않으면 발령 메일에 회신해 인사총무팀 한서윤 대리에게 문의하십시오.',
      {show:read('assignment'),links:['assignment','han-first']}),
    mail('han-first','[반려] 인사발령 문의 회신','한서윤','2026.12.02 09:03',
      '{{playerName}} 님께\n\n접수하신 발령 문의는 일반 인사 조회 대상에 해당하지 않아 반려합니다. 해당 부서는 조직도에 표시되지 않는 것이 정상입니다.\n이번에는 첨부파일부터 확인해 주세요. 기존 발령 메일의 첨부 수칙을 열 수 있도록 처리했습니다.\n\n인사총무팀 한서윤\n\n[인사 발령 중계] 메시지가 삭제되었습니다. 문의 기록에는 수신 확인 시점의 문구가 남습니다.',
      {to:'{{playerName}}',department:'인사 발령 중계',show:s=>Boolean(s.read['han-first']||
        (s.chatReplies?.assignment&&!s.replyDue?.assignment)||(s.chatReplies?.['han-first']&&!s.replyDue?.['han-first'])),
        links:['rules7','assignment']}),
    document('rules7','신규 담당자 업무 수칙 · 개정 7차','기록관리팀','2026.12.03',
      'ARC-000-01  내부한정\n개정 7차 / 적용 대상 기록관리 담당자\n\n'+printable(rules7)+'\n\n열람 확인은 발령 부서의 업무 개시에 갈음합니다.',
      {ref:'ARC-000-01',show:read('han-first'),source:'신규 발령 메일 첨부',versions:['rules1','rules3','rules6','rules8']}),
    mail('deny-assignment','[반려] 인사발령 취소 요청','인사 발령 중계','2026.12.02 09:05',
      '해당 발령은 이미 {{failures}}회 취소되었습니다. 동일한 발령 식별번호의 취소 요청은 접수하지 않습니다.\n\n현 근무지를 유지하고 첨부 수칙을 확인해 주시기 바랍니다.',
      {to:'{{playerName}}',show:did('assignment-deny'),links:['assignment','rules7']}),
    document('archive-desk','관리실 배정 대장','ARC SYSTEM','2026.12.02 09:08',
      '담당자 {{playerName}} · 2024017\n접속 2명 / 담당 1명\n\n처리 가능  ARC-0217 문서 정합성 확인\n대기  인사 자료 접수\n대기  이력 검토\n\n다음 업무 배정은 전자결재함에서 확인하십시오.',
      {show:did('office-enter'),links:['p-a','p-b']}),
  ],
  tasks:[
    {id:'appointment',title:'신규 인사 발령 확인',text:'인사총무팀에서 보낸 발령 메일과 내 인사정보를 확인하세요.',menu:'mail',department:'인사총무팀',need:['assignment','org-new','han-first'],
      hints:['받은 메일에서 인사발령 건을 찾으세요.','발령 원문에 연결된 인사정보를 열어 보고, 메일 본문의 문의 안내를 확인하세요.','발령 메일에서 메일 회신을 눌러 한서윤 대리에게 문의를 보내고 반려 회신을 열어 보세요.'],actionLabel:'발령 확인'},
    {id:'assignment-deny',title:'인사발령 취소 요청',text:'현재 발령 식별번호를 인사총무팀에 반송합니다.',menu:'mail',available:read('assignment'),required:false,hideWhenDone:true,need:['assignment'],
      confirm:'현재 발령에 대한 취소 요청을 올립니다.',
      hints:['발령 처리에 이의를 제기할 수 있습니다.','인사 발령 메일이 취소 요청의 원문입니다.','취소 요청을 올리고 반려 시 첨부 수칙을 확인하세요.']},
    {id:'office-enter',title:'신규 담당자 수칙 열람 및 업무 개시',text:'신규 발령 메일에서 받은 업무 수칙을 읽고 관리실 업무를 시작하세요.',menu:'docs',after:['appointment'],need:['rules7'],
      needFor:s=>s.read['han-first']?[]:['assignment','han-first'],
      hints:['문의 답변은 첨부 수칙을 먼저 확인하라는 안내였습니다.','메일 첨부 또는 아래의 개정 7차 원문을 열어 보세요.','원문 개정일을 확인하고 업무 개시를 눌러 배정 대장을 받으세요.'],actionLabel:'업무 개시',
      succeed(state){state.people['EMP-2024017'].team='기록관리팀';return {message:'관리실 업무 배정 대장이 열렸습니다.'};}},
    {id:'desk-check',title:'관리실 배정 대장 확인',text:'접속 상태와 처리 가능한 첫 업무를 확인하세요.',menu:'docs',after:['office-enter'],need:['archive-desk'],
      hints:['배정 대장에 현재 처리 가능한 업무가 표시됩니다.','관리실 배정 대장을 열어 상태를 확인하세요.','배정 대장을 읽은 뒤 확인 처리를 누르세요.'],actionLabel:'배정 대장 확인',succeed:()=>({message:'배정 확인을 마쳤습니다.',advance:true})},
  ],
};
