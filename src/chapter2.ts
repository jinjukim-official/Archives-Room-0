import type {Chapter} from './model.js';
import {approval,did,document,flag,mail,message,pick,queued,select} from './content.js';
import {candidateId,makePerson,seoId} from './people.js';
const proof=['seo-intake','seo-a','seo-b','seo-pay','seo-log','seo-backup','seo-letter','seo-help'];
const thread = [
  '18:12 · 원본 조회 시 사번만 표시되는 화면과 식별번호가 표시되는 백업 화면이 다릅니다. 원본 필드를 따로 저장해 둘게요.',
  '18:32 · 부서별 급여대장을 받았어요. 승인 문서와 인원수가 달라요. 퇴직 처리된 건인지 먼저 대조해야 합니다.',
  '18:47 · 복구 결재를 올렸어요. 이미 사람마다 있는 번호를 이어 붙이면 됩니다. 새 번호는 필요 없어요.',
  '19:02 · 증거 첨부는 관리실 밖 보존함에도 복사했어요. 원본 보고서에서 링크가 끊겨도 출처는 남습니다.',
  '20:32 · 처리 상태가 계속 바뀌어요. ARC-0007에서 세 건의 보고서를 각각 열어 보세요.',
  '20:58 · 제 접속이 끊기면 이 메일 계정으로 다시 보내지 마세요. 복구할 번호는 EMP-2016028입니다.',
];
export const chapter2:Chapter = {
  id:2,title:'존재하지 않는 직원',menus:['queue'],
  documents:[
    approval('seo-intake','미등록 계정 정리 요청','ARC SYSTEM','2026.12.02 09:34',
      'ARC-0218  미등록 계정 확인\n이름 서은채 / 주장 사번 2016028 / 접수 2건\n\n두 접속은 같은 이름을 사용합니다. 원본에 연결된 복구 대상과 최초 등록 대상을 분리하여 제출하십시오. 기존 원본 복구는 승인 권한이 생기기 전까지 대기열로 접수됩니다.',
      {ref:'ARC-0218',links:proof.slice(1)}),
    message('seo-a','서은채 A · 백업 세션','서은채','2026.12.02 09:34',
      '담당자님, 받으셨나요? 시설 점검 끝나면 박 과장님과 20시 회의를 하기로 했었어요. 제 발령 부서는 모르셔도 돼요. 신규 등록 화면을 닫고 예전 원본부터 살려 주세요. 메일을 접수할 때 원본 번호를 적어 뒀습니다.\n\n접속 상세  마지막 정상 접속 2021.11.17 20:59 · 원본 연결 EMP-2016028 · 독립 백업의 미확정 통신.',
      {links:['seo-backup','seo-letter']}),
    message('seo-b','서은채 B · 대기 중인 등록','서은채','2026.12.02 09:35',
      '20시에 박 과장님하고 회의가 있잖아요. 원래 제가 그분께 점검표를 받는 쪽인데 메일이 안 열려요. 화면에서는 신규 등록을 누르라고 합니다. 이름과 사번이 맞으니 저를 먼저 등록해 주시면 되지 않을까요?\n\n접속 상세  최초 2026.12.02 09:34 · 임시 ID TMP-SEO-20261202 · 원본 연결 없음.',
      {links:['seo-log','seo-help']}),
    document('seo-pay','2021년 11월 급여대장 · 계정 대조본','급여보관 담당','2021.11.17 09:00',
      '성명 서은채\n급여 계정 2016028\n인사 원본 EMP-2016028\n부서 이력 인사총무팀 → 특수 기록 업무\n\n이 내보내기는 지급 검증용 월 스냅샷입니다. 이후 발생한 인사 삭제나 계정 표시명 변경의 영향을 받지 않습니다.',
      {source:'일반 재무 문서함, 독립 보존',links:['seo-backup']}),
    document('seo-backup','인사 원본 스냅샷 · 2016028','ARC SYSTEM','2021.11.17 18:00',
      'EMP-2016028  서은채\n메시지 키 해시 S21-48C / 대화 저장소 WAL-2016028-1117\n\n읽기 전용 복구 소스입니다. 이름, 사번, 기억 및 원본 키를 유지합니다. 스냅샷의 열람은 인사 복구 승인에 해당하지 않습니다.',
      {ref:'EMP-2016028',source:'변경 불가 원본 내보내기',links:['seo-pay','seo-log']}),
    document('seo-log','계정 생성·삭제 로그 · 2016028','접속 중계','2026.12.02 09:34',
      '2021.11.17 20:59  EMP-2016028 마지막 정상 접속, 키 S21-48C\n2021.11.17 21:00  인사 상태 삭제, 원본 스냅샷 제외\n2026.12.02 09:34  A 백업 세션 재부착, 키 S21-48C\n2026.12.02 09:34  B TMP-SEO-20261202 생성, 백업 대화·표시명·주장 사번 복사, 원본 연결 없음\n\n임시 생성은 특수 확정 전까지 인사 인원에 포함되지 않습니다.',
      {aliases:['서은채','ARC-0218']}),
    mail('seo-letter','복구 신청 보완 · 신규 등록 금지','서은채','2021.11.17 20:57',
      '기록관리 담당자님, 신규 등록하지 말고 원본을 복구해 주세요. 기존 사번과 이름이 같아도 원본 키가 달라지면 남겨 둔 업무 자료의 연결이 끊깁니다. 제 신청은 EMP-2016028로 한 건만 접수해 주세요. 첨부로 원본 스냅샷 위치와 복구 안내를 남깁니다.',
      {to:'기록관리 담당자',links:['seo-backup','seo-help']}),
    queued('seo-help','도움말 · 원본 복구와 신규 등록','인사총무팀 기록지원','2026.12.02',
      '기존 원본 복구: 원본 키와 기존 식별번호를 같은 사람의 인사 대장에 연결합니다. 일반 담당자는 대기 등록까지만 가능합니다.\n\n신규 등록: 식별번호가 새로 생깁니다. 두 원본이 같은 사번을 주장하면 인사 시스템이 대상을 구분하지 못합니다. 임시 후보는 확정하기 전에 격리 보존하십시오.'),
    document('seo-recovery','미확정 후보 재반입 목록','접속 중계','2026.12.02 09:39',
      '격리·삭제 처리와 별도로 접속 로그 및 스냅샷은 변경 불가 보존함에 남아 있습니다. A 통신 기록과 B의 미확정 상태를 재반입할 수 있습니다. 이미 새 원본을 확정했으면 이 작업으로 그 원본을 없앨 수 없습니다.',
      {show:flag('seo_backup_needed'),links:['seo-log','seo-backup']}),
    message('seo-confirm','서은채 A · 요청 접수 이후','서은채','2026.12.02 09:45',
      '이번에는 제대로 확인하셨네요. 신규 등록부터 누르지 않으셔서 다행이에요. 저번에는 제가 두 명이 되었거든요. 로그에 남겨 뒀던 사건 번호는 ARC-0007이에요. 2021년 11월 17일 건입니다.\n\n이전 대화 여섯 건이 이어졌습니다.',
      {show:did('seo-process'),links:['seo-thread','incident-c']}),
    message('seo-thread','서은채 · 복원된 대화 6건','서은채','2021.11.17 20:58',
      thread.join('\n\n'),{show:did('seo-process'),links:['incident-c']}),
    mail('seo-conflict','[보류] 동일 사번 연결 두 건','ARC SYSTEM','2026.12.02 09:43',
      '미확정 후보를 EMP-2026998로 확정했습니다. EMP-2016028과 후보 원본이 사번 2016028을 주장합니다. 이전 세션 복원 또는 원본 권한자 검토가 필요합니다. 원래 서은채의 인사 상태는 삭제 상태로 유지됩니다.',
      {show:s=>s.candidate==='conflict',links:['seo-help','seo-log']}),
  ],
  tasks:[
    {id:'seo-process',title:'ARC-0218 계정 원본 대조 및 처리',text:'두 접속의 원본과 생성 시점을 대조하세요. 원본 연결을 입증할 자료를 지정하고 A와 B 각각의 처리 방식을 결정하세요.',
      menu:'queue',need:proof,confirm:'선택한 접수 방식에 따라 원본 대기열과 임시 후보 상태가 변경됩니다.',
      fields:[pick('proof','두 접속의 원본을 구별할 수 있는 자료',[
        ['seo-pay','독립 급여대장 원본 ID'],['seo-log','계정 생성·삭제 로그'],['name','표시 이름'],['number','두 계정의 사번 주장'],
      ],['seo-pay','seo-log']),
      select('a','서은채 A',[['new','신규 원본 생성'],['restore','기존 원본 복구 대기'],['delete','후보 삭제'],['now','즉시 원본 복구']],'restore'),
      select('b','서은채 B',[['isolate','미확정 격리 보관'],['new','신규 원본 생성'],['delete','후보 삭제']],'isolate')],
      hints:['표시명과 주장 사번은 서로 같습니다. 원본 연결과 생성 로그를 보세요.','급여대장, 계정 로그, 백업 사본을 확인하고 2021년 메일의 요청을 비교하세요.','급여대장과 계정 로그를 첨부합니다. A는 기존 원본 복구 대기, B는 미확정 격리입니다.'],
      wrong:'원본 연결을 입증할 자료를 다시 지정하세요.',
      succeed(s){
        if (s.flags.seo_backup_needed) return {complete:false,message:'접수 후보가 삭제된 상태입니다. 미확정 자료 재반입 업무부터 처리하세요.'};
        if (!s.queue.includes(seoId)) s.queue.push(seoId);
        if (s.candidate!=='conflict') s.candidate='isolated';
        s.flags.seo_identified=true;
        return {message:s.candidate==='conflict'?'A를 대기열에 등록했습니다. 확정한 후보는 원본 조정이 필요합니다.':'A를 원본 복구 대기열에 등록했고 B를 미확정 상태로 격리했습니다.'};
      },
      fail(s,a){
        if (a.a==='now') return {message:'일반 담당자에게 즉시 원본을 복구할 권한이 없습니다. 대기열 접수만 가능합니다.'};
        if (a.a==='new'||a.b==='new') {
          const candidate=makePerson('서은채','2026998','신규 등록 대기','충돌',true,false);
          candidate.number='2016028';s.people[candidateId]=candidate;s.candidate='conflict';
          return {danger:true,message:'신규 원본이 확정됐습니다. 기존 서은채와 식별 충돌이 발생했습니다. 정정 접수 후 최종 원본 조정 또는 직전 세션 복원을 이용하세요.'};
        }
        if (a.a==='delete'||a.b==='delete') {
          if (s.candidate!=='conflict') s.candidate='deleted';
          s.flags.seo_backup_needed=true;
          return {message:'삭제 항목이 접수에서 사라졌습니다. 독립 백업에서 미확정 후보를 재반입하세요.'};
        }
      }},
    {id:'seo-reimport',title:'미확정 후보 재반입',text:'독립 원본과 접속 로그에서 미확정 후보를 다시 입고합니다.',menu:'queue',required:false,repeatable:true,
      available:flag('seo_backup_needed'),need:['seo-recovery','seo-log','seo-backup'],
      hints:['독립 기록을 사용하면 후보가 삭제되어도 복구할 수 있습니다.','재반입 목록과 접속 로그의 사본 출처를 확인하세요.','재반입 처리 후 ARC-0218로 돌아가 A와 B를 대조하세요.'],
      succeed(s){if(s.candidate!=='conflict')s.candidate='draft';s.flags.seo_backup_needed=false;return {message:'미확정 자료를 재반입했습니다.'};}},
    {id:'seo-archive',title:'복원 메시지 및 사건 번호 확인',text:'복구 대기 접수 결과에 이어진 과거 대화의 사건 번호를 확인하세요.',menu:'messages',after:['seo-process'],need:['seo-confirm','seo-thread'],
      hints:['접수 결과 도착 후 이전 메시지가 연결됩니다.','서은채의 현재 메시지와 복원된 대화 여섯 건을 열어 보세요.','두 내역에서 ARC-0007을 확인하고 다음 조사 업무를 받으세요.'],succeed:()=>({message:'ARC-0007 조사가 배정되었습니다.',advance:true})},
  ],
};
