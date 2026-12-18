# 찬양콘티 만들기 (공개 웹 버전)

로그인 없이 쓰는 무료 찬양콘티 앱입니다. 서버와 데이터베이스가 없는 정적 웹사이트라 무료 호스팅에 파일만 올리면 됩니다.

## 할 수 있는 것
- 키 변경: 오선보의 음표와 코드, 코드+가사 악보를 함께 조옮김
- A4, A3 한 장에 1~6곡 배치, 단의 가로와 곡의 세로 조절
- 여러 절이 있는 찬송가에서 부를 절만 골라 악보에 남기기
- 예배 제목, 날짜, 송폼, 메모 입력과 PDF 저장
- 설교문(PDF, DOCX, HWPX, TXT)으로 새찬송가와 복음성가 추천
- 'AI 연결'에 내 Gemini나 Claude API 키를 넣으면 악보 사진, 설교문, 유튜브 곡 정보를 앱 안에서 바로 읽습니다. 키가 없으면 요청 글을 쓰고 있는 AI 채팅에 붙여 넣고 답을 가져옵니다.
- 콘티와 곡을 파일로 보내고 불러오기
- 폰, 패드, PC에 웹앱으로 설치하고 인터넷 없이 열기

악보 사진을 자동으로 읽는 기능은 없습니다. 쓰고 있는 AI 채팅에 사진을 맡기고 답을 붙여 넣거나, 이미 읽어 둔 곡 파일을 불러옵니다.

## GitHub Pages에 올리기
1. [github.com](https://github.com)에서 계정을 만들고 로그인합니다.
2. 오른쪽 위 **+** → **New repository**를 누릅니다. 이름은 `conti`처럼 영어로 적고 **Public**을 고른 뒤 **Create repository**를 누릅니다.
3. **uploading an existing file**을 누르고, 이 폴더 **안의 파일을 모두** 끌어다 놓은 뒤 **Commit changes**를 누릅니다. 폴더째로 올리면 주소가 달라집니다.
4. **Settings** → **Pages**로 가서 Source는 **Deploy from a branch**, Branch는 **main**과 **/ (root)**를 고르고 **Save**를 누릅니다.
5. 몇 분 뒤 `https://내아이디.github.io/conti/` 주소로 열립니다.

고칠 때는 바뀐 파일을 같은 자리에 다시 올리면 됩니다.

## 데이터와 저작권
- 콘티와 사진은 쓰는 사람의 브라우저에만 저장되고 다른 곳으로 보내지 않습니다. 설교문은 저장하지 않습니다. AI 키를 연결하면 키는 그 브라우저에만 저장되고, 키와 악보 사진, 설교문은 고른 AI 회사(Google 또는 Anthropic)로만 보내집니다. 사용료는 키 주인의 계정에 청구됩니다. 브라우저 기록을 지우면 사라지므로 '파일로 보내기 → 모든 콘티와 곡'으로 백업하세요.
- 라이브러리와 글꼴은 jsDelivr, cdnjs, Google Fonts에서 받습니다.
- 저작권이 있는 악보나 곡 파일을 이 저장소에 올리지 마세요. 공개 저장소는 누구나 볼 수 있습니다. 들어 있는 예시 세 곡은 저작권이 끝난 찬송가입니다.

## 라이선스
코드는 MIT 라이선스입니다. 함께 쓰는 라이브러리: [abcjs](https://github.com/paulrosen/abcjs) (MIT), [jsPDF](https://github.com/parallax/jsPDF) (MIT), [PDF.js](https://github.com/mozilla/pdf.js) (Apache-2.0), IBM Plex Sans KR (OFL).
