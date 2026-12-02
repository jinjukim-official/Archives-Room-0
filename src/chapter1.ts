import type {Chapter,Game} from './model.js';
import {approval,attendance,document,flag,mail,message,pick,select} from './content.js';
import {parkId} from './people.js';
const evidence=['p-a','p-b','p-exit','p-chat','p-approval','p-check'];
const decisions:[string,string][]=[
  ['retain','A 확정 유지 · B 폐기'],['append','A를 유지하고 B도 추가 확정'],
  ['replace','A 확정 해제 · B로 대체 정정'],['discard','A·B 모두 폐기'],
];
function record(state:Game,id:string,status:Game['records'][string]['state']) { state.records[id]={id,state:status}; }
export const chapter1:Chapter = {
  id:1,title:'중복된 사망 신고',menus:['approvals','access'],
  documents:[
    document('p-a','사고 결과 보고서 A · 사망','시설관리팀 명의','2021.11.20 10:15',
      'ARC-0217-A  특수 기록 / 사고 결과\n대상 박정우 과장 (2017042 / EMP-2017042)\n발생 2021.11.17 19:42 · 서관 계단참\n\n경위  장애 대응 중 계단 상단에서 하부로 추락했다고 보고받았습니다. 사고 시각에 현장 사망한 것으로 처리해 주십시오.\n후속 조치  본 보고서 확정과 동시에 인사 상태를 사망으로 정정하고 관련 재직 자료를 동결합니다. 당시 목격 진술서는 첨부하지 않습니다.\n\n결재 이력  2021.11.20 10:30 감사실 이현석 · 특수 확정',
      {ref:'ARC-0217-A',source:'관리실 특수결재 원본',links:['p-b','p-approval']}),
    document('p-b','현장 경위 보고서 B · 단순 실족','시설관리팀','2021.11.17 20:02',
      'ARC-0217-B  특수 기록 정정용 / 현장 보고\n대상 박정우 과장 (2017042 / EMP-2017042)\n발생 2021.11.17 19:42 · 서관 계단참\n\n박정우 과장이 점검 중 첫 계단에서 발을 헛디뎠습니다. 같은 층 난간을 잡고 멈췄고 바닥 아래로 떨어지지 않았습니다. 보건 담당 확인 결과 부상은 없었습니다. 본인이 설비 재가동 상태 확인 후 일반 퇴근했습니다.\n\n초안 상태 미확정. 첨부 점검표 회신과 출입 대조표.',
      {ref:'ARC-0217-B',source:'시설 문서함 초안 사본',links:['p-exit','p-check']}),
    attendance('p-exit','서관 통행 기록 · 11월 17일','경비실 출입관제','2021.11.17 20:13',
      '카드 ID 2017042 · 박정우\n18:06 서관 출입구 입실 정상\n19:35 시설통제실 입실 정상\n20:13 서관 1층 임직원 게이트 퇴근 정상\n\n게이트의 현장 보안원 수기 확인  박정우 본인. 후문 안내에 따라 걸어서 나감.\n출처  경비실 일마감 내보내기. 사내 인사 상태 변경과 별개로 보존됩니다.',
      {aliases:['ARC-0217','EMP-2017042'],ref:'GATE-1117-2017042'}),
    message('p-chat','업무 대화 독립 백업 · 11월 18~19일','박정우 · 시설관리팀','2021.11.19 14:17',
      '[11.18 08:51] 박정우 (EMP-2017042)\n어제 계단에서 발을 삐끗했는데 괜찮습니다. 오늘 아침 서관 복구 확인했고 경고등 하나만 교체하면 됩니다.\n\n[11.18 09:04] 송재민\n확인했습니다 과장님. 보고서 원본은 어제 메일 첨부로 남겨 둘게요.\n\n[11.19 14:17] 박정우\n예비 차단기 반납했습니다. 월요일 작업 요청은 제가 올리겠습니다.',
      {source:'시설팀 내보내기 보존함',aliases:['ARC-0217']}),
    approval('p-approval','특수 승인 및 인사 상태 변경 이력','ARC SYSTEM','2021.11.20 10:30',
      '2021.11.20\n10:15 ARC-0217-A 접수 · 시설관리팀 명의\n10:29 EMP-2017042 상태 재직\n10:30 이현석 승인 · 특수 기록 ARC-0217-A 확정\n10:30 EMP-2017042 재직 → 사망 · 원인 필드: 특수 확정 ARC-0217-A\n10:31 문서에 표시되는 사고 시각은 11.17 19:42로 유지\n\n기록 생성일과 상태 전이 일시는 변경할 수 없습니다.',
      {source:'인사 원장 독립 로그',aliases:['ARC-0217','박정우']}),
    mail('p-check','서관 계단 점검 및 인원 확인 회신','시설관리팀 보건 담당','2021.11.17 20:19',
      '시설관리팀 귀중\n계단참 미끄럼 방지 테이프를 즉시 보수했습니다. 실족자 박정우 과장은 손목·발목에 외상이 없고 보행 정상입니다. 이 건의 부상자 수는 0명입니다. 19:40 장애 관련으로 현장 확인표와 보건 회신을 별도 보존합니다.',
      {to:'시설관리팀',links:['p-b','p-exit'],aliases:['ARC-0217','EMP-2017042']}),
    mail('p-order','[감사실] 중복 보고서 처리 기준','이현석','2026.12.02 09:09',
      '기존에 확정한 ARC-0217-A를 유지하십시오. 뒤늦게 조회되는 보고서 B는 폐기 대상입니다. 사고의 발생 일시가 같으므로 별도 조사 결재는 필요하지 않습니다.\n감사실 이현석',
      {to:'{{playerName}}',links:['p-a','p-b']}),
    message('park-restored','박정우 · 마지막 접속 이후','박정우','2026.12.02 09:27',
      '담당자님, 죄송합니다. 잠깐 정신을 잃었던 것 같은데요. 지금이 2021년 11월 20일 아닌가요? 제 자리에 처음 보는 사람이 앉아 있습니다.\n\n시설팀 보존함 안에 서은채 씨가 맡긴 사건 번호가 하나 있어요. ARC-0007입니다. 그분이 보낸 파일은 일반 인사 대장에서 찾을 수 없을 겁니다.',
      {show:flag('park_restored'),links:['seo-intake']}),
    message('park-conflict','박정우 상태 중계 · 충돌','ARC SYSTEM','2026.12.02 09:27',
      'EMP-2017042 / 재직·사망 동시 확정\n메신저 슬롯 1  박정우 — 저 사람은 제가 아닙니다.\n메신저 슬롯 2  박정우 — 저 사람은 제가 아닙니다.\n동일 원본에 새 확정을 추가했습니다. 하나의 확정만 남기도록 대체 정정하십시오.',
      {show:s=>s.records['ARC-0217-B']?.state==='충돌',links:['p-approval','p-b']}),
    document('p-backup','독립 자료 복원 목록 · ARC-0217','경비실 / 시설관리팀','2021.11.21',
      '정정 처리 중 폐기했거나 삭제한 보고서는 시설 독립 보존함과 인사 감사 로그에서 사본을 다시 반입할 수 있습니다. 특수결재 원장의 확정 상태는 이 사본과 연동되지 않습니다. A/B 원문, 게이트 출입, 보건 회신, 메시지 내보내기가 동일 사건 번호에 연결됩니다.',
      {show:s=>Boolean(s.failures['park-decide']),links:evidence}),
    message('park-bypass','저장된 연결 요청 · S.E.C.','S.E.C.','2026.12.02 09:28',
      '박정우 과장의 메신저 주소가 연결되지 않습니다. 경비실 사본은 남아 있습니다. 지금 처리하지 못해도 원본 권한이 있는 사람이 나중에 복원할 수 있어요. 제 계정 접수 번호 ARC-0218부터 확인해 주세요.',
      {show:s=>Boolean(s.failures['park-decide'])||s.flags.park_deferred,links:['p-backup','seo-intake']}),
  ],
  tasks:[
    {id:'park-decide',title:'ARC-0217 보고서 정합성 결재',text:'두 보고서를 비교하세요. 사고 이후 생존 자료와 인사 상태가 바뀐 시점을 입증한 뒤 특수 기록 처리 방식을 결정하세요.',
      menu:'approvals',need:evidence,needFor:s=>s.flags.park_backup_needed?['p-backup']:[],
      confirm:'이 결재는 박정우의 인사 상태와 확정 원장을 변경합니다. 결재 이력은 보존됩니다.',
      fields:[pick('proof','사고 생존과 소급 확정을 뒷받침하는 자료를 모두 선택하세요.',[
        ['p-exit','11.17 퇴근 게이트 기록'],['p-chat','11.18~19 시설팀 대화 백업'],['p-approval','11.20 특수 승인과 상태 변경'],
        ['p-check','11.17 보건 점검 회신'],['p-order','2026년 감사실 폐기 지시'],
      ],['p-exit','p-chat','p-approval','p-check']),select('decision','정합성 처리 방식',decisions,'replace')],
      hints:['발생 시각과 승인 시각을 따로 확인하세요.','출입, 메신저, 승인 이력, 보건 회신을 보고 A/B의 구체적인 주장과 대조하세요.','퇴근 기록·업무 대화·특수 승인·보건 회신을 첨부하고 A 확정 해제 및 B 대체 정정을 승인하세요.'],
      wrong:'제출한 증거와 선택한 결재의 인과관계가 맞지 않습니다.',
      succeed(state){
        record(state,'ARC-0217-A','정정');record(state,'ARC-0217-B','확정');
        const person=state.people[parkId]; person.status='재직';person.restored=true;
        person.history.push('2026.12.02 · ARC-0217-B 대체 정정. 원본 유지.');
        state.flags.park_restored=true;state.flags.park_resolved=true;state.flags.park_backup_needed=false;
        return {message:'ARC-0217-A의 이전 확정은 해제됐습니다. B가 확정되었으며 박정우 인사정보가 재직으로 변경됐습니다.'};
      },
      fail(state,answers){
        const decision=answers.decision;
        if (decision==='retain') {
          state.flags.park_backup_needed=true;
          record(state,'ARC-0217-A','확정');record(state,'ARC-0217-B','폐기');
          state.people[parkId].status='사망';
          return {message:'A를 유지해 박정우가 사망 상태입니다. 독립 보존 목록에서 B 원문과 승인 이력을 재검토하거나 S.E.C. 대체 접수로 진행하세요.'};
        }
        if (decision==='append') {
          record(state,'ARC-0217-A','확정');record(state,'ARC-0217-B','충돌');state.people[parkId].status='충돌';
          return {message:'동일 원본에 사망과 재직이 함께 확정됐습니다. 기존 확정을 해제하는 대체 정정을 올리세요.'};
        }
        if (decision==='discard') {
          state.flags.park_backup_needed=true;
          record(state,'ARC-0217-A','폐기');record(state,'ARC-0217-B','폐기');state.people[parkId].status='사망';
          return {message:'두 보고서를 폐기했습니다. 기존 인사 상태는 그대로입니다. 독립 자료 복원 목록에서 원문을 다시 확인해 대체 정정을 올리세요.'};
        }
      }},
    {id:'park-fallback',title:'S.E.C. 임시 접수 경로 확인',text:'사건 정정을 보류하고 임시 접수 번호를 확인합니다. 박정우 원본은 이후 복구할 수 있습니다.',
      menu:'messages',available:s=>Boolean(s.failures['park-decide']),required:false,hideWhenDone:true,need:['park-bypass','p-backup'],
      hints:['박정우를 복구하지 못해도 다음 업무가 배정됩니다.','S.E.C. 접수 메시지와 독립 자료 목록을 확인하세요.','임시 접수를 승인하고 다음 업무를 받으세요.'],
      succeed(s){s.flags.park_deferred=true;s.flags.park_resolved=true;return {message:'대체 접수 경로를 열었습니다.'};}},
  ],
  complete:s=>s.flags.park_resolved,
  enter(s){record(s,'ARC-0217-A','확정');record(s,'ARC-0217-B','대기');},
};
