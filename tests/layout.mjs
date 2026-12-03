export async function run({assert,evaluate,send,click}) {
  const nav=label=>evaluate(`document.querySelector(${JSON.stringify(`nav button[aria-label="${label}"]`)}).click()`);
  const geometry=()=>evaluate(`['.record-list','.record-detail>.panel','.record-detail .panel-heading','.record-detail .panel-body'].map(selector=>{
    const r=document.querySelector(selector).getBoundingClientRect();return [r.x,r.y,r.width,r.height];
  })`);
  await nav('메일');
  await evaluate('document.querySelector(".record-row").click()');
  const initial=await geometry();
  await click('중요 표시');
  assert.deepEqual(await geometry(),initial,'중요 표시 이후 카드와 헤더 위치 유지');
  await click('노트에 담기');
  assert.deepEqual(await geometry(),initial,'노트 저장 안내가 레이아웃을 밀지 않음');
  await click('메일 회신');
  assert.deepEqual(await geometry(),initial,'메일 읽기와 회신 작성의 카드 크기 유지');
  await click('답장 닫기');
  for(const [width,height] of [[1920,1080],[1280,720],[820,900],[390,720]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await nav('업무 홈');
    const headers=await evaluate(`Array.from(document.querySelectorAll('.home-view .panel')).map(panel=>{
      const header=panel.querySelector('.panel-heading'),title=header.querySelector('h2'),body=panel.querySelector('.panel-body');
      const card=panel.getBoundingClientRect(),h=header.getBoundingClientRect(),t=title.getBoundingClientRect(),b=body.getBoundingClientRect();
      const style=getComputedStyle(header),text=getComputedStyle(title);
      return {titleTop:Math.round(t.top-card.top),line:Math.round(h.bottom-card.top),bodyTop:Math.round(b.top-card.top),
        border:style.borderBottom,font:text.fontSize,weight:text.fontWeight,padding:getComputedStyle(body).paddingTop};
    })`);
    assert.ok(headers.length>=6);
    assert.equal(new Set(headers.map(header=>JSON.stringify(header))).size,1,`${width}px: 홈 전체 카드의 제목·구분선·본문 시작 위치와 스타일 통일`);
    for(const label of ['업무 홈','메일','조직도·인사정보','개인 업무 노트','문서함']) {
      await nav(label);
      const result=await evaluate(`(()=>{
        const main=document.querySelector('#main').getBoundingClientRect();
        const content=document.querySelector('.record-list')??document.querySelector('#main .panel');
        const r=content.getBoundingClientRect();
        return {overflow:document.documentElement.scrollWidth>innerWidth,
          fullWidth:Math.abs(main.right-innerWidth)<2,inside:r.left>=main.left&&r.right<=main.right+1,
          pagehead:!!document.querySelector('.pagehead'),bottom:main.bottom};
      })()`);
      assert.equal(result.overflow,false,`${width}px ${label}: 가로 넘침 없음`);
      assert.equal(result.fullWidth,true,`${width}px ${label}: 화면 끝까지 사용`);
      assert.equal(result.inside,true,`${width}px ${label}: 카드가 콘텐츠 영역 안에 표시`);
      assert.equal(result.pagehead,false,'중복 페이지 타이틀 제거');
      assert.ok(Math.abs(result.bottom-height)<2,'본문이 뷰포트 높이를 채움');
    }
    await nav('메일');
    await evaluate('document.querySelector(".record-row").click()');
    const before=await geometry();
    await evaluate('document.querySelector(".record-detail .panel-tools button[aria-label*=중요]").click()');
    assert.deepEqual(await geometry(),before,`${width}px: 중요 표시 후 레이아웃 유지`);
  }
  console.log('반응형 UI: 390/820/1280/1920px, 메일 액션 전후 레이아웃 검증 통과');
}
