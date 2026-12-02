# 구조
독립 정적 앱. src/model.ts는 자료·업무·저장 계약, src/catalog.ts는 챕터 조합, src/engine.ts는 권한·이벤트·결재, src/store.ts는 저장과 체크포인트, src/main.ts는 그룹웨어 렌더링을 담당한다. DOM 텍스트 노드로 이름과 콘텐츠를 렌더링한다. TypeScript 컴파일 후 상대 경로 ES 모듈을 제공한다. npm test는 동일 컴파일러 산출물과 브라우저 UI를 검증하는 진입점으로 둔다.
