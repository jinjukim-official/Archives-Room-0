export type Menu = 'home'|'work'|'mail'|'messages'|'docs'|'people'|'approvals'|'access'|'queue'|'investigation'|'trash'|'origin'|'notes'|'exit';
export type PersonStatus = '재직'|'삭제'|'사망'|'실종'|'충돌';
export type EndingId = 'E01'|'E02'|'E03'|'E04'|'E05'|'E06'|'E07';
export type Settings = {company:string;player:string};
export type Person = {id:string;number:string;name:string;team:string;status:PersonStatus;dependent:boolean;restored:boolean;hire?:string;history:string[]};
export type Evidence = {document:string;discoverable:boolean};
export type Record = {id:string;state:'대기'|'확정'|'정정'|'보류'|'반려'|'충돌'|'폐기'|'재생성'};
export type Document = {
  id:string; title:string; menu:Menu; author:string; date:string; body:string; ref?:string; to?:string; source?:string;
  links?:string[]; aliases?:string[]; show?:(state:Game)=>boolean; searchable?:(state:Game)=>boolean;
  versions?:string[]; department?:string; evidence?:boolean; bodyFor?:(state:Game)=>string;
  afterRelease?:boolean|((state:Game)=>boolean);
  replyPrompts?:string[];
  mailReply?:{recipient:string;prompts:string[];response:string};
  conversation?:{task:string;accepted:string;declined:string};
};
export type Mail = Document & {menu:'mail'};
export type Message = Document & {menu:'messages'};
export type Option = {id:string;label:string};
export type Field = {
  id:string; label:string; kind:'single'|'multiple'|'order'|'text'; choices?:Option[]|((state:Game)=>Option[]);
  answer?:string|string[]|((state:Game)=>string|string[]); edges?:[string,string][]; optional?:boolean;
};
export type Answers = {[key:string]:string|string[]};
export type Hint = [string,string,string];
export type Transition = {message:string;complete?:boolean;danger?:boolean;advance?:boolean;restart?:boolean};
export type Task = {
  id:string; title:string; text:string; menu:Menu; department?:string; need?:string[]; needFor?:(state:Game)=>string[]; after?:string[];
  available?:(state:Game)=>boolean; required?:boolean; hideWhenDone?:boolean; repeatable?:boolean;postEnding?:EndingId; hints:Hint; fields?:Field[];
  wrong?:string; review?:string; actionLabel?:string; confirm?:string; danger?:boolean;
  conversation?:string;
  succeed?:(state:Game,answers:Answers)=>Transition|void; fail?:(state:Game,answers:Answers)=>Transition|void;
};
export type Puzzle = Task & {fields:Field[]};
export type Chapter = {id:number;title:string;documents:Document[];tasks:Task[];menus?:Menu[];advance?:boolean;complete?:(state:Game)=>boolean;enter?:(state:Game)=>void};
export type Ending = {id:EndingId;name:string;actor:string;mail:string;message:string;effect:string};
export type EventEntry = {type:string;target:string;chapter:number;at:string};
export type View = {menu:Menu|'search'|'profile'|'alerts'|'ending';document?:string;task?:string;query?:string;returnToWork?:boolean};
export type Game = {
  runId:string;settings:Settings;attempt:number;chapter:number;view:View;read:{[id:string]:number};done:string[];
  hints:{[id:string]:number};flags:{[id:string]:boolean};failures:{[id:string]:string};people:{[id:string]:Person};
  records:{[id:string]:Record};notes:string;marked:string[];pins?:string[];chatReplies?:{[id:string]:string};replyDue?:{[id:string]:number};events:EventEntry[];
  candidate:'draft'|'isolated'|'conflict'|'deleted'|'disabled';queue:string[];
  seenWork?:string[];
  policy:{minimum:number;auto:boolean;exit:'archive'|'personnel';requireZero:boolean};
  authority:'staff'|'read'|'delegate'|'closed';report:'pending'|'regenerated'|'rejected'|'approved';
  terminal?:EndingId;released:boolean;epilogue:'locked'|'open'|'done';archivedAttempts:number[];assignmentResets?:number[];
};
export type Checkpoint = {id:string;label:string;game:Game};
export type EndingHistory = {id:EndingId;attempt:number;runId:string};
export type Save = {version:1;game:Game;checkpoints:Checkpoint[];endings:EndingHistory[]};
export type Event = {type:'view';view:View}|{type:'read';id:string}|{type:'task';id:string;answers?:Answers}|
  {type:'hint';id:string}|{type:'mark';id:string}|{type:'pin';id:string}|{type:'reply';id:string;text:string}|{type:'receive-reply';id:string}|{type:'note';text:string}|{type:'advance'}|
  {type:'restore';id:string}|{type:'settings';settings:Settings}|{type:'resume'}|{type:'repeat'};
export type Outcome = {save:Save;message:string;ok:boolean};
