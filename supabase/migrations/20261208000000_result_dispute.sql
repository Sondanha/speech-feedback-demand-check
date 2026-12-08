-- ⑰ 결과 이의 여부: 결과 화면의 「이 결과가 맞지 않는 것 같다」 누름(두 조건 공통, 회차당 1회). 익명 집계 16 → 17항목.
alter table public.aggregate add column result_dispute boolean not null default false;
