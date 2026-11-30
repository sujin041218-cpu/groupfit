// 다른 페이지 안(예: 공개 링크의 미리보기 틀)에서 열렸는지. 이런 곳에서는 파일 내려받기·인쇄가 막혀 있어
// 신청 명단은 표 내용을 복사해 엑셀에 붙여넣는 방식으로 바꿉니다.
export const EMBED = (() => { try { return window.self !== window.top; } catch { return true; } })();
