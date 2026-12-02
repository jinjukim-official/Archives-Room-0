import type {Person,PersonStatus} from './model.js';
const victimRows: [string,string,string,PersonStatus,string,boolean][] = [
  ['김태훈','2011004','생산관리팀','삭제','안전장치 우회 결재 이의 신청',true],
  ['오민지','2013021','생산관리팀','사망','화상 사고 산재 이관 요구',true],
  ['강도윤','2014022','생산관리팀','삭제','교대일지 원본 제출',true],
  ['배수진','2015029','생산관리팀','실종','점검 미실시 보고',true],
  ['최유나','2016022','생산관리팀','삭제','소음 노출 일지 보존',false],
  ['박정우','2017042','시설관리팀','사망','19:42 실족 및 장애 목격',true],
  ['송재민','2012024','시설관리팀','실종','차단기 오류 조사',true],
  ['권지수','2015036','시설관리팀','삭제','피난로 폐쇄 사진 제출',true],
  ['임현우','2018020','시설관리팀','사망','비상 통화 녹취 제출',false],
  ['정하린','2013044','품질관리팀','삭제','검수 성적서 날짜 이의',true],
  ['문성호','2016041','품질관리팀','실종','출하 부적합 원지 보존',true],
  ['유서진','2019033','품질관리팀','삭제','샘플 폐기 지시 제보',false],
];
export const victims = victimRows.map(([name,number,team,status,reason,listed])=>({id:'EMP-'+number,name,number,team,status,reason,listed}));
export const playerId = 'EMP-2024017';
export const parkId = 'EMP-2017042';
export const seoId = 'EMP-2016028';
export const yunId = 'EMP-1998000';
export const auditId = 'EMP-2004017';
export const candidateId = 'EMP-2026998';
export const roster = [...victims.map(person=>person.id),seoId,yunId,playerId];
export const missingVictims = victims.filter(person=>!person.listed).map(person=>person.id);
export function makePerson(name:string,number:string,team:string,status:PersonStatus='재직',dependent=false,restored=status==='재직',hire?:string):Person {
  return {id:'EMP-'+number,name,number,team,status,dependent,restored,hire,history:[]};
}
export function makePeople() {
  const persons = [
    ...victims.map(p=>makePerson(p.name,p.number,p.team,p.status,true,false)),
    makePerson('{{playerName}}','2024017','경영지원본부','재직',true),
    makePerson('서은채','2016028','기록관리','삭제',true),
    makePerson('윤도현','1998000','경영지원본부','재직',true,true,'1998.04.13'),
    makePerson('이현석','2004017','감사실'),
    makePerson('한서윤','2018031','인사총무팀'),
  ];
  return Object.fromEntries(persons.map(p=>[p.id,p]));
}
