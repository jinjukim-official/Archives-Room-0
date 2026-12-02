# 제0기록관리실

가상의 사내 그룹웨어에서 사건 기록을 대조하고 결재를 처리하는 한국어 문서 추리 게임입니다. 프롤로그, 본편 8개 챕터, 엔딩 7종, 히든 에필로그를 플레이할 수 있습니다.

## 플레이

Node.js 22.14 이상이 필요합니다. GitHub에서 처음 내려받은 경우 프로젝트 폴더에서 의존성을 설치하고 게임을 빌드하세요.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run preview
```

빌드가 이미 있으면 `npm.cmd run preview`부터 실행하고 브라우저에서 [업무 시스템 열기](http://127.0.0.1:4173/)를 누르세요.

기업명과 사용자명을 입력하고 **업무 홈 → 오늘 예정 업무**에서 시작하세요. 자료를 열면 개인 업무 노트에 표시됩니다. 업무 지원 힌트는 원할 때 세 단계로 열 수 있습니다. 이름 옆 프로필 버튼에서 진행 중인 업무, 이전 세션과 엔딩 이력을 확인할 수 있습니다. 진행은 이 브라우저에 자동 저장됩니다.

## 소스 빌드와 검사

프로젝트 폴더에서 `npm ci`로 잠금 파일에 지정된 컴파일러를 설치하세요.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:browser -- mvp
npm.cmd run test:browser -- full
```

브라우저 검사는 Chromium 계열을 사용합니다. 사용자 지정 설치 경로가 있으면 `ARCHIVE_ZERO_BROWSER`를 지정하세요. 로컬 검증 조건과 결과는 [QA 보고서](docs/QA_REPORT.md)에 있습니다. 게임 플레이에는 서버 API, 계정, 외부 자산 및 외부 사업 시스템 연결이 필요하지 않습니다.

- [개발 및 재개 기록](docs/PROGRESS.md)
- [시나리오 검증](docs/SCENARIO_VALIDATION.md)에는 퍼즐과 엔딩 정보가 포함됩니다.
- [정적 배포 방법](docs/DEPLOYMENT_GUIDE.md)
