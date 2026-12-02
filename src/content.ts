import type {Document,Field,Game,Menu,Option} from './model.js';
export const opts = (pairs:[string,string][]):Option[]=>pairs.map(([id,label])=>({id,label}));
export const select=(id:string,label:string,pairs:[string,string][],answer?:string):Field=>({id,label,kind:'single',choices:opts(pairs),answer});
export const pick=(id:string,label:string,pairs:[string,string][],answer:string[]):Field=>({id,label,kind:'multiple',choices:opts(pairs),answer});
export const order=(id:string,label:string,pairs:[string,string][],edges:[string,string][]):Field=>({id,label,kind:'order',choices:opts(pairs),edges});
export const text=(id:string,label:string,answer:string|((state:Game)=>string)):Field=>({id,label,kind:'text',answer});
export function document(id:string,title:string,author:string,date:string,body:string,extra:Partial<Document>={}):Document {
  return {id,title,author,date,body,menu:'docs',...extra};
}
export function channel(menu:Menu) {
  return (id:string,title:string,author:string,date:string,body:string,extra:Partial<Document>={})=>document(id,title,author,date,body,{menu,...extra});
}
export const mail=channel('mail');
export const message=channel('messages');
export const approval=channel('approvals');
export const attendance=channel('access');
export const queued=channel('queue');
export const trash=channel('trash');
export const origin=channel('origin');
export const analysis=channel('investigation');
export const people=channel('people');
export const did=(id:string)=>(state:Game)=>state.done.includes(id);
export const read=(id:string)=>(state:Game)=>Boolean(state.read[id]);
export const flag=(id:string)=>(state:Game)=>Boolean(state.flags[id]);
export const searchable=(state:Game)=>!state.flags.rules_verified;
export const publicGroupware=(state:Game)=>state.released;
