import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {server} from './serve.mjs';
const candidates = [process.env.ARCHIVE_ZERO_BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].filter(Boolean);
let executable;
for (const candidate of candidates) {
  try { await access(candidate); executable = candidate; break; } catch {}
}
if (!executable) throw Error('Chromium 실행 경로를 ARCHIVE_ZERO_BROWSER에 설정하세요.');
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
const dir = await mkdtemp(path.join(tmpdir(),'archive-zero-'));
let browser, socket;
try {
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  const origin = 'http://127.0.0.1:'+server.address().port;
  browser = spawn(executable,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-component-update',...(process.env.ARCHIVE_ZERO_ISOLATED_QA==='1'?['--no-sandbox']:[]),'--remote-debugging-port=0','--user-data-dir='+dir,origin+'/index.html'],{windowsHide:true,stdio:'ignore'});
  let active;
  for (let i=0;i<100 && !active;i++) {
    try { active = await readFile(path.join(dir,'DevToolsActivePort'),'utf8'); } catch { await sleep(100); }
  }
  if (!active) throw Error('Chromium DevTools 포트를 열 수 없습니다.');
  const targets = await (await fetch('http://127.0.0.1:'+active.split('\n')[0]+'/json/list')).json();
  socket = new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  socket.binaryType = 'arraybuffer';
  await once(socket,'open');
  let id = 0;
  const pending = new Map();
  const events = [];
  socket.addEventListener('message',({data})=>{
    const response = JSON.parse(typeof data === 'string' ? data : Buffer.from(data).toString('utf8'));
    if (response.id) pending.get(response.id)?.(response);
    else events.push(response);
  });
  const send = (method,params={}) => new Promise((resolve,reject)=>{
    const commandId = ++id;
    const timeout = setTimeout(()=>{pending.delete(commandId);reject(Error('DevTools timeout '+method));},8000);
    pending.set(commandId,response=>{
      clearTimeout(timeout);pending.delete(commandId);
      response.error ? reject(Error(JSON.stringify(response.error))) : resolve(response.result);
    });

    socket.send(JSON.stringify({id:commandId,method,params}));
  });
  const evaluate = async expression=>{
    const response = await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    return response.result.value;
  };
  const wait = async (expression,timeoutMs=3500)=>{
    const deadline=Date.now()+timeoutMs;
    do {
      if (await evaluate(expression)) return;
      await sleep(50);
    } while(Date.now()<deadline);
    throw Error('화면 조건 대기 실패: '+expression);
  };
  const click = async label=>evaluate('Array.from(document.querySelectorAll("button")).find(b=>b.getClientRects().length&&b.textContent.trim()==='+JSON.stringify(label)+').click()');
  await send('Network.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:origin+'/index.html'});
  await wait('document.querySelector("[name=player]") !== null');
  assert.equal(await evaluate('document.querySelector("[name=company]").value'),'성운산업');
  await evaluate('document.querySelector("[name=company]").value="은하 & <연구>"; document.querySelector("[name=player]").value="<img src=x onerror=alert(1)>"; document.querySelector("form").requestSubmit()');
  await wait('document.querySelector(".rail") !== null');
  assert.match(await evaluate('document.body.innerText'),/은하 & <연구>\s+GROUPWARE/);
  assert.equal(await evaluate('document.images.length'),0);
  await send('Page.reload');
  await wait('document.body.innerText.includes("2024017")');
  assert.match(await evaluate('document.body.innerText'),/<img src=x onerror=alert\(1\)>/);
  const suite = process.argv[2];
  if (suite) {
    const {run} = await import(new URL('../tests/'+suite+'.mjs',import.meta.url));
    await run({assert,send,evaluate,wait,click,origin});
  }
  for (const [width,height] of [[390,720],[1920,1080]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true);
  }
  const requests = events.filter(event=>event.method==='Network.requestWillBeSent').map(event=>event.params.request.url);
  assert.ok(requests.every(url=>url.startsWith(origin) || url==='about:blank'),requests.join(' '));
  assert.equal(events.filter(e=>e.method==='Runtime.exceptionThrown').length,0);
  assert.equal((await fetch(origin+'/js/main.js')).status,200);
  assert.equal((await fetch(origin+'/unavailable.txt')).status,404);
  console.log('Edge 브라우저 검사 통과'+(suite?' ('+suite+')':''));
} finally {
  socket?.close();
  const closed = browser && once(browser,'exit').catch(()=>{});
  browser?.kill();
  if (closed) await Promise.race([closed,sleep(1000)]);
  await new Promise(resolve=>server.close(resolve));
  await rm(dir,{recursive:true,force:true,maxRetries:3,retryDelay:150}).catch(()=>{});
}
