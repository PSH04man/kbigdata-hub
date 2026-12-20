<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="K-BigData Hub 아이콘">

# K-BigData Hub

**문제를 맞히면 내 풀이가 GitHub에 올라갑니다.**

학과 코딩 포털의 문제 풀이를 내 저장소에 바로 쌓아 주는 크롬 확장프로그램

**학과 통합 포털의 공식 확장프로그램** · [포털 안내 페이지](https://portal.k-bigdata.kr/k-bigdata-hub.html)

![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![No dependencies](https://img.shields.io/badge/dependencies-0-2ea44f)

<img src="store/shots/v183_screenshot1.png" width="720" alt="문제를 맞히면 GitHub에 올릴지 묻는 확인 창과 다음 문제도 같은 이름으로 이어 가는 체크">

</div>

> 빅데이터소프트웨어공학과 학생 통합 포털(`portal.k-bigdata.kr`)에서만 동작합니다. 포털은 학생 로그인이 필요합니다.

## 이렇게 동작해요

1. 포털에서 문제를 풀고 **코드 실행 · 자동 채점**에서 정답이 나옵니다. (Ubuntu는 **맞혔어요**를 누릅니다.)
2. 확인 창에서 파일 이름을 보고 **올리기**를 누릅니다.
3. 코드와 README가 **커밋 하나로** 내 저장소에 올라갑니다.

```text
k-bigdataPortal/
└─ 기초350/
   ├─ Java/
   │  └─ JAVA-030. 삼각형 성립 여부/
   │     ├─ Main030.java
   │     └─ README.md
   └─ C/ · Python/ · SQL/ · Ubuntu/
```

## 지원하는 문제

| 문제 | 올라가나요 |
|---|---|
| 기초 코딩 450제 (Java · C · Python · SQL · Ubuntu) | ✅ 언어별 폴더 |

## 기능

- 코드는 내가 작성한 것만 올립니다. **정답 코드와 해설은 올리지 않습니다.**
- 450제는 README에 문제 문장과 입출력 예제도 함께 넣습니다. (설정에서 끌 수 있습니다)
- 같은 문제를 다시 올리면 새 파일로 추가할지(`Main030_2`) 덮어쓸지 고릅니다. 확인 창을 꺼 두었어도 이때는 물어보며, 내용이 같으면 올리지 않습니다.
- Java는 클래스 이름을 파일 이름에 맞춰 줍니다. (`Main` → `Main030`)
- 확인 창에서 이름을 `Java030`처럼 고치면 **다음 문제도 Java031처럼** 체크가 나옵니다. 켜고 올리면 다음 문제부터 그 이름으로 나오고, 다른 언어는 언어 이름(`Python030`)을 따라갑니다. 되돌리려면 `Main031`로 고쳐 적고 다시 켜면 됩니다.
- 올린 뒤 알림의 경로를 누르면 GitHub에서 그 파일이 열리고, 설정 창의 저장소 칸 옆 **열기 ↗**를 누르면 내 저장소가 열립니다.
- 처음 설치하면 [안내 사이트](https://psh04man.github.io/kbigdata-hub-site/)가 한 번 열립니다. (업데이트 때는 열리지 않습니다) 설정 창 아래 **설정 방법 보기**로 다시 열 수 있습니다.
- 올리기에 실패하면 알림 카드의 **다시 올리기**로 바로 다시 시도합니다.
- 채점에서 정답이 나오면 결과 아래에 **GitHub에 올리기** 버튼이 남아, 창을 닫았어도 다시 올릴 수 있습니다. 예전에 푼 문제는 다시 실행하면 됩니다.
- Ubuntu는 이미 **맞혔어요** 기록이 있는 문제에 **GitHub에 올리기** 버튼이 생깁니다.
- 확인 창 켜기·끄기, 문제 함께 올리기 켜기·끄기, 저장소·브랜치·폴더 설정, 라이트·다크 테마

<div align="center">
<img src="store/shots/v183_screenshot2.png" width="720" alt="설정 창과 GitHub에 올렸어요 알림">
</div>

## 설치

[크롬 웹 스토어에서 설치](https://chromewebstore.google.com/detail/k-bigdata-hub/ifmnjdcbbojifiogejdhfonbidmpolfp)하면 됩니다. 새 버전은 자동으로 업데이트됩니다.

"신뢰하지 않는 확장 프로그램"이라는 경고가 뜨면, 새로 올라온 확장이라 나오는 안내입니다. **설치 계속**을 누르세요.

코드를 직접 불러와 쓰려면 아래처럼 합니다.

1. 이 페이지의 **Code → Download ZIP**을 눌러 받고, 압축을 풉니다.
2. 크롬 주소창에 `chrome://extensions`를 입력합니다.
3. 오른쪽 위 **개발자 모드**를 켭니다.
4. **압축해제된 확장 프로그램을 로드합니다**를 눌러 `manifest.json`이 있는 폴더를 고릅니다.

불러온 폴더는 지우거나 옮기지 마세요. 직접 불러온 확장은 자동으로 업데이트되지 않습니다. 새 버전은 같은 폴더에 덮어쓴 뒤 확장 관리 화면에서 새로고침합니다.

## 처음 설정

1. 풀이를 올릴 저장소를 만듭니다. (이미 있으면 그대로)
2. 툴바의 K-BigData Hub 아이콘 → **GitHub로 로그인**을 누릅니다. (1.8.7부터)
   - 처음 한 번 크롬이 github.com 접속을 허락할지 묻습니다 → **허용**
   - 나온 코드를 **코드 복사하고 GitHub 열기**로 GitHub에 붙여 넣고 **Authorize**를 누릅니다.
   - 풀이를 올릴 저장소를 **Only select repositories**로 하나 골라 **Install**을 누릅니다.
3. 열려 있던 포털 탭을 새로고침합니다.

로그인하면 토큰은 8시간마다 저절로 새로 받아서, 6개월 동안 다시 로그인할 필요가 없습니다. 올릴 저장소를 바꾸려면 설정의 **저장소 바꾸기**에서 고릅니다.

<details><summary>토큰을 직접 넣고 싶다면</summary>

1. [Fine-grained 토큰](https://github.com/settings/personal-access-tokens/new?name=K-BigData+Hub&contents=write)을 만듭니다.
   - **Repository access:** Only select repositories → 올릴 저장소 하나
   - **Permissions:** Contents → **Read and write**
2. 설정 창의 **또는 GitHub 토큰 직접 넣기** 칸에 토큰을, 저장소 칸에 `아이디/저장소`를 넣고 **저장하기**를 누릅니다. 연결이 되는지, 토큰이 며칠 남았는지 바로 아래에 나옵니다.

| 알림에 보이는 번호 | 확인할 것 |
|---|---|
| 401 | 토큰이 틀렸거나 만료됨 |
| 403 | 토큰의 Contents 권한이 Read and write인지 |
| 404 | 저장소 이름, 토큰에서 고른 저장소 |

</details>

## 개인정보와 권한

- 토큰과 설정은 **내 브라우저에만** 저장하고, GitHub 말고는 어디에도 보내지 않습니다.
- 권한은 `storage`·`contextMenus`와 `api.github.com` 접속입니다. `github.com` 접속은 **GitHub로 로그인**을 쓸 때만 따로 묻습니다(로그인 코드·토큰 받기).
- 자세한 내용: [개인정보처리방침](store/PRIVACY.md)

토큰은 비밀번호와 같습니다. 실습실 같은 공용 PC에서는 다 쓴 뒤 설정에서 **로그아웃**을 누르거나(직접 넣은 토큰이면 칸을 지우고 저장) 확장을 삭제해 주세요.

공개 저장소에 올리면 코드와 문제 문장을 누구나 볼 수 있습니다. 숨기려면 비공개 저장소를 쓰거나 "문제도 함께 올리기"를 끄세요.

## 개발

확장 자체에는 외부 라이브러리가 없습니다. (화면 시험만 Playwright를 씁니다.)

| 파일 | 역할 |
|---|---|
| `portal.js` | 확장이 기대는 포털의 요소 이름·글자 (포털이 바뀌면 여기만 고침) |
| `content.js` | 포털의 정답 판정(자동 채점·"맞혔어요")을 감지하고 코드를 읽어 올리기 흐름을 시작 |
| `card.js` | 포털 화면 위의 알림 카드와 확인 창 |
| `background.js` | GitHub API로 커밋 |
| `lib.js` | 파일 이름·폴더·README 규칙 |
| `options.html`, `options.js` | 설정 창 |
| `watch/portal-check.mjs` | 매일 포털이 바뀌었는지 검사 (GitHub Actions `포털 감시`, 바뀌면 이슈) |
| `tests/screen.mjs` | 확장을 크로미움에 올려 가짜 포털·가짜 GitHub로 흐름 전체를 시험 |
| `build.py` | 스토어용 zip 만들기 (manifest가 가리키는 파일만) |

```bash
node test.js                 # 규칙 시험
npm install && npx playwright install chromium
npm run test:screen          # 화면 시험
py -I build.py               # dist/kbigdata-hub-<버전>.zip
```

글꼴은 [Pretendard](fonts/LICENSE.txt)(SIL Open Font License)를, 색은 [IBM Carbon Design System](https://github.com/carbon-design-system/carbon)(Apache-2.0)의 값을 씁니다.

## 라이선스

코드는 [MIT](LICENSE), 글꼴은 [SIL OFL 1.1](fonts/LICENSE.txt)을 따릅니다.
