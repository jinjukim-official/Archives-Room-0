# 제0기록관리실 개발 진행

2026-12-02 기준. STEP 00에서 STEP 09까지와 하위 단계의 검증이 완료됐다. 실제 실행용 파일은 프로젝트의 `dist/`에 있다.

| 단계 | 상태 | 변경 및 실제 검증 |
|---|---|---|
| 00 | PASSED | 기준 세 파일을 읽고 PRD, 구조·게임 규칙, 시나리오 지도, 데이터 계약, 개발·테스트 계획 및 결정 기록을 작성했다. |
| 01 | PASSED | `index.html`, `style.css`, `ui.ts`, `main.ts` 및 정적 빌드를 구성했다. 타입 검사, 빌드, Edge 초기 설정·새로고침·입력 및 화면 검사를 통과했다. |
| 02 | PASSED | `model.ts`, `engine.ts`, `store.ts`, `format.ts`, `people.ts`를 추가했다. fixture 기반 결재·후속 업무·권한·검색·저장·DAG 3건을 통과했다. |
| 03 | PASSED | `chapter0.ts`, `rules-text.ts`의 발령·조직도·반려·7차 전문·Ch.01 전환을 검증했다. |
| 04-1 | PASSED | `chapter1.ts`의 세 오답 상태, 사본 반입, 원자 대체 및 대체 접수를 검증했다. |
| 04-2 | PASSED | `chapter2.ts`의 대기열, 권한 위반, 후보 생성과 삭제, 복원 및 Ch.03 연결을 검증했다. |
| 04-3 | PASSED | `chapter3.ts`의 사건 9개, 피해자 12명, 문장별 원문 및 미래 회신을 검증했다. 당시 자동 테스트 누적 8건. |
| 05 | PASSED | Edge MVP 경로 및 회귀 검사. 업무 링크와 자료 복귀, 오답과 정정, 좁은 창, 저장·설정 변경을 확인했다. `tests/mvp.mjs`, `MVP_REVIEW.md`. |
| 06-1 | PASSED | `chapter4.ts`의 5판본 및 14항 분류, 검색 제한 후 첨부 원문을 검증했다. |
| 06-2 | PASSED | `chapter5.ts`의 일지·백업·접속 확인, 독립 보존, 즉시 삭제와 복원 및 이전 세션 종료를 검증했다. |
| 06-3 | PASSED | `chapter6.ts`의 최초 등록, 권한 분리, 위임, 재협의 및 ORG-000 열람을 검증했다. 당시 자동 테스트 11건. |
| 07-1 | PASSED | `chapter7.ts`의 사망 연동과 반려, 증거 보존, 권한 회수, 삭제·퇴실 선택 및 복원을 검증했다. |
| 07-2 | PASSED | `chapter8.ts`, `closing.ts`의 조기 폐쇄 차단, 복구 12명, 이관 15명 및 종속 0건, 독립 순서, 실패 롤백과 인사 퇴실을 검증했다. 당시 자동 테스트 15건. |
| 08 | PASSED | `endings.ts`, `ending-routes.ts`와 체크포인트의 7종 엔딩, 8~11차, 재접속, 에필로그와 이력 보존을 검증했다. 당시 자동 테스트 18건. |
| 09 | PASSED | 타입 검사와 자동 테스트 22건, Edge MVP·전체 브라우저 경로, 정적 빌드 및 문서 검증 완료. `tests/catalog.test.mjs`, `tests/full.mjs`, `QA_REPORT.md`, `SCENARIO_VALIDATION.md`, `DEPLOYMENT_GUIDE.md`. |

## 검증 명령

- `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`
- `npm.cmd run test:browser -- mvp`, `npm.cmd run test:browser -- full`
- `npm.cmd install --package-lock-only --ignore-scripts --offline`

브라우저 QA는 임시 프로필의 Chromium 렌더러 크래시를 해결하기 위해 테스트 실행에만 `ARCHIVE_ZERO_ISOLATED_QA=1`을 적용했다. 닫힌 확인창 선택 및 60자 입력의 협폭 넘침을 수정한 뒤 전체 브라우저 검사를 다시 통과했다. 실제 페이지 요청을 루프백에서 확인했다. 독립 인간 플레이테스트, 실측 플레이 시간 및 외부 공개 배포는 검증 범위 밖이다.

## 재개

출시 후 동선 수정. 발령 메일에 ‘신규 부서 문서함’과 ‘기록보관소’의 관계를 표시했다. 기록보관소에서 인사 발령 조회 또는 첨부 수칙으로 바로 이동할 수 있다. Edge MVP 검사에서 두 화면과 조회 링크를 확인했다.

업무 지원을 공통 사이드 패널로 옮겼다. 화면을 이동해도 진행 중인 업무의 단계별 힌트와 원문 링크를 확인할 수 있다. 좁은 창에서는 본문 위에 배치한다. Edge MVP 및 전체 경로 회귀 검사를 통과했다.

그룹웨어 UI 개편. 업무 지원을 왼쪽 메뉴 아래에 배치했다. 메일·메신저·기록·사건·휴지통은 목록과 원문으로 나눴고, 출입 메뉴에 타임라인을 추가했다. 공통 스타일과 로컬 Noto Sans KR 파일을 적용했다. 목록 개편 중 발견한 조건부 원문 노출을 수정했다. 디자인 기준은 DESIGN_SYSTEM.md에 기록했다.

상단에 미열람 표시가 있는 종과 검색 아이콘을 적용했다. 중요 표시와 순서 조작에도 아이콘을 쓰고 글꼴 크기를 여섯 단계로 통일했다. 왼쪽 하단 버튼에서 현재 챕터 시작점 복원과 전체 저장 리셋을 확인 후 실행할 수 있다.

마지막 완료 단계는 09다. 기존 소스를 편집할 때 `README.md`의 빌드·검증 명령을 적용한다. 기획 기준은 프로젝트 루트의 `AGENTS.md`, `GAME_DESIGN.md`, `DEVELOPMENT_PROMPTS.md`에 있다. 변경 시나리오가 생기면 `SCENARIO_MASTER.md`, `DECISIONS.md`, 시나리오 테스트에 반영한다.
