-- 2026-12-09 격리 재검증 반영(K-3·K-4·K-5). 익명 집계 17 → 21항목.
-- ⑱ 결과 출력 종류: 회차에서 마지막으로 표시한 결과의 범주값(지목 조건 'point:N'·'none', 점수 조건 'score:0-19' 등 20점 구간).
--    화자 차이로 출력이 한 음절이나 좁은 점수 구간에 쏠리는지, 지목 조건 안의 「어긋남 없음」 비율을 보기 위함.
-- ⑲ 거절 횟수 · ⑳ 처리 중단 횟수: 회차 안에서 누적한다. 결과를 받은 뒤의 거절·중단도 센다.
-- ㉑ 수집일: 서버가 행을 만들 때 한국 시간 날짜(일 단위)로 기록한다. 시·분은 남기지 않는다.
--    등록자 명단에는 날짜·시각 열을 두지 않는다. 열 신설 이전 행은 수집일이 비어 있다(null).
alter table public.aggregate add column output_kind text
  check (output_kind ~ '^(point:[1-9]|none|score:(0-19|20-39|40-59|60-79|80-100))$');
alter table public.aggregate add column reject_count integer not null default 0 check (reject_count between 0 and 999);
alter table public.aggregate add column abort_count  integer not null default 0 check (abort_count  between 0 and 999);
alter table public.aggregate add column collected_on date;
alter table public.aggregate alter column collected_on set default (now() at time zone 'Asia/Seoul')::date;
