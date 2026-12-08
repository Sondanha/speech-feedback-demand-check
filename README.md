# 콘텐츠 기반 한국어 학습 서비스의 발화 피드백 수요 검증 시스템

한국외국어대학교 「비즈니스시스템분석및설계」 기말 개인 프로젝트의 시제품이다. 혼자 한국어를 배우는 학습자가 문장을 듣고 따라 말하면, 시스템이 기준 발화와 비교한 결과를 무작위로 배정된 두 형태(어긋난 음절 지목 또는 종합 점수) 가운데 하나로 보여 주고, 결과를 본 사람이 출시 안내를 신청하는지를 익명으로 집계한다.

- **시연 주소:** https://speech-feedback-demand-check.vercel.app (모바일 브라우저 권장, 마이크 필요)
- **수집 기간:** 2026-12-07 ~ 2027-01-31

<p>
<img src="docs/screenshots/05_try.png" width="200" alt="따라 말하기 화면">
<img src="docs/screenshots/07_result_point.png" width="200" alt="지목 조건 결과">
<img src="docs/screenshots/08_result_score.png" width="200" alt="점수 조건 결과">
<img src="docs/screenshots/10_summary.png" width="200" alt="요약과 출시 안내">
</p>

## 개요

말하기 연습 수단은 대체로 점수와 등급을 돌려주어, 학습자가 자기 발화의 어느 지점이 기준과 어긋났는지 확인하기 어렵다. 이 시스템은 **어긋난 음절을 짚어 주는 형태의 피드백에 관심이 있는지를 출시 전에 확인하는 도구**다. 비교 대상을 「결과 없음」이 아니라 「점수」로 두어, 피드백의 유무가 아니라 형태에 따른 반응 차이를 본다.

대상은 한국 콘텐츠를 계기로 한국어를 배우기 시작했고 정규 어학 과정 밖에서 혼자 학습하는 만 14세 이상이다. 핵심 흐름은 **따라 말하기 녹음(입력) → 기준 발화 대비 편차 산출(처리) → 배정 형태의 결과 표시와 사전 등록(결과)**이다.

## 시연 방법

휴대폰 브라우저로 접속해 화면 언어를 고르고, 안내에 동의한 뒤 체험 문장 하나를 골라 기준 발화를 듣고 따라 말한다. 결과 형태를 직접 비교하려면 주소에 조건을 고정하는 변수를 붙인다. 이렇게 연 회차는 집계에서 분리된다.

- 지목 조건: https://speech-feedback-demand-check.vercel.app/?c=point
- 점수 조건: https://speech-feedback-demand-check.vercel.app/?c=score

체험 문장은 `값이 얼마예요?` · `학교에 같이 가요` · `좋은 하루 보내세요` 세 개다.

## 화면 구성

<table>
<tr>
<td align="center"><img src="docs/screenshots/01_notice.png" width="190"><br><sub>① 안내와 동의</sub></td>
<td align="center"><img src="docs/screenshots/03_screening.png" width="190"><br><sub>② 선별 문항</sub></td>
<td align="center"><img src="docs/screenshots/04_pick.png" width="190"><br><sub>③ 문장 선택</sub></td>
<td align="center"><img src="docs/screenshots/06_recording.png" width="190"><br><sub>④ 녹음</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/07_result_point.png" width="190"><br><sub>⑤ 결과: 지목 조건</sub></td>
<td align="center"><img src="docs/screenshots/08_result_score.png" width="190"><br><sub>⑥ 결과: 점수 조건</sub></td>
<td align="center"><img src="docs/screenshots/09_result_none.png" width="190"><br><sub>⑦ 결과: 크게 어긋난 곳 없음</sub></td>
<td align="center"><img src="docs/screenshots/10_summary.png" width="190"><br><sub>⑧ 요약과 사전 등록</sub></td>
</tr>
</table>

## 유스케이스 대응

| 유스케이스 | 화면 |
|:---|:---|
| `UC-01` 동의하고 대상 문항 응답하기 | ①·② |
| `UC-02` 따라 말하고 결과 받기 (대표) | ③~⑦ |
| `UC-03` 같은 문장 다시 시도하기 | ⑤~⑦의 `다시 말하기` |
| `UC-04` 출시 안내 보고 사전 등록하기 | ⑧ |
| `UC-05` 등록 정보 삭제 요청하기 | 첫 화면과 등록 완료 화면의 삭제 요청 |

## 구현 범위

| 구분 | 항목 |
|:---|:---|
| **실제 구현** | 화면 흐름과 화면 언어 5종, 동의·연령·선별 문항, 기준 발화 재생, 녹음과 거절 판정, 결과 형태 무작위 배정, 결과 이의 표시, 익명 집계, 사전 등록, 확인 링크 방식의 삭제 |
| **더미 구현** | 편차 산출과 음절 지목, 종합 점수 산출 |
| **미구현** | 출시 안내 메일 발송 |

편차 산출은 공개된 음성 처리 기법(MFCC와 DTW)으로 만든 규칙 기반 대조이며, 지목이 실제 발음 오류와 일치한다고 주장하지 않는다.

음성은 판정에만 쓰고 저장하지 않는다. 익명 집계와 이메일 명단은 서로 잇는 열이 없는 두 테이블에 나누어 두며, 이메일은 2027-03-07에 일괄 삭제한다.

## 기술 구성과 로컬 실행

프론트엔드는 프레임워크 없는 HTML·JavaScript, 서버는 Vercel 서버리스 함수, 저장소는 Supabase(PostgreSQL)다. 데이터베이스는 서버 함수에서만 접근한다.

```bash
npm install
# .env.local 에 SUPABASE_URL, SUPABASE_SECRET_KEY 를 넣고
# supabase/migrations/ 의 SQL을 적용한 뒤
node tools/dev-server.mjs 3000   # http://localhost:3000
```

## 한계

편차 산출이 더미이고 기준 발화가 한 사람의 녹음이어서 말 속도·음높이 같은 화자 차이도 편차로 잡힌다. 화면 언어 번역은 원어민 검수를 받지 않았고, 가격을 제시하지 않으므로 사전 등록은 지불 의사가 아니라 관심 신호로만 읽는다.
