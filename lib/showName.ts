// "0824 수영장의 사과 자일곱 자막" → "수영장의 사과" (날짜 단어 + 공연유형/회차 접미사 제거)
export function showName(title: string) {
  return title
    .replace(/^[^ ]+ /, '')
    .replace(/ (?:(?:낮공|밤공|세미막|페어막) )?자[가-힣]+.*$/, '')
    .trim() || title;
}
