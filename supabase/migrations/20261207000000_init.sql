-- 익명 집계(16항목)와 등록자 명단(4항목). 두 테이블을 잇는 열을 두지 않는다.
-- 시각 열을 어느 쪽에도 두지 않는다: 등록 시각 대조로 두 저장소가 연결되지 않게 하기 위함(과제 1 3번).
-- 두 테이블 모두 RLS를 켜고 정책을 두지 않는다 → anon/authenticated 접근 불가, 서버 함수(service role)만 접근.

create table public.aggregate (
  token            uuid primary key,                         -- ① 집계 회차 토큰
  source           text not null,                            -- ② 유입 경로 (진행자·조건 고정 회차는 '_operator'·'_fixed'로 분리)
  condition        text not null check (condition in ('point','score')),   -- ③ 결과 표시 조건
  consent          boolean not null default true,            -- ④ 고지 동의 여부 (동의 후에만 전송되므로 항상 참)
  age_ok           boolean,                                  -- ⑤ 연령 확인 여부 (null = 미통과)
  screen_1         text,                                     -- ⑥ 선별 문항 1 응답 ('no_answer' = 미응답)
  screen_2         text,                                     -- ⑦ 선별 문항 2 응답
  sentence_id      text,                                     -- ⑧ 체험 문장 식별자
  attempt_status   text check (attempt_status ~ '^(started|started_after_unavailable|not_started|rejected|unavailable:(unsupported|denied|busy)|aborted|na_age)$'),  -- ⑨ 체험 착수 여부
  listen_status    text check (listen_status in ('heard','not_heard','play_failed','play_blocked')),  -- ⑩ 기준 발화 듣기 여부
  attempts         integer not null default 0 check (attempts >= 0),        -- ⑪ 시도 회차
  result_shown     boolean not null default false,           -- ⑫ 결과 표시 도달 여부
  summary_reached  boolean not null default false,           -- ⑬ 결과 요약 도달 여부
  registered       boolean not null default false,           -- ⑭ 등록 여부
  revisit          boolean not null default false,           -- ⑮ 재방문 표시
  skip_reason      text check (skip_reason in ('cannot_speak_now','later','browsing','unsure','no_answer'))  -- ⑯ 미착수 이유
);

create table public.registrant (
  email             text primary key check (email = lower(email)),  -- 이메일 (소문자 정규화로 중복 방지)
  erase_token       text,                                           -- 삭제 확인 토큰
  erase_requests    integer not null default 0,                     -- 삭제 요청 횟수 (반복 요청 제한용)
  last_request_at   timestamptz                                     -- 최근 삭제 요청 시각 (반복 요청 제한용)
);

alter table public.aggregate  enable row level security;
alter table public.registrant enable row level security;
revoke all on public.aggregate, public.registrant from anon, authenticated;
