# 김성현 (AI Engineer) 프로필 및 이력

## [Profile / 소개] 김성현 AI Engineer 소개

한 줄로 소개할 수 있는 기능에도, 한 줄로 끝나지 않는 결정이 있습니다. 김성현은 AI 기능을 만들 때 모델에 어디까지 판단을 맡기고, 어느 지점에서 코드로 결과를 검증할지부터 고민합니다. 모델에 주는 정보와 검증 방식에 따라 응답의 정확도·일관성, 속도와 호출 비용이 어떻게 달라지는지 직접 확인하며 프로젝트에 맞는 구조를 찾아가는 AI Engineer입니다.

## [Profile / 학력] 경북소프트웨어마이스터고등학교 인공지능과

- **학교 및 전공**: 경북소프트웨어마이스터고등학교 인공지능과
- **재학 상태**: 2025년 3월 입학, 현재 재학 중 (2028년 3월 졸업 예정)
- **교내 활동**: 인공지능 동아리 `AI고라`(`YOLOv8n` 커스텀 객체 탐지 학습 진행, `PyTorch` 기반 CNN·VGGNet·Faster R-CNN 구조 실습), 교내 환경 학생부 활동

## [Profile / 연락처] 이메일, GitHub 및 기본 정보

- **이름**: 김성현 (AI Engineer)
- **생년월일**: 2009년 4월 15일
- **이메일**: kshi3430@gmail.com
- **전화번호**: 010-4190-3430
- **GitHub**: https://github.com/kshi3430

## [Profile / 기술 스택] Primary Stack (AI · RAG · LangGraph)

김성현의 주요 기술 스택(Primary Stack)은 **Python, LangChain, LangGraph, LangSmith**입니다.
프로젝트에서는 **TypeSafe Jev, Prompt Engineering, Vector DB, pgvector, Pydantic structured output**도 함께 활용했습니다.

## [Profile / 기술 스택] Also Stack (백엔드 · 인프라 · 협업 도구)

김성현의 서브 기술 스택(Also Stack)은 **PyTorch, FastAPI, Docker, PostgreSQL**입니다.
Python과 FastAPI를 기반으로 AI 백엔드를 구축하고 Spring Boot와 연동한 경험이 있으며, Docker는 EC2 등 서버 배포용 `Dockerfile`·`docker-compose` 작성과 간단한 개발 환경 세팅 수준으로 활용합니다. PyTorch는 이미지 분류·객체 탐지 모델 학습 및 로컬 AI 모델 추론에 활용했으며, Git과 Notion으로 코드 및 프로젝트 기록을 관리합니다.

## [Profile / 기술 스택] PyTorch 및 비전·로컬 AI 모델 활용 경험

김성현은 LLM·RAG 프로젝트 외에도 `PyTorch`와 컴퓨터 비전 모델을 활용해 하이퍼파라미터·증강 튜닝으로 탐지 성능을 개선하고 로컬 AI 모델을 추론·검증한 경험이 있습니다.
- **2025 DCC (Data Create Camp) 장려상 — 지하시설물 5종 객체 탐지 (`YOLO11m`, PyTorch 기반)**:
  - 데이터: GPR(지표투과레이더) XY·XZ·YZ 3개 단면 각 85,466장, 5개 클래스(`box`, `cavity`, `manhole`, `patch`, `pipe`), 8:1:1 분할(train 68,372 / valid 8,547 / test 8,547).
  - 예선(YZ 단면): 가시성과 해상도 균일성 기준으로 YZ를 선택했습니다. 하이퍼파라미터 미조정 10에폭(`mAP50 0.87 / mAP50-95 0.51`)에서 증강·하이퍼파라미터 조정(`imgsz=320`, `batch=48`, `lr0=0.01`, `lrf=0.01`, `mosaic=0.7`, `mixup=0.05`, `copy_paste=0.1`, `fliplr=0.5`, `scale=0.5`)을 적용하고 95에폭으로 학습해 `mAP50 0.97025 / mAP50-95 0.63839`로 최적화했습니다.
  - 본선(XZ 단면): 다수 클래스 단독 샘플 50% 다운샘플링으로 불균형을 보정하고 노이즈가 심한 XY 단면을 제외했습니다. 하이퍼파라미터 미조정 20에폭(`mAP50 0.73764 / mAP50-95 0.42201`)에서 파라미터·증강 조정(`epochs=50`, `imgsz=320`, `batch=16`, `lr0=0.01`, `lrf=0.01`, `mosaic=0.6`, `mixup=0.05`, `scale=0.5`, `fliplr=0.2`, `copy_paste=0.1`, `perspective=0.0005`, `degrees=5`, `translate=0`)으로 `mAP50 0.91853 / mAP50-95 0.55125` 개선 및 background 오탐 비율 `40% → 30%` 감소를 달성했습니다.
- **이안류 탐지 `위험해(海)` (`YOLO11n`, 제8회 SW·AI교육 창의융합 해커톤 고등부 1위)**:
  - 해운대 4개 CCTV 영상에서 이안류(`rip_current`) 탐지 모델을 학습하고 `baseline256`·`diverse256`·`diverse512` 조건 및 에폭별 체크포인트 IoU·AP를 비교 실험했습니다.
  - 24장 과적합 진단(100% 적중)으로 코드·라벨 정상 여부를 검증한 뒤 256장 50에폭 실험으로 확장해 5에폭 최적점(정답 29/89, 오탐 0/64, `mAP50 0.300`, `mAP50-95 0.116`, 이후 과적합 확인)을 도출했고, 라이브러리 기본 증강(흐림·흑백)이 몰래 적용되는 문제를 로그로 찾아 크기 조절·형식 변환만 남기도록 학습 설정을 최적화했습니다.
- **`JICHINI` 로컬 모델 추론 및 검색 최적화 (`PyTorch`·`Transformers`)**:
  - `torch.inference_mode()`로 로컬 한국어 NER(`KoELECTRA`) 개인정보 비식별 모델과 검색 재정렬 실험용 BGE Cross-Encoder를 구동했습니다.
  - 평가 결과 로컬 Cross-Encoder(100개 쿼리 39/57, CPU 추론 지연 p50 950ms)가 벡터 단독(47/57)보다 낮아 기본 검색에서 제거하고, 벡터 단독 검색 + TypeSafe Jev 판단 결합으로 검색 Top-1 정확도 `84.6% → 96.2%`(+11.6%p)를 달성했습니다.
- **손톱 질환 6종 이미지 분류 (`PyTorch`·`torchvision`)**:
  - EfficientNet-B0 전이학습으로 6개 손톱 상태 분류 모델을 직접 학습·평가하고, 검증 최고 가중치(`best.pt`)를 Streamlit 사진 업로드·카메라 예측 앱에 연결했습니다.
- **교내 AI 동아리 `AI고라`·실습**:
  - `YOLOv8n` 커스텀 객체 탐지 학습을 진행하고, `PyTorch` 기반 CNN·VGGNet·Faster R-CNN 구조를 실습했습니다.

## [Profile / 대회 학습] 2026 한국인공지능올림피아드 (KOAI) 특별상 및 AI 이론 학습

2026 한국인공지능올림피아드(KOAI)에서 **특별상**을 수상했으며, 대회를 준비하며 Notion에 50여 개 문항의 오답을 정리하며 아래 AI 핵심 이론과 실습 주제를 학습했습니다.
- **PyTorch 및 학습 기초**: 텐서 연산(`torch.mm`, `view`, `reshape`, `transpose`, `squeeze`), `autograd`(`zero_grad`/`backward`/`step`/`no_grad`/`detach`), `CUDA OOM`·device 오류 대응, 분산 학습 개념
- **머신러닝 기초**: 정규방정식, 로지스틱 회귀/BCE, L1/L2 정규화, KNN, 의사결정트리, 앙상블(Bagging/Boosting/Random Forest/Gradient Boosting), SVM/RBF 커널, K-Means/DBSCAN, PCA/t-SNE/UMAP, 교차검증, ROC-AUC, 피처 엔지니어링
- **딥러닝·트랜스포머·비전·오디오**: 활성화/손실함수, Padding/Masking, Scaled Dot-Product Attention/Multi-Head Self-Attention/LayerNorm/Residual Connection, Autoencoder, 옵티마이저(SGD/MBGD/Adam/AdamW), 스케줄러(Warmup/Cosine/Step Decay), Dropout, Xavier/He 초기화, LoRA, SSD/YOLO/DETR, U-Net, ResNet, CLIP, HuBERT

## [Profile / 학습 기록] Notion 학습 아카이브

김성현은 지금까지 공부하며 정리한 내용을 Notion 학습 기록에 모아두고 있으며 앞으로도 꾸준히 배우고 기록할 계획입니다.
- 학습 기록 주소: https://east-flyingfish-9ab.notion.site/study-2df6299fe9ba803f8491d44348fa7a10?pvs=25

## [Profile / 포트폴리오 기능] 포트폴리오 웹사이트 주요 기능

이 포트폴리오 웹사이트에 구현된 주요 기능은 다음과 같습니다.
1. **AI 포트폴리오 챗봇 (`Ask AI`)**: TypeSafe Jev 의도 분류와 LangGraph, ChromaDB·Kiwi BM25 하이브리드 검색을 결합해 프로젝트·기술 스택·수상·개인 소개를 구분해 답변합니다. 실시간 SSE 스트리밍, 섹션 헤더(💡)와 클릭 가능한 번호형 토글 카드, 참고 문서 출처 토글을 제공하며, 우측 하단에는 드래그로 위치를 이동할 수 있는 모노크롬 `Ask AI` Pill 버튼이 있습니다.
2. **텍스트 드래그 인용 주석 (Quote Chip)**: 포트폴리오 본문이나 프로젝트 상세 모달의 텍스트를 드래그해 `Ask AI`를 누르면, 선택한 문구가 챗봇 입력창 위 인용 주석으로 첨부되어 해당 문맥을 기준으로 바로 질문할 수 있습니다.
3. **한·영 언어 전환 (`Korean | English`)**: 우측 상단 토글로 웹사이트 전체 UI 텍스트와 챗봇 답변 언어를 한국어·영어 간 즉시 전환할 수 있습니다.
4. **질문 연동 화면 자동 이동 및 하이라이트**: 챗봇에 기술 스택, 수상 경력, 대외활동, 학력이나 특정 프로젝트 구현·트러블슈팅을 물으면 해당 섹션으로 자동 스크롤하거나 프로젝트 상세 모달을 열고 강조 표시를 띄웁니다.
5. **기술 스택 공식 로고 · 순위별 수상 배지 · 방문자 수 집계**: 주/서브 기술 스택에 공식 SVG 로고와 통일된 모노크롬 칩을 적용했고, 수상 내역은 순위·유형별 배지(1위 금색, 은상 은색, 3위 동색, 특별상 무지개 등)로 구분합니다. 상단 헤더에 누적 방문자 수(localStorage 방문자 ID 및 서버 IP 해시 중복 방지로 1인 1회 카운트)를 제공합니다.
6. **인터랙티브 프로젝트 상세 모달 (Project Deep Dive)**: CapTeam, JICHINI 프로젝트 카드를 클릭하면 01 개요 & 동기, 02 개발 내용, 03 문제와 해결(`PROBLEM`/`SOLUTION`/`RESULT`), 04 배운 점 탭으로 구성된 상세 모달을 볼 수 있습니다.

## [Profile / 수상] 수상 경력 전체 요약

교내외 프로젝트 및 대회 수상 내역은 다음과 같습니다.
- **2025 경북소마고 교내 프로젝트 실직자 4위**: 2025 경북소프트웨어마이스터고 교내 프로젝트에서 실직자 프로젝트로 4위 수상
- **2025 동계 겨울방학 프로젝트 JICHINI 3위**: AI 기반 사회초년생 고민 연결 서비스 JICHINI를 개발해 3위 수상 (담당: AI, AI Backend)
- **2026 1학기 캡스톤 프로젝트 CapTeam 1위**: AI 기반 팀 자동 생성 및 캡스톤 관리 서비스 CapTeam으로 1위 수상
- **제8회 SW·AI교육 창의융합 해커톤 고등부 1위 (위험해(海) / 파도눈 · 창의융합상·경상북도교육감상)**: 해수욕장 CCTV 기반 이안류 탐지 AI 프로젝트 위험해(海)로 고등부 1위(창의융합상·경상북도교육감상) 수상
- **2026 경북 SWgo 해커톤 UI/UX상 (ToneMate · UX 맛집상)**: AI 생산성 메신저 ToneMate 프로젝트로 2026 경북 SWgo 해커톤 UI/UX상(UX 맛집상) 수상
- **2025 DCC (Data Create Camp) 장려상 (시설물 5종 객체 탐지)**: YOLO11m 기반 지하시설물 5종 객체 탐지 모델 개발 및 하이퍼파라미터·증강 튜닝으로 장려상 수상
- **2026 한국인공지능올림피아드(KOAI) 특별상**: 2026 KOAI에서 특별상 수상
- **2026 국제교류 포트폴리오 대회 은상**: 2026 국제교류 포트폴리오 대회에서 은상 수상
- **인공지능 1학년 교과우수상**: 인공지능 1학년 교과우수상 수상
- **2026 직업계고 K-TECH 아이디어 챌린지 입선**: 2026 직업계고 K-TECH 아이디어 챌린지 대회 입선

## [Profile / 대외활동] 대외활동, 해커톤 및 해외 연수 전체 요약

김성현이 참여한 대외활동, 해커톤·공모전, 국제교류 및 해외 견학 내역은 다음과 같습니다.
- **[경진대회] 포스코DX 2026 AI Youth Challenge**: 참가
- **[해커톤] 2026 한국코드페어 해커톤**: 참가
- **[해커톤] 여수 SW연합 해커톤**: 참가
- **[공모전] 의성군 서비스 개선 공모제안 경진대회**: 참가
- **[국제교류] 일본 치바상업고등학교 국제교류**: 현지 회사 탐방과 일본의 IT 현황·정보·문화를 배운 국제교류 활동
- **[해외 견학] 싱가포르 연수**: 해외 견학 프로그램 참여

## [Project / 전체 요약] 대표 프로젝트 포트폴리오 요약

김성현의 대표 프로젝트들을 한눈에 볼 수 있는 요약입니다.
- **JICHINI**: AI 기반 사회초년생 고민 유사도 기반 연결 서비스 (2025, 완료 | 기술: Python, LangChain, LangGraph, TypeSafe Jev, PostgreSQL, pgvector, FastAPI, RAG, Vector DB, KoELECTRA)
- **CapTeam**: AI 기반 팀 자동 생성 및 캡스톤 전체 관리 서비스 (2026-03-15 ~ 진행 중 | 기술: Python, LangChain, LangGraph, FastAPI, Pydantic)
- **Portfolio AI Chatbot**: 현재 포트폴리오 웹사이트에 탑재된 Dual-Path(Vercel + Render) RAG 챗봇 (TypeSafe Jev, Hybrid Search, LangGraph, Upstage Solar Pro 4, LangSmith)
