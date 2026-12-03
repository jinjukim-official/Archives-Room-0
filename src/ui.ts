type Child = Node | string | number | false | null | undefined;
type Attr = string | number | boolean | ((event: Event) => void);
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, Attr> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (typeof value === 'function') node.addEventListener(key, value);
    else if (value !== false) node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children) if (child !== false && child != null) node.append(child instanceof Node ? child : String(child));
  return node;
}
export function button(label: string, action: () => void, style = 'secondary', disabled = false) {
  return el('button', {type:'button', class:style, click:action, disabled}, label);
}
const iconPaths={
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  search:'M21 21l-4.6-4.6M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z',
  bookmark:'M6 4h12v16l-6-4-6 4z',
  back:'M19 12H5m6-6-6 6 6 6',
  up:'m6 14 6-6 6 6',
  down:'m6 10 6 6 6-6',
  restart:'M20 8a8 8 0 1 0 .5 7M20 3v5h-5',
  reset:'M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21a8 8 0 0 1 16 0',
  help:'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm-2.5-10a2.5 2.5 0 1 1 4.1 1.9c-1 .6-1.6 1-1.6 2.1m0 3h.01',
  lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zm7 4v3',
  star:'m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  clip:'M8 12l6-6a3 3 0 0 1 4 4l-8 8a4 4 0 0 1-6-6l8-8',
  send:'m22 2-7 20-4-9-9-4 20-7zm0 0L11 13',
  home:'M3 11l9-7 9 7M5 10v10h14V10',
  mail:'M3 6h18v12H3zM3 7l9 6 9-6',
  chat:'M4 5h16v11H9l-5 4z',
  note:'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  org:'M9 3h6v5H9zM4 16h6v5H4zM14 16h6v5h-6zM12 8v4M7 16v-4h10v4',
  archive:'M3 4h18v5H3zM5 9v11h14V9m-10 4h6',
  approval:'M6 4h12v16H6zm3 8 2 2 4-4',
  access:'M7 4h10v16H7zm2 8h6m-6 4h6',
  queue:'M5 8h14M5 12h14M5 16h14',
  origin:'M4 5h16v14H4zm3 5 3 2-3 2m5 0h4',
  exit:'M10 4H5v16h5m4-14 6 6-6 6m-5-6h11',
} as const;
export function graphic(name:keyof typeof iconPaths) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor',
    'stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))
    svg.setAttribute(key,value);
  const path=document.createElementNS(ns,'path');
  path.setAttribute('d',iconPaths[name]);
  svg.append(path);
  return svg;
}
export function iconButton(name:keyof typeof iconPaths,label:string,action?:()=>void,{disabled=false,visibleLabel=false}={}) {
  const control=el('button',{type:action?'button':'submit',class:'secondary icon-button'+(visibleLabel?' labeled-icon':''),
    'aria-label':label,title:label,disabled},el('span',{class:visibleLabel?'icon-caption':'sr-only'},label));
  control.prepend(graphic(name));
  if(action) control.addEventListener('click',action);
  return control;
}
export function panel(title: string|HTMLElement, ...children: Child[]) {
  return panelContent(el('header',{class:'panel-heading'},el('h2',{title:typeof title==='string'?title:title.textContent??''},title)),children);
}
export function panelWithTools(title:string,tools:Child[],...children:Child[]) {
  return panelContent(el('header',{class:'panel-heading'},el('h2',{title},title),
    el('div',{class:'panel-tools'},...tools)),children);
}
function panelContent(heading:HTMLElement,children:Child[]) {
  return el('section',{class:'panel'},heading,el('div',{class:'panel-body'},...children));
}
export function rowList(...children:Child[]) {
  return el('div',{class:'row-list'},...children);
}
export function table(head: string[], rows: Child[][]) {
  return el('div',{class:'table-scroll'},el('table',{},el('thead',{},el('tr',{},...head.map(label=>el('th',{scope:'col'},label)))),
    el('tbody',{},...rows.map(row=>el('tr',{},...row.map(value=>el('td',{},value)))))));
}
export function confirmAction(title: string, detail: string, action: () => void, danger=false) {
  const caller = document.activeElement;
  const dialog = el('dialog', {'aria-labelledby':'confirm-title'});
  const close = () => {dialog.close();dialog.remove();};
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (caller instanceof HTMLElement && caller.isConnected) caller.focus();
  }, {once:true});
  dialog.append(el('h2',{id:'confirm-title'},title),el('p',{},detail),
    el('div',{class:'actions'},button('취소', close),button('확인',()=>{close();action();},danger?'destructive':'primary')));
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('button')?.focus();
}
export const menus = [
  ['home','업무 홈','▦'],['work','업무 목록','▤'],['mail','메일','✉'],['messages','메신저','▤'],['docs','문서함','▱'],
  ['people','조직도·인사정보','♧'],['approvals','전자결재','✓'],['access','출입기록','▥'],
  ['queue','복구 대기열','≡'],['investigation','사건 분석','⌕'],['trash','휴지통','♲'],
  ['origin','원본 기록','▣'],['notes','개인 업무 노트','▧'],['exit','업무 종료','⇥'],
] as const;
export function identityForm(company: string, player: string, submit: (company: string, player: string) => string | void, label = '업무 시작') {
  const companyInput = el('input',{name:'company','maxlength':60,required:true,value:company,autocomplete:'off'});
  const playerInput = el('input',{name:'player','maxlength':60,required:true,value:player,autocomplete:'off'});
  const error = el('p',{role:'alert',class:'error'});
  return el('form',{class:'identity',submit:event=>{
    event.preventDefault();
    error.textContent=submit(companyInput.value,playerInput.value) || '';
  }},el('label',{},'기업명',companyInput),el('label',{},'사용자명',playerInput),
     el('small',{},'가명을 사용할 수 있습니다. 이름은 이 브라우저에 저장됩니다.'),error,
     el('button',{class:'primary',type:'submit'},label));
}
export function setupScreen(...children: Child[]) {
  return el('main',{id:'main',class:'setup'},el('section',{class:'setup-brand'},
    el('div',{class:'brand-icon','aria-hidden':'true'},'▦'),el('p',{class:'brand-label'},'사내 업무 시스템'),
    el('h1',{},'제0기록관리실'),el('p',{},'기록되지 않은 것은 존재하지 않습니다.'),
    el('p',{},'기록된 것은 존재해야 합니다.')),
    el('section',{class:'setup-form'},...children));
}
