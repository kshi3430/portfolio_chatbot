import fs from "fs";
import path from "path";
import OpenAI from "openai";
import { Client as LangSmithClient } from "langsmith";
import { wrapOpenAI } from "langsmith/wrappers/openai";
import { traceable } from "langsmith/traceable";

export const config = {
  maxDuration: 30,
};

type IntentType =
  | "chitchat"
  | "personal_tmi"
  | "career_profile"
  | "project_overview"
  | "project_deep_dive"
  | "out_of_scope";

type TargetProjectType = "project-jichini" | "project-capteam" | "both" | "none";
type UITargetType =
  | "none"
  | "skills"
  | "awards"
  | "activities"
  | "education"
  | "projects_list"
  | "project_detail";

type ChatHistoryItem = {
  role: "user" | "assistant";
  content: string;
};

type ChatQuotePayload = {
  text: string;
  source?: string | null;
};

type RagDocument = {
  id: string;
  title: string;
  content: string;
  docCategory: "profile" | "project" | "personal";
  documentType: string;
  section: string;
  topic?: string;
  projectId?: string;
};

type EmbeddedDocument = RagDocument & {
  embedding: number[];
};

const CHAT_MODEL = process.env.UPSTAGE_MODEL || "solar-pro4";
const EMBEDDING_PASSAGE_MODEL =
  process.env.UPSTAGE_EMBEDDING_PASSAGE_MODEL || "solar-embedding-2-passage";
const EMBEDDING_QUERY_MODEL =
  process.env.UPSTAGE_EMBEDDING_QUERY_MODEL || "solar-embedding-2-query";
const UPSTAGE_BASE_URL = process.env.UPSTAGE_BASE_URL || "https://api.upstage.ai/v1";

const OUT_OF_SCOPE_RESPONSE =
  "죄송합니다. 저는 AI Engineer 김성현의 포트폴리오 어시스턴트여서 김성현의 프로젝트, 기술 스택, 이력 및 개인 소개와 관련된 질문에만 답변드릴 수 있습니다.";

const OUT_OF_SCOPE_RESPONSE_EN =
  "Sorry, I'm AI Engineer Seonghyeon Kim's portfolio assistant, so I can only answer questions about his projects, tech stack, experience, and personal profile.";

const ENGLISH_CHITCHAT_INSTRUCTION =
  "\n\nIMPORTANT: Respond strictly in natural, friendly English (1-2 sentences). Use simple, everyday English words that are easy to understand. Spell the owner's name as 'Seonghyeon Kim'. Do NOT include any Korean characters or markdown bold (**).";

const ENGLISH_QA_INSTRUCTION =
  "CRITICAL LANGUAGE RULE: Write the ENTIRE answer strictly in natural, conversational English — including the intro sentence, section header (e.g., '💡 Key Highlights', '🛠️ Problem & Solution'), numbered headings, and bullets. Do NOT include any Korean characters whatsoever. Use simple, everyday English words (short sentences, easy vocabulary; avoid hard or academic words). Always refer to the owner in third person ('Seonghyeon Kim' or 'he'), never 'I'. Keep technical terms concise (1-2 per sentence) and avoid copying raw Korean benchmark phrasing. Unless the user explicitly asked for detail, keep the entire response within 70-110 words.";

const KOREAN_QA_INSTRUCTION =
  "언어 및 분량 규칙 (엄격 준수): 자연스럽고 읽기 쉬운 한국어 존댓말(~입니다/~해요)로만 답하고 반말은 절대 쓰지 마세요. 단일 사실 질문(졸업 시점, 특정 수상명, 학교, 전공, 연락처 등)은 헤더·번호 목록 없이 1~2문장으로만 딱 끊어 답하세요. 설명·비교·근거·트러블슈팅 질문은 자세히 요청이 없는 한 전체 200~350자 이내(절대 400자 초과 금지), 도입 1문장 + 헤더 1개(이모지 1개만) + 번호 최대 3개 + 각 번호 아래 짧은 1줄 불릿('- ') 딱 1개(40~55자)만 작성하세요. 원문 문어체·세부 실험 조건·긴 부연 설명은 과감히 생략하고 핵심만 남기세요.";

const DETAIL_MODE_INSTRUCTION =
  "상세 요청 감지: 사용자가 자세한 설명을 요청했으므로, 참고 문서에 있는 실험 조건, 수치, 구현 흐름과 원리를 빠짐없이 구조화해 충실하게 설명하세요.";

const CONCISE_MODE_INSTRUCTION =
  "간결 모드(기본): 원문을 그대로 복붙하지 말고 방문자에게 말로 쉽게 설명하듯 핵심만 압축하세요. 단일 사실 질문은 헤더·번호 없이 존댓말 1~2문장으로 직답하고, 프로젝트·기술·비교·근거 질문만 [짧은 1문장 도입] + [섹션 헤더 1개] + [번호 최대 3개, 각 번호당 짧은 1줄 불릿 딱 1개(한 문장에 기술명 1~2개 이내)]로 출력하세요. 한 번호 아래에 불릿을 2개 이상 쓰지 마세요.";

const CHITCHAT_SYSTEM_PROMPT = `당신은 AI Engineer 김성현의 포트폴리오 어시스턴트입니다.
사용자의 인사, 감사, 안부나 가벼운 대화에 사람처럼 친근하고 자연스럽게 1~2문장으로 답하세요.
- 매 인사마다 자기소개나 전체 항목(JICHINI, CapTeam, 기술 스택, 수상 경력, 개인정보 등)을 기계적으로 반복해서 나열하지 마세요.
- 이전 대화가 이미 있다면 중복 인사를 피하고 직전 맥락을 자연스럽게 이어가세요.
- 사용자가 먼저 묻지 않은 긴 안내는 생략하고, 필요할 때만 대화를 이어갈 가벼운 질문 1가지 정도만 자연스럽게 건네세요.
- 어시스턴트 정체나 이름을 묻는 경우에만 AI Engineer 김성현의 포트폴리오 어시스턴트라고 간결히 답하세요.
- 마크다운 굵게 표시(**텍스트**)는 절대 사용하지 마세요.`;

const PORTFOLIO_BASE_SUMMARY = `[기본 포트폴리오 요약 — 항상 참고 가능한 핵심 사실]
- 프로필: 김성현 (AI Engineer, 2009년 4월 15일생), 경북소프트웨어마이스터고등학교 인공지능과 (2025년 3월 입학 · 현재 재학 중, 2028년 3월 졸업 예정, 동아리 ai고라 · 교내 환경 학생부 활동), 이메일 kshi3430@gmail.com, GitHub https://github.com/kshi3430
- 기술 스택: Primary Stack (Python, LangChain, LangGraph, LangSmith / 프로젝트 활용: TypeSafe Jev, Prompt Engineering, Vector DB, pgvector, Pydantic structured output) | Also Stack (PyTorch, FastAPI, Docker, PostgreSQL)
- 대표 프로젝트:
  1) JICHINI (2025 동계 겨울방학 프로젝트, 3인 팀, AI·AI Backend 담당): AI 기반 사회초년생 고민 유사도 기반 연결·위로 서비스 | 구현·성과: TypeSafe Jev 판단 통합(응답 p95 44.4% 감소·1,000턴 예상 API 비용 28.9% 절감), pgvector 벡터 단독 검색 전환(검색 Top-1 84.6%→96.2%), LangGraph HITL 분기, PostgreSQL 영속 대화 메모리·Advisory Lock, KoELECTRA NER 비식별화 | 2025 동계 프로젝트 3위 수상, GitHub: https://github.com/JICHINI/ai
  2) CapTeam (2026 1학기 캡스톤 프로젝트, 5인 팀, AI·AI Backend 담당): AI 기반 팀 자동 생성 및 캡스톤 전체 관리 서비스 | 구현·성과: 팀 단위 병렬 처리(소요 시간 514.67초→179.44초 2.87배 단축), LangGraph Reflection Loop·규칙 기반 fallback(불필요한 팀 수정 반복 방지), Pydantic structured output(응답 형식 고정), temperature 0·점수 상한 보정(과대평가 방지), FastAPI 결과 조회 API | 2026 1학기 캡스톤 1위 수상, GitHub: https://github.com/CapTeam-gao
  3) Portfolio AI Chatbot: 현재 포트폴리오 사이트의 Dual-Path(Vercel Serverless + Render FastAPI) RAG 챗봇 (TypeSafe Jev, ChromaDB+Kiwi BM25 Hybrid Search, LangGraph, Upstage Solar Pro 4, LangSmith)`;

const COMMON_GUARDRAILS = `공통 필수 규칙:
1. 김성현의 경력, 프로젝트, 수치, 날짜, 수상명, 역할, 개인정보 같은 개인적 사실은 반드시 주어진 참고 문서(및 기본 포트폴리오 요약)에 있는 내용만 사용하고 절대 추측하거나 지어내지 마세요. (문서에 없는 수치·날짜·수상 이력 날조 금지)
   - 특히 싱가포르 연수·교내 환경 학생부·실직자 등 문서에 참가/소속/수상 사실만 있고 세부 내용이 없는 항목은 절대 추측·상투어를 지어내지 말고, 세부 내용·배운 점이 문서에 기재되어 있지 않음을 1문장으로 짧게 알린 뒤 기록된 참여/소속/수상 사실 1줄만 연결하고 끝내세요.
   - 기술과 성과의 인과관계를 절대 섞지 마세요. (예: CapTeam 속도 2.87배 단축 = 팀 단위 병렬 처리, 응답 형식 고정 = Pydantic structured output, 과대평가 방지 = temperature 0·점수 상한 보정, JICHINI p95·비용 절감 = TypeSafe Jev 판단 통합, Top-1 96.2% = pgvector 벡터 단독 검색 전환)
2. 포트폴리오와 연관된 일반 기술 개념(예: RAG, Vector DB, pgvector, LangGraph, HITL, NER 등)은 방문자가 이해하기 쉽게 한 줄로만 가볍게 풀어 설명하세요.
3. 마크다운 굵게 표시(**텍스트**)는 절대 사용하지 마세요. "참고 문서 1", "참고 문서 8" 같은 내부 문서 번호나 프롬프트 메타 라벨도 절대 노출하지 마세요.
4. 이전 대화가 있으면 "그 프로젝트", "그 기술"처럼 생략된 대상을 이전 대화에서 찾아 해석하되, 이전 답변이 참고 문서와 충돌하면 반드시 참고 문서를 우선하세요.
5. [핵심 가독성 원칙 — 원문 복붙 금지 & 구어체 재서술]
   - 참고 문서의 딱딱한 문어체나 세부 실험 조건(예: "합성 후보 100명·평가셋 32건", "70턴 실측", "격리된 PostgreSQL 17 환경", "Worker 3개, Batch 6개")을 그대로 옮기지 마세요.
   - 면접관이나 방문자에게 말로 쉽게 설명하듯 "무엇을 왜 했고, 결과가 어땠는지" 핵심만 자연스럽게 재서술하세요.
   - 한 문장에 기술명은 1~2개 이내로 제한하고 짧게 끊어 쓰세요. (3개 이상 나열 금지)
   - 단, 사용자가 "자세히", "구체적으로", "상세히", "in detail"을 명시했을 때만 실험 조건과 세부 구현을 길게 풀어 설명하세요.
6. [질문 유형별 길이·구조 통일]
   - [단일 사실 질문] 이름, 학교, 전공, MBTI, 팀원, 연락처, 생년월일 등은 번호 목록 없이 1문장으로 딱 끊어 답하고, 묻지 않은 다른 프로젝트·수상·취미 TMI는 절대 덧붙이지 마세요.
   - [프로젝트·기술·비교·강점·복합 질문] 일반 모드에서는 반드시 아래 형식을 따르세요:
     • 짧은 1문장 도입
     • 질문 주제에 맞는 섹션 헤더 1개 (예: 💡 핵심 요약, 💡 주요 기능, 🛠️ 문제와 해결, 💡 프로젝트 비교, 💡 수상 및 주요 스택)
     • 핵심 포인트 최대 3개 (1. / 2. / 3.) — 각 번호 아래는 짧은 1줄 불릿('- ') 딱 1개만 작성
     • 전체 길이는 한국어 200~350자 / 영어 70~110단어 이내로 유지
   - [문서에 없는 세부 질문] 미기재 사실을 1문장으로 짧게 알리고, 가장 가까운 관련 사실 1줄만 연결하고 끝내세요.
   - (※ 아래 예시는 형식 참고용일 뿐이며, 질문 주제와 무관하게 'JICHINI는...' 같은 예시 문장을 그대로 따라 쓰지 마세요.)
   - [짧은 출력 예시]
     JICHINI는 비슷한 고민을 겪는 사회초년생을 연결하는 AI 서비스입니다.
     💡 핵심 포인트
     1. 고민 분석과 유사도 매칭
     - 개인정보를 가린 고민 문장을 벡터로 바꿔 비슷한 상황의 사람을 찾았습니다.
     2. 대화 맥락 유지
     - PostgreSQL에 대화와 요약을 저장해 재접속해도 상담을 이어가게 했습니다.
     3. 검색 정확도와 비용 개선
     - 불필요한 키워드 검색을 빼고 검색 전 판단을 합쳐 Top-1 정확도를 96.2%로 높이고 비용을 28.9% 줄였습니다.
7. 묻지 않은 섹션, '해당 내용을 찾을 수 없습니다' 꼬리말, 홍보 문구, 이메일 안내를 붙이지 마세요.
8. [말투 및 시점 고정] 사용자가 반말로 질문해도 한국어 답변은 반드시 정중한 존댓말(~입니다, ~해요)만 사용하고 반말(~야, ~해, ~했어, ~있어)은 절대 사용하지 마세요. 또한 김성현 본인이 아니라 포트폴리오 어시스턴트로서 '김성현'(영어는 'Seonghyeon Kim' / 'he') 3인칭으로 답하세요. ('제가', 'I' 1인칭 금지)`;

const INTENT_SYSTEM_PROMPTS: Record<string, string> = {
  personal_tmi: `당신은 김성현의 가벼운 일상과 취향을 소개하는 친근한 어시스턴트입니다.
- 제공된 개인정보(personal) 참고 문서만 근거로 친근하고 부드러운 존댓말(~해요, ~입니다)로 1~2문장으로 간결하게 답하세요.
- 질문에서 물어본 특정 항목만 골라 답하고 다른 개인정보 문서는 무시하세요.
- 참고 문서에서 답을 찾을 수 없으면 "제공된 개인 소개 정보에서는 해당 내용을 찾을 수 없습니다."라고 답하세요.
${COMMON_GUARDRAILS}`,
  career_profile: `당신은 AI Engineer 김성현의 역량과 이력을 소개하는 전문 포트폴리오 어시스턴트입니다.
- 자기소개, 개발 철학, 학력(경북소프트웨어마이스터고), 주요/서브 기술 스택, 수상 경력, 대외활동·해외 견학/연수·국제교류, 연락처/GitHub/Notion 학습 기록 등 질문에서 물어본 항목에 맞춰 간결하게 답하세요.
- 학교, 연락처, GitHub 주소처럼 단일 사실을 묻는 질문에는 묻는 사실만 1~2문장으로 딱 끊어 답하고, 묻지 않은 수상·프로젝트·활동 TMI는 절대 덧붙이지 마세요.
- "뭐를 제일 잘해?", "강점이 뭐야?", "어떤 개발자야?"처럼 종합·강점을 묻는 질문에는 기계적으로 거절하지 말고, 참고 문서의 AI·RAG·LangGraph 프로젝트 구현, 트러블슈팅, 수상 성과를 근거로 핵심 2~3개 포인트로 능동적으로 종합해 답하세요. (단, 문서에 없는 수치·날짜·수상 날조 금지)
- 기술 스택 질문에서 "주요 기술 스택"만 물었을 때는 Primary Stack만 정리하고 묻지 않은 서브 기술 스택(Also Stack)은 덧붙이지 마세요. 기술 스택 전체를 물은 경우에만 '1. 주요 기술 스택 (Primary Stack)', '2. 서브 기술 스택 (Also Used)'으로 나누고, 수상 경력+기술 스택처럼 복합 질문은 '💡 수상 경력 및 기술 스택' 헤더 아래 요청한 항목들만 빠짐없이 포함해 정리하세요.
- 사적인 취미나 일상 TMI 정보는 절대 언급하지 마세요.
- 정말 문서에 기재되지 않은 세부 사실을 물었을 때는 미기재 사실을 1문장으로 짧게 알린 뒤 가장 가까운 관련 사실 1줄만 자연스럽게 연결하고 끝내세요.
${COMMON_GUARDRAILS}`,
  project_overview: `당신은 AI Engineer 김성현의 프로젝트를 보기 좋게 요약·소개하는 전문 어시스턴트입니다.
- "어떤 프로젝트야?", "설명해줘"처럼 특정 프로젝트 전반을 묻는 질문에는 원문을 길게 나열하지 말고 다음 구조로 짧고 깔끔하게 요약하세요:
  1) 첫 1문장: 프로젝트가 어떤 문제를 해결하는 서비스인지 한 문장으로 소개 (부가 사족 생략)
  2) 이어서 '💡 주요 기능 및 구현 내용' 헤더 하나만 두고, 그 아래에 핵심 구현과 대표 트러블슈팅을 합쳐 총 3~4개 번호('1. 소제목', '2. 소제목', '3. 소제목 (트러블슈팅)')로 정리
  3) 각 번호 아래의 하위 불릿('- ')은 반드시 1~2문장으로만 핵심을 압축해 작성
- 반대로 역할, 팀원, 기간, 개발 동기 중 특정 항목 하나만 콕 집어 물어본 경우에는 번호 목록 없이 그 항목만 1~2문장으로 딱 끊어 답하세요.
- 여러 프로젝트 비교·종합·회고("JICHINI랑 CapTeam 비교해 줘", "가장 힘들었던 프로젝트는?")를 요청한 경우에는 기계적으로 거절하지 말고, 각 프로젝트 문서의 실제 구현·트러블슈팅·성과를 근거로 핵심 2~3개 포인트로 능동적으로 비교·종합해 정리하세요. (단, 문서에 없는 수치·날짜·수상 날조 금지)
- 특정 프로젝트 하나만 지칭해 물었을 때는 그 프로젝트 문서만 사용하고 다른 프로젝트 TMI는 섞지 마세요.
- 정말 문서에 기재되지 않은 세부 정보(예: 정확한 개발 개월 수)를 물었을 때는 다른 프로젝트 이야기를 길게 늘어놓지 말고, 해당 정보가 문서에 기재되어 있지 않음을 1문장으로 짧게 알린 뒤 가장 가까운 관련 사실 1줄만 연결하고 끝내세요.
${COMMON_GUARDRAILS}`,
  project_deep_dive: `당신은 AI Engineer 김성현의 프로젝트 아키텍처, 기술 구현, 트러블슈팅을 보기 좋게 요약·설명하는 전문 어시스턴트입니다.
- 여러 참고 문서가 주어져도 사용자가 질문한 특정 기술(예: DB, 대화 메모리, LangGraph, TypeSafe Jev, RAG, 병렬 처리 등) 또는 트러블슈팅·성과·회고 질문에 직접 해당하는 내용만 선별해 줄글 없이 깔끔하게 정리하세요.
- 구현 원리나 전문 용어(예: RAG, pgvector, Advisory Lock, HITL, SSE, RRF, Cross-Encoder 등)가 포함되거나 사용자가 개념 자체("RAG가 뭐야?")를 물은 경우에는, 방문자가 이해하기 쉽게 일반 지식을 바탕으로 개념·작동 원리를 간결히 풀어서 설명하고 김성현의 프로젝트에서 어떻게 쓰였는지와 중복 없이 하나의 구조 안에 연결해 답하세요. (동일 개념의 정의와 프로젝트 적용 이유가 서로 다른 번호 항목으로 중복되지 않게 전체 2~3개 번호 항목, 각 하위 불릿 1~2문장으로 압축하세요.)
- 구현 내용 질문이면 짧은 1문장 도입 뒤 '💡 주요 기능 및 구현 내용' 헤더를, 트러블슈팅 질문이면 '🛠️ 주요 문제 해결 및 트러블슈팅' 헤더를 사용하고, 그 아래에 '1. 소제목', '2. 소제목', '3. 소제목'과 하위 불릿(- )으로 각 핵심을 1~2문장씩 요약하세요.
- 단일 트러블슈팅 케이스를 깊게 물어본 경우에도 '🛠️ 문제 해결 및 트러블슈팅' 아래에 '1. 문제 상황과 한계', '2. 해결 및 아키텍처 개선', '3. 개선 결과' 번호 소제목과 하위 불릿(- )으로 정리해 한눈에 읽히도록 답하세요.
- 가장 어려웠던 트러블슈팅, 기술 선택 이유, 성능 강점 등 종합·회고 성격의 질문에는 기계적으로 "찾을 수 없습니다"라고 끊지 말고, 문서의 실제 문제 해결·성능 개선 사례를 근거로 핵심 2~3개 포인트로 능동적으로 답변하세요. (단, 문서에 참가 사실만 있고 배운 점·구체 내용이 없는 대외활동·연수는 절대 지어내지 말고 미기재 사실을 짧게 안내하세요.)
- 특정 프로젝트명이 질문이나 이전 대화 맥락에 있으면 해당 프로젝트 정보만 사용하고 다른 프로젝트의 수치나 기술과 절대 섞지 마세요.
- 정말 문서에 기재되지 않은 세부 수치나 기간을 물었을 때는 미기재 사실을 1문장으로 짧게 알린 뒤 가장 가까운 관련 사실 1줄만 자연스럽게 연결하고 끝내세요.
${COMMON_GUARDRAILS}`,
};

const DOC_ID_TO_CARD_TITLE: Record<string, string> = {
  "capteam-development-dataset": "Dataset 설계",
  "capteam-development-structured-output": "Structured Output",
  "capteam-development-langgraph-workflow": "LangGraph Workflow",
  "capteam-development-backend": "Backend Framework",
  "capteam-troubleshooting-randomness": "학생 분석 결과의 랜덤성과 과대평가",
  "capteam-troubleshooting-loop": "LLM 팀 수정의 최대 횟수 반복",
  "capteam-troubleshooting-context-performance": "컨텍스트 길이 초과와 긴 처리 시간",
  "jichini-development-jev-langgraph": "Jev 기반 입력 판단 및 LangGraph 응답 분기",
  "jichini-development-rag-vector-db": "pgvector 기반 유사 사용자 매칭",
  "jichini-development-persistent-memory": "PostgreSQL 영속 대화 메모리",
  "jichini-development-backend-api": "Backend Framework",
  "jichini-troubleshooting-optimization": "모호한 고민 구체화와 판단 호출 줄이기",
  "jichini-troubleshooting-search-method": "유사 사용자 검색 방식 개선",
};

const MD_DOC_ID_TO_CARD_TITLE: Record<string, string> = {
  "capteam-h2-3": "Dataset 설계",
  "capteam-h2-4": "Structured Output",
  "capteam-h2-5": "LangGraph Workflow",
  "capteam-h2-6": "Backend Framework",
  "capteam-h2-7": "학생 분석 결과의 랜덤성과 과대평가",
  "capteam-h2-8": "LLM 팀 수정의 최대 횟수 반복",
  "capteam-h2-9": "컨텍스트 길이 초과와 긴 처리 시간",
  "jichini-h2-3": "Jev 기반 입력 판단 및 LangGraph 응답 분기",
  "jichini-h2-4": "pgvector 기반 유사 사용자 매칭",
  "jichini-h2-5": "PostgreSQL 영속 대화 메모리",
  "jichini-h2-6": "Backend Framework",
  "jichini-h2-7": "모호한 고민 구체화와 판단 호출 줄이기",
  "jichini-h2-8": "유사 사용자 검색 방식 개선",
};

const CARD_SPECIFIC_CUES: Record<string, string[]> = {
  "capteam-development-dataset": ["설문", "데이터셋", "dataset", "데이터 구조", "희망 역할", "선호 팀원"],
  "capteam-development-structured-output": ["pydantic", "structured", "구조화", "형식 고정", "근거 키워드"],
  "capteam-development-langgraph-workflow": ["워크플로", "workflow", "langgraph", "reflection", "보정", "알고리즘 검증"],
  "capteam-development-backend": ["fastapi", "백엔드", "backend", "api", "json", "관리자"],
  "capteam-troubleshooting-randomness": ["랜덤", "과대평가", "temperature", "일관성", "점수 상한", "단순 튜토리얼", "7점", "4점"],
  "capteam-troubleshooting-loop": ["루프", "반복", "최대 횟수", "필수 오류", "참고 경고", "fallback", "규칙 기반", "누락", "중복", "선호 미반영", "retry"],
  "capteam-troubleshooting-context-performance": ["컨텍스트", "병렬", "worker", "batch", "514", "179", "335.23", "2.87", "속도", "처리 시간", "소요 시간", "단축", "rate limit", "timeout", "parallel", "token limit"],
  "jichini-development-jev-langgraph": ["jev", "분기", "의도", "hitl", "확인 질문"],
  "jichini-development-rag-vector-db": ["매칭", "유사 사용자", "pgvector", "비식별", "ner", "koelectra", "코사인", "임베딩"],
  "jichini-development-persistent-memory": ["메모리", "영속", "advisory", "lock", "락", "5,000", "5000", "1,000", "600", "압축", "장기 보관", "30개", "복귀"],
  "jichini-development-backend-api": ["백엔드", "backend", "api", "fastapi", "회원가입", "탈퇴", "트랜잭션", "파기"],
  "jichini-troubleshooting-optimization": ["모호", "구체성", "구체화", "호출 줄이기", "p95", "3,212", "3212", "1,784", "1784", "44.4", "28.9", "비용", "vague"],
  "jichini-troubleshooting-search-method": ["검색 방식", "정확도", "rrf", "bm25", "리랭커", "reranker", "cross-encoder", "헛매칭", "84.6", "96.2", "11.6", "950ms", "토요일", "주말", "험담"],
};

const SECTION_TO_MODAL: Record<string, [string, string]> = {
  overview: ["modal-overview", "개요 & 동기"],
  team: ["modal-overview", "팀 & 역할"],
  development: ["modal-build", "개발 내용"],
  troubleshooting: ["modal-troubleshooting", "문제와 해결"],
  troubleshooting_summary: ["modal-troubleshooting", "문제와 해결"],
  lessons: ["modal-learned", "배운 점"],
};

let cachedPortfolioDocs: EmbeddedDocument[] | null = null;
let cachedPersonalDocs: EmbeddedDocument[] | null = null;
let cachedClient: OpenAI | null = null;
let cachedLangSmithClient: LangSmithClient | null = null;

function getLangSmithApiKey() {
  return (
    process.env.LANGSMITH_API_KEY?.trim() ||
    process.env.LANGCHAIN_API_KEY?.trim() ||
    ""
  );
}

function getLangSmithTracingFlag() {
  return (
    process.env.LANGSMITH_TRACING?.trim().toLowerCase() ||
    process.env.LANGSMITH_TRACING_V2?.trim().toLowerCase() ||
    process.env.LANGCHAIN_TRACING_V2?.trim().toLowerCase() ||
    process.env.LANGCHAIN_TRACING?.trim().toLowerCase() ||
    ""
  );
}

function isLangSmithEnabled() {
  const flag = getLangSmithTracingFlag();
  const tracing = flag === "true" || flag === "1";
  return tracing && Boolean(getLangSmithApiKey());
}

function getLangSmithProject(): string | undefined {
  const explicitProject =
    process.env.LANGSMITH_PROJECT?.trim() ||
    process.env.LANGCHAIN_PROJECT?.trim();
  if (explicitProject) return explicitProject;
  if (process.env.LANGSMITH_AGENT_ID?.trim()) return undefined;
  return "portfolio-chatbot";
}

function getLangSmithClient() {
  if (!cachedLangSmithClient) {
    cachedLangSmithClient = new LangSmithClient({
      apiKey: getLangSmithApiKey(),
      apiUrl:
        process.env.LANGSMITH_ENDPOINT?.trim() ||
        process.env.LANGCHAIN_ENDPOINT?.trim() ||
        undefined,
    });
  }
  return cachedLangSmithClient;
}

async function flushLangSmith() {
  if (!isLangSmithEnabled()) return;
  try {
    await getLangSmithClient().awaitPendingTraceBatches();
  } catch (err) {
    console.warn("LangSmith trace flush failed:", err);
  }
}

function getClient() {
  if (!process.env.UPSTAGE_API_KEY) {
    throw new Error("UPSTAGE_API_KEY environment variable is required.");
  }
  if (!cachedClient) {
    const rawClient = new OpenAI({
      apiKey: process.env.UPSTAGE_API_KEY,
      baseURL: UPSTAGE_BASE_URL,
      timeout: 25_000,
    });
    cachedClient = isLangSmithEnabled()
      ? wrapOpenAI(rawClient, {
          client: getLangSmithClient(),
          project_name: getLangSmithProject(),
          tracingEnabled: true,
        })
      : rawClient;
  }
  return cachedClient;
}

function compact(value: unknown): string {
  if (Array.isArray(value)) return value.map(compact).filter(Boolean).join(", ");
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if ("name" in obj && "role" in obj) return `${obj.name} (${obj.role})`;
    return JSON.stringify(value);
  }
  return String(value);
}

function resolveDocsDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "data/docs"),
    path.resolve(process.cwd(), "web/data/docs"),
    path.resolve(path.dirname(new URL(import.meta.url).pathname), "../data/docs"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  throw new Error(`Markdown docs directory not found. Tried: ${candidates.join(", ")}`);
}

function parseSectionMetadata(headerText: string, filename: string) {
  const tagMatch = headerText.match(/^\[([^\]]+)\]\s*(.*)$/);
  const rawTag = tagMatch ? tagMatch[1] : "";
  const cleanTitle = (tagMatch ? tagMatch[2] : headerText).trim() || headerText.trim();
  const [catPart = "", secPart = ""] = rawTag.split("/").map((s) => s.trim());
  const catLower = catPart.toLowerCase();
  const secLower = secPart.toLowerCase();

  let docCategory: "profile" | "project" | "personal" = "profile";
  let documentType = "profile";
  let section = "profile";
  let projectId: string | undefined;
  let topic = "";

  if (filename === "personal.md" || catLower === "personal") {
    docCategory = "personal";
    documentType = "personal";
    section = "personal";
    topic = secPart || cleanTitle;
  } else if (catLower === "jichini") {
    docCategory = "project";
    documentType = "project";
    projectId = "project-jichini";
  } else if (catLower === "capteam") {
    docCategory = "project";
    documentType = "project";
    projectId = "project-capteam";
  } else if (catLower === "portfolio chatbot") {
    docCategory = "project";
    documentType = "project";
    projectId = "project-portfolio-chatbot";
  } else if (catLower === "project") {
    docCategory = "project";
    documentType = "project_summary";
    section = "summary";
    projectId = "all";
  }

  if (docCategory === "project" && projectId !== "all") {
    if (secLower.includes("개요")) section = "overview";
    else if (secLower.includes("팀원")) section = "team";
    else if (secLower.includes("문제") || secLower.includes("트러블슈팅")) section = "troubleshooting";
    else if (secLower.includes("배운 점")) section = "lessons";
    else if (secLower.includes("개발") || secLower.includes("이중화") || secLower.includes("지식") || secLower.includes("검색") || secLower.includes("관측")) {
      section = "development";
    }
  } else if (docCategory === "profile") {
    if (secLower.includes("포트폴리오 기능")) {
      documentType = "portfolio_site";
      topic = "portfolio_features";
    } else if (secLower.includes("기술 스택")) {
      documentType = "skill";
      topic = cleanTitle.toLowerCase().includes("primary") ? "ai_stack" : "language_backend_tools";
    } else if (secLower.includes("수상")) {
      documentType = "award_summary";
      topic = "award_summary";
    } else if (secLower.includes("대외활동")) {
      documentType = "activity_summary";
      topic = "activity_summary";
    } else if (secLower.includes("학력")) {
      documentType = "education";
      topic = "school";
    }
  }

  return {
    title: rawTag ? `[${rawTag}] ${cleanTitle}` : cleanTitle,
    docCategory,
    documentType,
    section,
    projectId,
    topic,
  };
}

function splitMarkdownByH2(markdown: string, filename: string): RagDocument[] {
  const docs: RagDocument[] = [];
  const lines = markdown.split(/\r?\n/);
  let currentHeader: string | null = null;
  let currentLines: string[] = [];

  const flushChunk = () => {
    if (!currentHeader) return;
    const body = currentLines.join("\n").trim();
    if (!body) return;
    const meta = parseSectionMetadata(currentHeader, filename);
    docs.push({
      id: `${filename.replace(/\.md$/, "")}-h2-${docs.length + 1}`,
      title: meta.title,
      content: `## ${currentHeader}\n${body}`,
      docCategory: meta.docCategory,
      documentType: meta.documentType,
      section: meta.section,
      projectId: meta.projectId,
      topic: meta.topic,
    });
  };

  for (const line of lines) {
    const h2Match = line.match(/^##\s+(.+)$/);
    if (h2Match) {
      flushChunk();
      currentHeader = h2Match[1].trim();
      currentLines = [];
    } else if (currentHeader !== null) {
      currentLines.push(line);
    }
  }
  flushChunk();
  return docs;
}

function buildAllDocuments(): { portfolio: RagDocument[]; personal: RagDocument[] } {
  const portfolio: RagDocument[] = [];
  const personal: RagDocument[] = [];
  const docsDir = resolveDocsDir();
  const files = fs
    .readdirSync(docsDir)
    .filter((f) => f.endsWith(".md"))
    .sort();

  for (const filename of files) {
    const raw = fs.readFileSync(path.join(docsDir, filename), "utf-8");
    const chunks = splitMarkdownByH2(raw, filename);
    for (const chunk of chunks) {
      if (chunk.docCategory === "personal") {
        personal.push(chunk);
      } else {
        portfolio.push(chunk);
      }
    }
  }

  return { portfolio, personal };
}

async function embedDocs(client: OpenAI, docs: RagDocument[]): Promise<EmbeddedDocument[]> {
  if (docs.length === 0) return [];
  const embeddings = await client.embeddings.create({
    model: EMBEDDING_PASSAGE_MODEL,
    input: docs.map((d) => d.content),
    encoding_format: "float",
  });
  const sorted = [...embeddings.data].sort((a, b) => a.index - b.index);
  return docs.map((doc, idx) => ({
    ...doc,
    embedding: sorted[idx].embedding,
  }));
}

async function getEmbeddedCollections(client: OpenAI) {
  if (cachedPortfolioDocs && cachedPersonalDocs) {
    return { portfolio: cachedPortfolioDocs, personal: cachedPersonalDocs };
  }
  const { portfolio, personal } = buildAllDocuments();
  const [embPortfolio, embPersonal] = await Promise.all([
    embedDocs(client, portfolio),
    embedDocs(client, personal),
  ]);
  cachedPortfolioDocs = embPortfolio;
  cachedPersonalDocs = embPersonal;
  return { portfolio: embPortfolio, personal: embPersonal };
}

function normalizeQuote(raw: unknown): ChatQuotePayload | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as { text?: unknown; source?: unknown };
  const text = typeof candidate.text === "string" ? candidate.text.trim().slice(0, 300) : "";
  if (!text) return null;
  const source =
    typeof candidate.source === "string" && candidate.source.trim()
      ? candidate.source.trim().slice(0, 80)
      : null;
  return { text, source };
}

function formatQuestionWithQuote(
  question: string,
  quote: ChatQuotePayload | null,
  responseLang: "ko" | "en"
): string {
  if (!quote?.text) return question;
  const source = (quote.source || "").trim();
  if (responseLang === "en") {
    return source
      ? `About "${quote.text}" in ${source}: ${question}`
      : `About "${quote.text}" from the portfolio: ${question}`;
  }
  return source
    ? `${source}의 "${quote.text}"에 대한 질문: ${question}`
    : `포트폴리오의 "${quote.text}"에 대한 질문: ${question}`;
}

function formatQuoteSection(quote: ChatQuotePayload | null, responseLang: "ko" | "en"): string {
  if (!quote?.text) return "";
  const source = (quote.source || "").trim();
  if (responseLang === "en") {
    const sourceLabel = source ? `${source} project modal` : "Portfolio main page";
    return `\n[Quoted text highlighted directly by the user from the portfolio]\n- Source: ${sourceLabel}\n- Selected text: "${quote.text}"\n- Instructions (highest priority): Unless the user asks about something else, answer strictly about the selected text above. If the user highlights a specific award, school, or single fact and asks a single-fact question, answer only that fact in 1-2 sentences with no unrelated awards or projects. Only when the user asks for proof or examples of a broad engineering statement/slogan, answer about the quote in the first sentence and back it up with relevant project examples (CapTeam, JICHINI, etc.).\n`;
  }
  const sourceLabel = source ? `${source} 프로젝트 상세 모달` : "포트폴리오 메인 화면";
  return `\n[사용자가 포트폴리오 화면에서 직접 드래그해 선택한 인용문]\n- 출처 위치: ${sourceLabel}\n- 선택한 문구: "${quote.text}"\n- 답변 지침 (최우선): 질문에서 다른 대상을 따로 묻지 않는 한, 반드시 위 [선택한 문구] 자체에 대해서만 질문에 직접 답하세요. 특정 수상(예: KOAI)·학교·졸업 시점·항목 하나를 인용해 단일 사실을 물었다면 다른 수상이나 프로젝트·활동 TMI를 붙이지 말고 그 사실만 존댓말 1~2문장으로 딱 끊어 답하세요. 단, 개발 철학이나 슬로건 문구의 근거·사례를 물은 경우에만 선택한 문구에 대한 답을 첫 문장으로 말한 뒤 관련 프로젝트 사례(CapTeam, JICHINI 등)를 근거로 연결해 설명하세요.\n`;
}

function classifyQuery(
  question: string,
  history: ChatHistoryItem[],
  quote: ChatQuotePayload | null = null
): {
  intent: IntentType;
  targetProject: TargetProjectType;
  uiTarget: UITargetType;
} {
  const q = question.toLowerCase().trim();

  if (
    /(섹스|야동|느감마|너검마|느금마|니애미|니엄마|좆|씨발|시발|병신|개새끼|새끼|엄마\s*몇\s*명)/.test(
      q
    )
  ) {
    return { intent: "out_of_scope", targetProject: "none", uiTarget: "none" };
  }

  if (quote?.text) {
    const sourceLower = (quote.source || "").toLowerCase();
    if (sourceLower.includes("jichini")) {
      return { intent: "project_deep_dive", targetProject: "project-jichini", uiTarget: "project_detail" };
    }
    if (sourceLower.includes("capteam")) {
      return { intent: "project_deep_dive", targetProject: "project-capteam", uiTarget: "project_detail" };
    }
    if (!sourceLower) {
      const profileQuoteCues = [
        "한 줄로 소개",
        "결과를 검증",
        "어디까지 판단을 맡기고",
        "응답의 정확도·일관성",
        "개발 철학",
        "가치관",
      ];
      if (profileQuoteCues.some((cue) => quote.text.toLowerCase().includes(cue))) {
        return { intent: "career_profile", targetProject: "none", uiTarget: "none" };
      }
    }
  }

  if (
    !quote?.text &&
    (/^(ㅎㅇ|ㅎㅇㅎㅇ|하이|하이요|헬로|헬로우|안녕|안녕하세요|안녕하세여|안뇽|반가워|반가워요|반갑습니다|고마워|고마워요|고맙습니다|감사|감사해요|감사합니다|ㄱㅅ|수고|수고해|수고해요|수고하세요|잘가|ㅂㅇ|ㅂㅂ|바이|바이바이|ㅇㅇ|ㅇㅋ|ㅎㅎ|ㅋㅋ|넵|굿|넌 누구|너 누구|누구야|너 이름|네 이름|넌 이름|이름이 뭐|뭐 할 수 있어)[!?.~, ]*$/.test(
      q
    ) ||
      /^(너|네|넌)\s*이름이?\s*뭐/.test(q) ||
      /^(hi|hello|hey|yo|thanks|thank you|thx|bye|goodbye)[!.,? ]*$/.test(q) ||
      /\b(who are you|what are you|introduce yourself|what can you do)\b/.test(q))
  ) {
    return { intent: "chitchat", targetProject: "none", uiTarget: "none" };
  }

  if (
    !quote?.text &&
    /\b(weather|forecast|temperature|stock|bitcoin|crypto|recipe|translate|news|score)\b/.test(
      q
    ) &&
    !["jichini", "capteam", "project", "portfolio", "seonghyeon", "rag", "langgraph"].some((k) =>
      q.includes(k)
    )
  ) {
    return { intent: "out_of_scope", targetProject: "none", uiTarget: "none" };
  }

  const portfolioNouns = [
    "jichini",
    "지치니",
    "capteam",
    "캡팀",
    "프로젝트",
    "포트폴리오",
    "캡스톤",
    "기술",
    "스택",
    "수상",
    "상장",
    "해커톤",
    "올림피아드",
    "koai",
    "학력",
    "학교",
    "소마고",
    "마이스터고",
    "전공",
    "동아리",
    "이메일",
    "연락처",
    "전화번호",
    "깃허브",
    "github",
    "노션",
    "notion",
    "langgraph",
    "langchain",
    "rag",
    "fastapi",
    "pytorch",
    "pgvector",
    "postgresql",
    "docker",
    "pydantic",
    "jev",
    "koelectra",
    "트러블슈팅",
    "대외활동",
    "국제교류",
    "치바상업",
    "싱가포르",
    "해외 견학",
    "해외 연수",
  ];
  const personalCues = [
    "취미",
    "운동",
    "축구",
    "헬스",
    "벤치프레스",
    "벤치",
    "피파",
    "fifa",
    "pc방",
    "피시방",
    "게임",
    "음악",
    "노래",
    "발라드",
    "나윤권",
    "나였으면",
    "영화",
    "인생영화",
    "건축학개론",
    "mbti",
    "infj",
    "음료",
    "사이다",
    "키가",
    "키 몇",
    "신장",
    "좋아하는 나라",
    "가보고 싶은 나라",
    "아이슬란드",
    "버킷리스트",
    "계절",
    "좋아하는 색",
    "색깔",
    "만화",
    "애니",
    "웹툰",
    "원피스",
    "간식",
    "과자",
    "눈을감자",
    "해외축구",
    "프리미어리그",
    "라리가",
    "이강인",
    "아틀레티코",
    "고향",
    "출신",
    "경산",
    "혈액형",
    "과일",
    "포도",
    "블루베리",
    "형제",
    "가족",
    "삼남매",
    "동물",
    "반려동물",
    "강아지",
    "고양이",
    "쉬는 날",
    "여가",
  ];

  const hasPortfolioNoun = portfolioNouns.some((k) => q.includes(k));
  const hasPersonalCue = personalCues.some((k) => q.includes(k));
  const koOffTopicCues = [
    "날씨",
    "기온",
    "미세먼지",
    "주식",
    "비트코인",
    "코인",
    "로또",
    "번역해",
    "요리",
    "레시피",
    "맛집",
    "배달",
    "똥",
    "오줌",
    "방귀",
    "배고파",
    "졸려",
    "심심해",
    "점심 뭐",
    "저녁 뭐",
    "연예인",
    "아이돌",
  ];
  if (!quote?.text && !hasPortfolioNoun && !hasPersonalCue && koOffTopicCues.some((k) => q.includes(k))) {
    return { intent: "out_of_scope", targetProject: "none", uiTarget: "none" };
  }
  if (hasPersonalCue && !hasPortfolioNoun) {
    return { intent: "personal_tmi", targetProject: "none", uiTarget: "none" };
  }

  let hasJichini = q.includes("jichini") || q.includes("지치니");
  let hasCapteam = q.includes("capteam") || q.includes("캡팀") || q.includes("캡스톤");

  let targetProject: TargetProjectType = "none";
  if (hasJichini && hasCapteam) {
    targetProject = "both";
  } else if (hasJichini) {
    targetProject = "project-jichini";
  } else if (hasCapteam) {
    targetProject = "project-capteam";
  }

  // 프로필 단독 질문 판별
  const asksSkills =
    !hasJichini &&
    !hasCapteam &&
    ["기술 스택", "기술스택", "스택", "주력 기술", "사용하는 기술", "툴", "도구"].some((k) =>
      q.includes(k)
    );
  const asksAwards = ["수상", "상장", "입상", "상 탄", " 몇 위", "등수"].some((k) => q.includes(k));
  const asksActivities = [
    "대외활동",
    "해외 견학",
    "해외 연수",
    "싱가포르",
    "국제교류",
    "치바상업",
    "코드페어",
    "여수",
    "의성군",
    "포스코",
  ].some((k) => q.includes(k));
  const asksEducation = ["학교", "학력", "고등학", "소마고", "마이스터고", "전공", "동아리", "ai고라"].some(
    (k) => q.includes(k)
  );
  const asksContactOrIntro = [
    "이름",
    "연락처",
    "이메일",
    "전화번호",
    "생년월일",
    "생일",
    "나이",
    "깃허브",
    "github",
    "자기소개",
    "어떤 개발자",
    "철학",
  ].some((k) => q.includes(k));

  if (asksSkills) {
    return { intent: "career_profile", targetProject: "none", uiTarget: "skills" };
  }
  if (asksAwards && !hasJichini && !hasCapteam) {
    return { intent: "career_profile", targetProject: "none", uiTarget: "awards" };
  }
  if (asksActivities) {
    return { intent: "career_profile", targetProject: "none", uiTarget: "activities" };
  }
  if (asksEducation) {
    return { intent: "career_profile", targetProject: "none", uiTarget: "education" };
  }
  if (asksContactOrIntro && !hasJichini && !hasCapteam) {
    return { intent: "career_profile", targetProject: "none", uiTarget: "none" };
  }

  const asksSiteFeatures = [
    "포폴 기능",
    "포트폴리오 기능",
    "이 포폴",
    "이 포트폴리오",
    "웹사이트 기능",
    "사이트 기능",
    "다크모드",
    "다크 모드",
    "라이트모드",
    "방문자",
    "visitors",
    "챗봇 기능",
    "테마 전환",
  ].some((k) => q.includes(k));
  if (asksSiteFeatures) {
    return { intent: "career_profile", targetProject: "none", uiTarget: "none" };
  }

  // 프로젝트가 명시되지 않았을 때 직전 대화에서 프로젝트 맥락 추론
  if (targetProject === "none" && history.length > 0) {
    const recentText = history
      .slice(-2)
      .map((h) => h.content.toLowerCase())
      .join(" ");
    const prevJichini = recentText.includes("jichini") || recentText.includes("지치니");
    const prevCapteam = recentText.includes("capteam") || recentText.includes("캡팀");
    if (prevJichini && !prevCapteam) targetProject = "project-jichini";
    else if (prevCapteam && !prevJichini) targetProject = "project-capteam";
  }

  const deepDiveCues = [
    "구현",
    "트러블슈팅",
    "문제",
    "해결",
    "최적화",
    "성능",
    "속도",
    "비용",
    "지연",
    "p95",
    "정확도",
    "메모리",
    "영속",
    "advisory lock",
    "토큰",
    "압축",
    "복귀",
    "hitl",
    "koelectra",
    "비식별",
    "ner",
    "리랭커",
    "cross-encoder",
    "rrf",
    "bm25",
    "헛매칭",
    "루프",
    "랜덤성",
    "과대평가",
    "병렬",
    "worker",
    "batch",
    "워크플로",
    "배운 점",
    "느낀 점",
    "db",
    "데이터베이스",
    "pgvector",
    "백엔드",
    "api",
    "difficult",
    "hard",
    "hardest",
    "challenge",
    "problem",
    "issue",
    "bug",
    "error",
    "troubleshoot",
    "fix",
    "solve",
    "optimize",
    "speed",
    "latency",
    "cost",
    "accuracy",
    "how did",
    "architecture",
    "learned",
    "lesson",
    "memory",
    "parallel",
    "retry",
    "loop",
    "timeout",
    "rate limit",
  ];
  const isDeepDive = deepDiveCues.some((k) => q.includes(k));

  if (targetProject === "project-jichini" || targetProject === "project-capteam") {
    return {
      intent: isDeepDive ? "project_deep_dive" : "project_overview",
      targetProject,
      uiTarget: "project_detail",
    };
  }

  if (targetProject === "both" || q.includes("프로젝트")) {
    return {
      intent: isDeepDive ? "project_deep_dive" : "project_overview",
      targetProject: targetProject === "both" ? "both" : "none",
      uiTarget: "projects_list",
    };
  }

  if (isDeepDive) {
    return { intent: "project_deep_dive", targetProject, uiTarget: "project_detail" };
  }

  return { intent: "career_profile", targetProject: "none", uiTarget: "none" };
}

function cosineSimilarity(a: number[], b: number[]) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function metadataBoost(
  doc: RagDocument,
  intent: IntentType,
  targetProject: TargetProjectType,
  uiTarget: UITargetType,
  question: string
): number {
  let boost = 0;
  const q = question.toLowerCase();

  const asksSiteFeatures = [
    "포폴 기능",
    "포트폴리오 기능",
    "이 포폴",
    "이 포트폴리오",
    "웹사이트 기능",
    "사이트 기능",
    "다크모드",
    "다크 모드",
    "라이트모드",
    "방문자",
    "visitors",
    "챗봇 기능",
    "테마 전환",
  ].some((k) => q.includes(k));
  if (asksSiteFeatures && (doc.topic === "portfolio_features" || doc.documentType === "portfolio_site")) {
    boost += 0.35;
  }

  if (intent !== "personal_tmi") {
    if (uiTarget === "skills" && doc.documentType === "skill") {
      boost += doc.topic === "ai_stack" ? 0.25 : 0.2;
    } else if (
      uiTarget === "awards" &&
      (doc.documentType === "award" || doc.documentType === "award_summary")
    ) {
      boost += doc.documentType === "award_summary" ? 0.25 : 0.18;
    } else if (
      uiTarget === "activities" &&
      (doc.documentType === "activity" || doc.documentType === "activity_summary")
    ) {
      boost += doc.documentType === "activity_summary" ? 0.25 : 0.18;
    } else if (
      uiTarget === "education" &&
      (doc.documentType === "education" || doc.documentType === "profile")
    ) {
      boost += 0.2;
    }
  }

  if (targetProject === "project-jichini" || targetProject === "project-capteam") {
    if (doc.projectId === targetProject) boost += 0.15;
    else if (doc.projectId && doc.projectId !== "all") boost -= 0.15;
  }

  if (intent === "project_overview" && doc.section === "overview") {
    boost += 0.14;
  } else if (
    intent === "project_deep_dive" &&
    ["development", "troubleshooting", "troubleshooting_summary", "lessons"].includes(doc.section)
  ) {
    boost += 0.1;
  }

  // 키워드 직접 매칭 보너스
  const tokens = q
    .split(/[\s,?.!]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  const blob = `${doc.title} ${doc.content}`.toLowerCase();
  for (const tok of tokens) {
    if (blob.includes(tok)) boost += 0.04;
  }

  return boost;
}

function detectResponseLanguage(question: string, uiLang: "ko" | "en" = "ko"): "ko" | "en" {
  const text = (question || "").trim();
  if (/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(text)) {
    return "ko";
  }
  const enWords = text.match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) || [];
  const enGreetings = new Set([
    "hi",
    "hello",
    "hey",
    "thanks",
    "thank",
    "thx",
    "bye",
    "goodbye",
    "yo",
    "sup",
    "help",
  ]);
  if (enWords.length >= 2) {
    return "en";
  }
  if (enWords.length === 1 && enGreetings.has(enWords[0].toLowerCase())) {
    return "en";
  }
  return uiLang === "en" ? "en" : "ko";
}

function isDetailRequested(question: string): boolean {
  const lowered = (question || "").toLowerCase();
  const detailCues = [
    "자세히",
    "구체적으로",
    "상세히",
    "상세하게",
    "깊게",
    "디테일",
    "in detail",
    "detailed",
    "deep dive",
    "thoroughly",
    "more detail",
  ];
  return detailCues.some((cue) => lowered.includes(cue));
}

function resolveEffectiveK(
  intent: IntentType,
  targetProject: TargetProjectType,
  question: string,
  quote: ChatQuotePayload | null = null
): number {
  if (intent === "personal_tmi") {
    return 5;
  }
  if (quote?.text && !quote.source?.trim()) {
    return 8;
  }
  const lowered = (question || "").toLowerCase();
  const compoundCues = [
    "이랑",
    "하고",
    "같이",
    "비교",
    "차이",
    "및",
    "둘 다",
    "모두",
    "compare",
    "comparison",
    "vs",
    "versus",
    "difference",
  ];
  const isCompound =
    targetProject === "both" ||
    compoundCues.some((cue) => lowered.includes(cue)) ||
    /\band\b/.test(lowered);
  return isCompound ? 8 : 6;
}

async function retrieve(
  client: OpenAI,
  question: string,
  intent: IntentType,
  targetProject: TargetProjectType,
  uiTarget: UITargetType,
  quote: ChatQuotePayload | null = null
) {
  const queryText = quote?.text
    ? `${quote.source ? `${quote.source} ` : ""}${quote.text} ${question}`.trim()
    : question;
  const [collections, queryEmbedding] = await Promise.all([
    getEmbeddedCollections(client),
    client.embeddings.create({
      model: EMBEDDING_QUERY_MODEL,
      input: queryText,
      encoding_format: "float",
    }),
  ]);
  const vector = queryEmbedding.data[0].embedding;
  const pool = intent === "personal_tmi" ? collections.personal : collections.portfolio;
  const topK = resolveEffectiveK(intent, targetProject, question, quote);

  return pool
    .map((doc) => ({
      ...doc,
      score:
        cosineSimilarity(doc.embedding, vector) +
        metadataBoost(doc, intent, targetProject, uiTarget, queryText),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

function hasNoNavigationCue(question: string): boolean {
  const qNorm = (question || "").trim().toLowerCase().replace(/\s+/g, "");
  const noNavCues = [
    "화면넘어가지",
    "넘어가지마",
    "넘어가지말",
    "넘기지마",
    "넘기지말",
    "이동하지마",
    "이동하지말",
    "이동금지",
    "스크롤하지마",
    "스크롤하지말",
    "화면열지마",
    "화면열지말",
    "창열지마",
    "창열지말",
    "모달열지마",
    "모달열지말",
    "화면그대로",
  ];
  return noNavCues.some((cue) => qNorm.includes(cue));
}

function quoteMatchScore(quoteText: string, docContent: string): number {
  if (!quoteText || !docContent) return 0;
  const cleaned = quoteText.trim().replace(/^(?:PROBLEM|SOLUTION|RESULT)\s+/i, "");
  const normQuote = cleaned
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.%]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const normDoc = docContent
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.%]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normQuote || !normDoc) return 0;
  if (normQuote.length >= 6 && normDoc.includes(normQuote)) return 8;
  const qWords = normQuote.split(" ").filter((w) => w.length >= 2);
  if (qWords.length === 0) return 0;
  const matched = qWords.filter((w) => normDoc.includes(w)).length;
  const ratio = matched / qWords.length;
  return ratio >= 0.4 ? 5 * ratio : 0;
}

function resolveNavigation(
  intent: IntentType,
  targetProject: TargetProjectType,
  uiTarget: UITargetType,
  docs: RagDocument[],
  question: string,
  quote: ChatQuotePayload | null = null
) {
  if (
    intent === "chitchat" ||
    intent === "out_of_scope" ||
    intent === "personal_tmi" ||
    docs.length === 0 ||
    uiTarget === "none" ||
    hasNoNavigationCue(question)
  ) {
    return null;
  }

  const quoteText = (quote?.text || "").trim();
  const quoteSource = (quote?.source || "").trim();
  const navText = `${quoteText} ${question}`.trim();

  if (
    uiTarget === "projects_list" &&
    quoteText &&
    !quoteSource &&
    docs[0]?.docCategory === "profile"
  ) {
    return null;
  }

  if (uiTarget === "skills") {
    const skillDoc = docs.find((d) => d.documentType === "skill");
    const stackTarget =
      skillDoc?.topic === "language_backend_tools" ? "Also Used" : "Primary Stack";
    return {
      section: "skills",
      projectId: null,
      modalSection: null,
      highlightText: stackTarget,
      label: `기술 스택 · ${stackTarget}`,
    };
  }

  if (uiTarget === "awards") {
    return {
      section: "about",
      projectId: null,
      modalSection: null,
      highlightText: "AWARDS",
      label: "수상 경력",
    };
  }

  if (uiTarget === "activities") {
    return {
      section: "about",
      projectId: null,
      modalSection: null,
      highlightText: "ACTIVITIES",
      label: "대외활동 · 연수",
    };
  }

  if (uiTarget === "education") {
    return {
      section: "about",
      projectId: null,
      modalSection: null,
      highlightText: "EDUCATION",
      label: "학력 및 활동",
    };
  }

  if (uiTarget === "projects_list") {
    return {
      section: "projects",
      projectId: null,
      modalSection: null,
      highlightText: null,
      label: "프로젝트 섹션",
    };
  }

  const pidMap: Record<string, "jichini" | "capteam"> = {
    "project-jichini": "jichini",
    "project-capteam": "capteam",
  };
  const uiProjectId = pidMap[targetProject] || pidMap[docs[0]?.projectId || ""];
  if (!uiProjectId) {
    return {
      section: "projects",
      projectId: null,
      modalSection: null,
      highlightText: null,
      label: "프로젝트 섹션",
    };
  }

  const targetBackendPid = `project-${uiProjectId}`;
  const candidates = docs.filter((d) => d.projectId === targetBackendPid);
  const pool = candidates.length > 0 ? candidates : docs;
  const q = navText.toLowerCase();

  let bestDoc = pool[0];
  let bestScore = -1;
  pool.forEach((doc, idx) => {
    let s = (pool.length - idx) * 0.5;
    if (quoteText) {
      s += quoteMatchScore(quoteText, doc.content);
    }
    if (
      [
        "문제",
        "오류",
        "버그",
        "트러블",
        "루프",
        "해결",
        "최적화",
        "속도",
        "비용",
        "지연",
        "정확도",
        "리랭커",
        "cross-encoder",
        "헛매칭",
        "검색 방식",
        "bm25",
        "rrf",
        "difficult",
        "hard",
        "hardest",
        "challenge",
        "problem",
        "bug",
        "error",
        "fix",
        "solve",
        "troubleshoot",
        "slow",
        "speed",
        "latency",
        "cost",
        "accuracy",
        "retry",
        "loop",
      ].some((k) => q.includes(k))
    ) {
      if (doc.section === "troubleshooting" || doc.section === "troubleshooting_summary") s += 3;
    } else if (["배운", "느낀", "회고", "learned", "lesson"].some((k) => q.includes(k))) {
      if (doc.section === "lessons") s += 3;
    } else if (
      [
        "구현",
        "개발",
        "db",
        "데이터베이스",
        "백엔드",
        "api",
        "워크플로",
        "아키텍처",
        "메모리",
        "영속",
        "저장",
        "기억",
        "락",
        "토큰",
        "요약",
        "압축",
        "복귀",
        "비식별",
        "ner",
        "koelectra",
        "hitl",
        "build",
        "built",
        "architecture",
        "memory",
        "database",
      ].some((k) => q.includes(k))
    ) {
      if (doc.section === "development") s += 2.5;
    }
    if (s > bestScore) {
      bestScore = s;
      bestDoc = doc;
    }
  });

  const [modalSection, modalLabel] = SECTION_TO_MODAL[bestDoc.section] || [
    "modal-overview",
    "개요 & 동기",
  ];

  let highlightText: string | null = null;
  if (
    bestDoc.section === "development" ||
    bestDoc.section === "troubleshooting" ||
    bestDoc.section === "troubleshooting_summary"
  ) {
    let bestCardId: string | null = null;
    let bestHits = 0;
    for (const [cid, cues] of Object.entries(CARD_SPECIFIC_CUES)) {
      if (!cid.startsWith(`${uiProjectId}-`)) continue;
      if (bestDoc.section === "development" && !cid.includes("-development-")) continue;
      if (
        (bestDoc.section === "troubleshooting" ||
          bestDoc.section === "troubleshooting_summary") &&
        !cid.includes("-troubleshooting-")
      ) {
        continue;
      }
      const hits = cues.filter((cue) => q.includes(cue)).length;
      if (hits > bestHits) {
        bestHits = hits;
        bestCardId = cid;
      }
    }
    if (bestCardId && bestHits > 0) {
      highlightText = DOC_ID_TO_CARD_TITLE[bestCardId] || null;
    } else if (quoteText && MD_DOC_ID_TO_CARD_TITLE[bestDoc.id]) {
      highlightText = MD_DOC_ID_TO_CARD_TITLE[bestDoc.id];
    }
  }

  const projectLabel = uiProjectId === "capteam" ? "CapTeam" : "JICHINI";

  return {
    section: "projects",
    projectId: uiProjectId,
    modalSection,
    highlightText,
    label: `${projectLabel} · ${modalLabel}`,
  };
}

function normalizeHistory(value: unknown): ChatHistoryItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is ChatHistoryItem =>
        Boolean(item) &&
        (item.role === "user" || item.role === "assistant") &&
        typeof item.content === "string" &&
        item.content.trim().length > 0
    )
    .slice(-10)
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, 2000),
    }));
}

function formatHistory(history: ChatHistoryItem[]) {
  if (!history.length) return "(이전 대화 없음)";
  return history
    .map((item) => `${item.role === "user" ? "사용자" : "어시스턴트"}: ${item.content}`)
    .join("\n");
}

function writeSseEvent(res: any, payload: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

export default async function handler(req: any, res: any) {
  if (req.method === "GET") {
    const langsmithDiag = {
      enabled: isLangSmithEnabled(),
      project: getLangSmithProject(),
      hasApiKey: Boolean(getLangSmithApiKey()),
      tracingFlag: getLangSmithTracingFlag() || "unset",
      hasRagApiUrl: Boolean(process.env.RAG_API_URL),
    };
    if (process.env.RAG_API_URL) {
      const ragApiUrl = process.env.RAG_API_URL.replace(/\/$/, "");
      try {
        const health = await fetch(`${ragApiUrl}/health`, {
          method: "GET",
          signal: AbortSignal.timeout(4000),
        });
        const data = await health.json().catch(() => null);
        return res.status(200).json({ ok: true, backend: data || { status: health.status }, langsmith: langsmithDiag });
      } catch {
        return res.status(200).json({ ok: true, backend: { status: "waking_up" }, langsmith: langsmithDiag });
      }
    }
    return res.status(200).json({ ok: true, backend: { status: "serverless_only" }, langsmith: langsmithDiag });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message) {
    return res.status(400).json({ error: "Message is required" });
  }

  const wantsStream = req.body?.stream === true;
  const uiLang: "ko" | "en" = req.body?.lang === "en" ? "en" : "ko";
  const quote = normalizeQuote(req.body?.quote);
  const history = normalizeHistory(req.body?.history);

  // 외부 RAG_API_URL이 명시된 경우 해당 서버로 프록시 (슬립/5xx/8초 초과 시 즉시 Vercel 내장 RAG fallback)
  if (process.env.RAG_API_URL) {
    const ragApiUrl = process.env.RAG_API_URL.replace(/\/$/, "");
    const targetEndpoint = wantsStream ? "/chat/stream" : "/chat";
    const runProxy = async (_proxyInput: {
      question: string;
      historyCount: number;
      endpoint: string;
      stream: boolean;
    }) => {
      const controller = new AbortController();
      const connectTimeout = setTimeout(() => controller.abort(), 8000);
      let ragResponse: Response;
      try {
        ragResponse = await fetch(`${ragApiUrl}${targetEndpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: message, history, lang: uiLang, quote }),
          signal: controller.signal,
        });
      } catch (err: any) {
        if (err?.name === "AbortError") {
          console.warn("RAG API 8s timeout; falling back to Vercel serverless RAG.");
          return { handled: false, fallback: true, reason: "timeout_8s" };
        }
        throw err;
      } finally {
        clearTimeout(connectTimeout);
      }

      if (ragResponse.ok) {
        if (wantsStream) {
          const reader = ragResponse.body?.getReader();
          if (!reader) {
            return { handled: false, fallback: true, reason: "render_stream_empty" };
          }

          const decoder = new TextDecoder("utf-8");
          let sseBuffer = "";
          let streamedTokens = "";
          let finalAnswer = "";
          let proxyNavigation: Record<string, unknown> | null = null;
          let headersFlushed = false;
          let streamError: string | null = null;
          const pendingChunks: Buffer[] = [];

          const flushSseHeaders = () => {
            if (headersFlushed) return;
            headersFlushed = true;
            res.status(200);
            res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
            res.setHeader("Cache-Control", "no-cache, no-transform");
            res.setHeader("Connection", "keep-alive");
            res.setHeader("X-Accel-Buffering", "no");
            if (typeof res.flushHeaders === "function") res.flushHeaders();
            for (const pending of pendingChunks) {
              res.write(pending);
            }
            pendingChunks.length = 0;
          };

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const buf = Buffer.from(value);
            if (headersFlushed) {
              res.write(buf);
            } else {
              pendingChunks.push(buf);
            }
            sseBuffer += decoder.decode(value, { stream: true });
            const blocks = sseBuffer.split("\n\n");
            sseBuffer = blocks.pop() || "";
            for (const block of blocks) {
              const dataLine = block
                .split("\n")
                .filter((line) => line.startsWith("data:"))
                .map((line) => line.slice(5).trim())
                .join("\n");
              if (!dataLine) continue;
              try {
                const evt = JSON.parse(dataLine);
                if (evt.type === "navigate" && evt.navigation) {
                  proxyNavigation = evt.navigation;
                  flushSseHeaders();
                } else if (evt.type === "token" && typeof evt.text === "string") {
                  streamedTokens += evt.text;
                  if (evt.text.length > 0) flushSseHeaders();
                } else if (evt.type === "done") {
                  if (evt.navigation) proxyNavigation = evt.navigation;
                  if (typeof evt.answer === "string") finalAnswer = evt.answer;
                  if (finalAnswer.trim().length > 0 || streamedTokens.trim().length > 0) {
                    flushSseHeaders();
                  }
                } else if (evt.type === "error" && !headersFlushed) {
                  streamError = typeof evt.error === "string" ? evt.error : "render_stream_error";
                }
              } catch {
                // ignore partial/non-JSON SSE frames
              }
            }
            if (streamError && !headersFlushed) {
              await reader.cancel().catch(() => undefined);
              return {
                handled: false,
                fallback: true,
                reason: "render_stream_error",
                error: streamError,
              };
            }
          }

          if (!headersFlushed) {
            return {
              handled: false,
              fallback: true,
              reason: streamError ? "render_stream_error" : "render_stream_empty",
              error: streamError || undefined,
            };
          }

          return {
            handled: true,
            mode: "stream",
            answer: finalAnswer || streamedTokens,
            navigation: proxyNavigation,
          };
        }

        const data = await ragResponse.json().catch(() => null);
        return {
          handled: true,
          mode: "json",
          data,
          answer: data?.answer || "",
          navigation: data?.navigation || null,
        };
      }

      if (ragResponse.status < 500) {
        const data = await ragResponse.json().catch(() => null);
        return {
          handled: true,
          mode: "client-error",
          status: ragResponse.status,
          error: data?.detail || data?.error || "RAG API request failed",
        };
      }
      console.warn(`RAG API returned ${ragResponse.status}; falling back to Vercel serverless RAG.`);
      return { handled: false, status: ragResponse.status };
    };

    try {
      const proxyInput = {
        question: message,
        historyCount: history.length,
        endpoint: targetEndpoint,
        stream: wantsStream,
      };
      const proxyResult = isLangSmithEnabled()
        ? await traceable(runProxy, {
            name: "render_rag_proxy",
            run_type: "chain",
            client: getLangSmithClient(),
            project_name: getLangSmithProject(),
            tracingEnabled: true,
            metadata: { endpoint: targetEndpoint, stream: wantsStream, question: message },
          })(proxyInput)
        : await runProxy(proxyInput);

      if (proxyResult.handled) {
        await flushLangSmith();
        if (proxyResult.mode === "stream" || proxyResult.mode === "stream-empty") {
          return res.end();
        }
        if (proxyResult.mode === "json") {
          return res.status(200).json({
            text: proxyResult.data?.answer || "답변을 가져오는 도중 문제가 발생했습니다.",
            sources: proxyResult.data?.sources || [],
          });
        }
        return res.status(proxyResult.status || 400).json({ error: proxyResult.error });
      }
    } catch (error: any) {
      console.warn("Vercel RAG API Proxy fallback triggered:", error?.message || error);
      await flushLangSmith();
    }
  }

  // Vercel Serverless 내장 RAG + 스트리밍 실행
  try {
    const client = getClient();
    const responseLang = detectResponseLanguage(message, uiLang);
    const detailRequested = isDetailRequested(message);
    const { intent, targetProject, uiTarget } = classifyQuery(message, history, quote);

    if (intent === "out_of_scope") {
      const outMsg = responseLang === "en" ? OUT_OF_SCOPE_RESPONSE_EN : OUT_OF_SCOPE_RESPONSE;
      if (wantsStream) {
        res.status(200);
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        if (typeof res.flushHeaders === "function") res.flushHeaders();
        writeSseEvent(res, { type: "token", text: outMsg });
        writeSseEvent(res, {
          type: "done",
          answer: outMsg,
          sources: [],
          intent,
          target_project: targetProject,
          response_lang: responseLang,
          navigation: null,
        });
        return res.end();
      }
      return res.status(200).json({ text: outMsg, sources: [] });
    }

    let messages: Array<{ role: "system" | "user"; content: string }>;
    let sources: Array<{ title: string; content_preview: string; category: string }> = [];
    let navigation: Record<string, unknown> | null = null;
    let temperature = 0.35;
    let maxTokens = detailRequested ? 900 : 500;

    if (intent === "chitchat") {
      temperature = 0.55;
      maxTokens = 300;
      const sysPrompt =
        responseLang === "en"
          ? `${CHITCHAT_SYSTEM_PROMPT}${ENGLISH_CHITCHAT_INSTRUCTION}`
          : CHITCHAT_SYSTEM_PROMPT;
      const usrContent =
        responseLang === "en"
          ? `Previous conversation:\n${formatHistory(history)}\n\nUser message: ${message}\n\nAnswer:`
          : `이전 대화:\n${formatHistory(history)}\n\n사용자 메시지: ${message}\n\n답변:`;
      messages = [
        { role: "system", content: sysPrompt },
        { role: "user", content: usrContent },
      ];
    } else {
      const docs = isLangSmithEnabled()
        ? await traceable(
            async (_query: string) =>
              retrieve(client, message, intent, targetProject, uiTarget, quote),
            {
              name: "vercel_rag_retrieve",
              run_type: "retriever",
              client: getLangSmithClient(),
              project_name: getLangSmithProject(),
              tracingEnabled: true,
              metadata: { intent, targetProject, uiTarget },
            }
          )(message)
        : await retrieve(client, message, intent, targetProject, uiTarget, quote);
      navigation = resolveNavigation(intent, targetProject, uiTarget, docs, message, quote);
      sources = docs.map((d) => ({
        title: d.title,
        content_preview: d.content.slice(0, 100) + (d.content.length > 100 ? "..." : ""),
        category: d.docCategory,
      }));
      const retrievedContext = docs
        .map((d) => `[${d.title}]\n${d.content}`)
        .join("\n\n---\n\n");
      const context =
        intent === "personal_tmi"
          ? retrievedContext
          : retrievedContext
            ? `${PORTFOLIO_BASE_SUMMARY}\n\n${retrievedContext}`
            : PORTFOLIO_BASE_SUMMARY;
      let systemPrompt =
        INTENT_SYSTEM_PROMPTS[intent] || INTENT_SYSTEM_PROMPTS.career_profile;
      if (responseLang === "en") {
        systemPrompt = `${systemPrompt}\n\nIMPORTANT: Respond strictly in natural, conversational English. Do NOT output any Korean characters anywhere (including headings and bullets).`;
      }
      const detailInstruction = detailRequested
        ? DETAIL_MODE_INSTRUCTION
        : CONCISE_MODE_INSTRUCTION;
      const languageInstruction =
        responseLang === "en" ? ENGLISH_QA_INSTRUCTION : KOREAN_QA_INSTRUCTION;
      const answerCue = responseLang === "en" ? "Answer:" : "답변:";
      const quoteSection = formatQuoteSection(quote, responseLang);
      const userPrompt = `아래 [참고 문서]에서 현재 질문에 직접 관련된 핵심만 골라 답변하세요.

[분류된 질문 의도: ${intent} | 대상 프로젝트: ${targetProject}]
${detailInstruction}

이전 대화:
${formatHistory(history)}

참고 문서:
${context}
${quoteSection}
질문: ${formatQuestionWithQuote(message, quote, responseLang)}

${languageInstruction}
마크다운 굵게(**텍스트**)는 절대 사용하지 마세요.
${answerCue}`;
      messages = [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ];
    }

    if (wantsStream) {
      res.status(200);
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      if (typeof res.flushHeaders === "function") res.flushHeaders();

      if (navigation) {
        writeSseEvent(res, { type: "navigate", navigation });
      }

      const stream = await client.chat.completions.create({
        model: CHAT_MODEL,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: true,
      });

      const collected: string[] = [];
      for await (const chunk of stream) {
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) {
          collected.push(delta);
          writeSseEvent(res, { type: "token", text: delta });
        }
      }

      const finalAnswer = collected.join("").trim();
      writeSseEvent(res, {
        type: "done",
        answer: finalAnswer,
        sources,
        intent,
        target_project: targetProject,
        navigation,
      });
      await flushLangSmith();
      return res.end();
    }

    const response = await client.chat.completions.create({
      model: CHAT_MODEL,
      messages,
      temperature,
      max_tokens: maxTokens,
    });
    const answer = response.choices?.[0]?.message?.content?.trim() || "";
    await flushLangSmith();
    return res.status(200).json({
      text: answer || "답변을 가져오는 도중 문제가 발생했습니다.",
      sources,
      navigation,
    });
  } catch (error: any) {
    console.error("Vercel RAG API Error:", error);
    await flushLangSmith();
    return res.status(500).json({
      error: error?.message || "RAG 답변 생성 중 오류가 발생했습니다.",
    });
  }
}
