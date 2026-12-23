import React, { useState, useRef, useEffect } from "react";
import { ChatMessage, ChatQuote, ChatSource, PortfolioNavigation } from "../types";
import { Language, useLanguage } from "../i18n";
import { Send, Bot, User, AlertCircle, RefreshCw, X, MapPin, ChevronRight, FileText, CornerDownRight } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const CHAT_HISTORY_STORAGE_KEY = "portfolio-chat-history";
// 페이지가 열려 있는 동안 채팅창을 닫았다 다시 열 때만 대화를 유지하고, 새로고침/재접속 시에는 초기화합니다.
let inMemoryMessages: ChatMessage[] | null = null;

const WELCOME_TEXT: Record<Language, string> = {
  ko: "안녕하세요! AI Engineer 김성현의 포트폴리오 어시스턴트입니다.\n궁금한 게 있다면 편하게 물어보세요.",
  en: "Hi! I'm Seonghyeon Kim's AI portfolio assistant.\nFeel free to ask me anything about his projects, skills, or experience.",
};

const createWelcomeMessage = (): ChatMessage => ({
  id: "welcome",
  role: "model",
  text: WELCOME_TEXT.ko,
  timestamp: new Date(),
});

type MessageBlock =
  | { type: "text"; body: string }
  | { type: "toggle"; title: string; body: string; isStreaming?: boolean };

function stripBoldMarkers(text: string): string {
  return text.replace(/\*\*([^*]+?)\*\*/g, "$1").replace(/\*\*/g, "");
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const normalized = stripBoldMarkers(text);
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(`[^`]+?`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(normalized.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      const inner = token.slice(1, -1);
      nodes.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-primary-emerald/12 text-primary-emerald text-[0.88em] font-mono break-all"
        >
          {inner}
        </code>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    nodes.push(normalized.slice(lastIndex));
  }
  return nodes;
}

const NAV_LABEL_MAP_EN: Record<string, string> = {
  "기술 스택": "Tech Stack",
  "수상 경력": "Awards",
  "대외활동 · 연수": "Activities",
  "학력 및 활동": "Education",
  "프로젝트 섹션": "Projects",
  "개요 & 동기": "Overview & Why",
  "팀 & 역할": "Team & Role",
  "개발 내용": "What I Built",
  "문제와 해결": "Problems & Fixes",
  "배운 점": "What I Learned",
};

function localizeNavLabel(label: string, isEn: boolean): string {
  if (!isEn) return label;
  let result = label;
  for (const [ko, en] of Object.entries(NAV_LABEL_MAP_EN)) {
    result = result.replaceAll(ko, en);
  }
  return result;
}

function parseMessageBlocks(raw: string, isEn = false): MessageBlock[] {
  // <details><summary>제목</summary>내용</details> 형태도 [토글: 제목]...[/토글]로 정규화합니다.
  const normalized = raw.replace(
    /<details>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi,
    (_m, title, body) => `\n[토글: ${String(title).trim()}]\n${String(body).trim()}\n[/토글]\n`
  );

  const blocks: MessageBlock[] = [];
  const toggleRegex = /\[토글:\s*([^\]]+)\]\s*([\s\S]*?)(?:\[\/토글\]|$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = toggleRegex.exec(normalized)) !== null) {
    const before = normalized.slice(lastIndex, match.index).trim();
    if (before) {
      blocks.push({ type: "text", body: before });
    }
    const isClosed = match[0].includes("[/토글]");
    const title = match[1].trim() || (isEn ? "View details" : "자세히 보기");
    const body = match[2].trim();
    blocks.push({ type: "toggle", title, body, isStreaming: !isClosed });
    lastIndex = toggleRegex.lastIndex;
  }

  const remaining = normalized.slice(lastIndex).trim();
  if (remaining) {
    // 스트리밍 직후 "[토글"이 아직 닫히지 않은 꼬리 문자열은 숨깁니다.
    const cleaned = remaining.replace(/\[토글[^\]]*$/, "").trim();
    if (cleaned) {
      blocks.push({ type: "text", body: cleaned });
    }
  }

  return blocks.length > 0 ? blocks : [{ type: "text", body: raw }];
}

function NumberedToggleCard({
  num,
  title,
  details,
}: {
  num: string;
  title: string;
  details: string[];
}) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div className="rounded-xl border border-on-surface/10 bg-surface-low/55 overflow-hidden transition-colors">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-primary-emerald/8 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span className="w-5 h-5 rounded-md bg-primary-emerald/15 border border-primary-emerald/25 text-primary-emerald text-xs font-medium flex items-center justify-center shrink-0">
            {num}
          </span>
          <span className="text-[14px] sm:text-[14.5px] font-medium text-on-surface leading-snug">
            {renderInlineFormatting(title)}
          </span>
        </span>
        <ChevronRight
          className={`w-4 h-4 text-primary-emerald/80 shrink-0 transition-transform duration-200 ${
            isOpen ? "rotate-90" : ""
          }`}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && details.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="px-3.5 pb-3 pt-1">
              <ul className="border-l-2 border-primary-emerald/25 ml-2.5 pl-3.5 space-y-1.5 text-[13.5px] sm:text-[14px] text-on-surface/85 leading-[1.7]">
                {details.map((detail, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary-emerald/70 shrink-0 mt-[9px]" />
                    <span className="flex-1 min-w-0">{renderInlineFormatting(detail)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function splitLongParagraph(text: string): string[] {
  // 좁은 채팅창에서 3문장 이상 줄글이 벽처럼 붙어 나오지 않도록 안전하게 문단 분리
  if (text.length < 140) return [text];
  const sentences = text
    .split(/(?<=[.!?])\s+(?=[가-힣A-Za-z0-9`"'(\[])/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 2) return [text];

  const paragraphs: string[] = [];
  for (let idx = 0; idx < sentences.length; idx += 2) {
    paragraphs.push(sentences.slice(idx, idx + 2).join(" "));
  }
  return paragraphs;
}

function FormattedTextBlock({ body }: { body: string }) {
  const lines = body
    .split("\n")
    .map((l) => stripBoldMarkers(l).trim())
    .filter((l) => l.length > 0);

  const elements: React.ReactNode[] = [];
  let bulletItems: string[] = [];
  let keyIdx = 0;

  const flushBullets = () => {
    if (bulletItems.length === 0) return;
    elements.push(
      <ul key={`ul-${keyIdx++}`} className="space-y-1.5 pl-0.5">
        {bulletItems.map((item, idx) => (
          <li key={idx} className="flex items-start gap-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-emerald/80 shrink-0 mt-[10px]" />
            <span className="flex-1 min-w-0 break-keep [overflow-wrap:anywhere]">{renderInlineFormatting(item)}</span>
          </li>
        ))}
      </ul>
    );
    bulletItems = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // 1) 섹션 헤더 (예: "💡 주요 기능 및 구현 내용", "🛠️ 문제 해결 및 트러블슈팅", "### 제목")
    const sectionMatch = line.match(/^(?:(💡|🛠️|🛠|📌|🔍|✨|🚀|🎯)\s*(.+)|#{2,4}\s*(.+))$/u);
    if (sectionMatch) {
      flushBullets();
      const emoji = sectionMatch[1] || "💡";
      const headerTitle = (sectionMatch[2] || sectionMatch[3] || "").trim();
      elements.push(
        <div
          key={`sec-${keyIdx++}`}
          className="mt-2.5 mb-1 px-3 py-1.5 rounded-lg bg-primary-emerald/10 border-l-2 border-primary-emerald flex items-center gap-2 text-[13.5px] sm:text-[14px] font-medium text-on-surface"
        >
          <span>{emoji}</span>
          <span>{headerTitle}</span>
        </div>
      );
      i++;
      continue;
    }

    // 2) 번호형 소제목 + 하위 설명 블록 (예: "1. 제목" + 아래 "- 설명" 또는 일반 문장)
    const orderedMatch = line.match(/^(\d+)\.\s+(.+)$/);
    if (orderedMatch) {
      flushBullets();
      const num = orderedMatch[1];
      const title = orderedMatch[2].trim();
      const details: string[] = [];
      i++;

      while (i < lines.length) {
        const nextLine = lines[i];
        if (
          /^\d+\.\s+/.test(nextLine) ||
          /^(?:(?:💡|🛠️|🛠|📌|🔍|✨|🚀|🎯)\s*.+|#{2,4}\s*.+)$/u.test(nextLine)
        ) {
          break;
        }
        const subBullet = nextLine.match(/^[-•*]\s+(.+)$/);
        details.push(subBullet ? subBullet[1].trim() : nextLine);
        i++;
      }

      if (details.length > 0) {
        elements.push(
          <React.Fragment key={`nt-${keyIdx++}`}>
            <NumberedToggleCard num={num} title={title} details={details} />
          </React.Fragment>
        );
      } else {
        elements.push(
          <div
            key={`ni-${keyIdx++}`}
            className="flex items-start gap-2.5 px-3 py-2 rounded-xl border border-on-surface/10 bg-surface-low/45"
          >
            <span className="w-5 h-5 rounded-md bg-primary-emerald/15 text-primary-emerald text-xs font-medium flex items-center justify-center shrink-0 mt-0.5">
              {num}
            </span>
            <span className="flex-1 min-w-0 leading-[1.7] break-keep [overflow-wrap:anywhere]">{renderInlineFormatting(title)}</span>
          </div>
        );
      }
      continue;
    }

    // 3) 일반 불릿 목록
    const bulletMatch = line.match(/^[-•*]\s+(.+)$/);
    if (bulletMatch) {
      bulletItems.push(bulletMatch[1].trim());
      i++;
      continue;
    }

    // 4) 일반 문단 (긴 줄글이 들어오면 2문장 단위로 자동 호흡 분리)
    flushBullets();
    for (const para of splitLongParagraph(line)) {
      elements.push(
        <p key={`p-${keyIdx++}`} className="leading-[1.7] break-keep [overflow-wrap:anywhere]">
          {renderInlineFormatting(para)}
        </p>
      );
    }
    i++;
  }

  flushBullets();
  return <div className="space-y-2.5">{elements}</div>;
}

function CollapsibleBlock({
  title,
  body,
  isStreaming = false,
  isEn = false,
}: {
  title: string;
  body: string;
  isStreaming?: boolean;
  isEn?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mt-2.5 rounded-xl border border-on-surface/12 bg-surface-low/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-[13.5px] font-medium text-on-surface hover:bg-primary-emerald/8 transition-colors cursor-pointer"
        aria-expanded={isOpen}
      >
        <span className="flex items-center gap-2 min-w-0">
          <ChevronRight
            className={`w-4 h-4 text-primary-emerald shrink-0 transition-transform duration-200 ${
              isOpen ? "rotate-90" : ""
            }`}
          />
          <span className="truncate">{stripBoldMarkers(title)}</span>
        </span>
        <span className="text-[11px] font-medium text-on-surface-variant/70 shrink-0">
          {isEn
            ? isStreaming
              ? "Writing..."
              : isOpen
                ? "Hide"
                : "Show"
            : isStreaming
              ? "작성 중..."
              : isOpen
                ? "접기"
                : "펼치기"}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="px-3.5 pb-3 pt-2 border-t border-on-surface/8 text-[13.5px] sm:text-[14px] text-on-surface/90">
              {body ? <FormattedTextBlock body={body} /> : null}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RichMessageContent({ text, isEn = false }: { text: string; isEn?: boolean }) {
  const blocks = parseMessageBlocks(text, isEn);
  return (
    <div className="space-y-2.5">
      {blocks.map((block, idx) => (
        <React.Fragment key={block.type === "toggle" ? `t-${idx}-${block.title}` : `b-${idx}`}>
          {block.type === "toggle" ? (
            <CollapsibleBlock
              title={block.title}
              body={block.body}
              isStreaming={block.isStreaming}
              isEn={isEn}
            />
          ) : (
            <FormattedTextBlock body={block.body} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

function SourcesToggle({ sources, isEn }: { sources: ChatSource[]; isEn: boolean }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-high/70 hover:bg-surface-highest border border-on-surface/10 text-[11.5px] font-medium text-on-surface-variant transition-colors cursor-pointer"
        aria-expanded={isOpen}
      >
        <FileText className="w-3 h-3 text-primary-emerald shrink-0" />
        <span>
          {isEn
            ? `${sources.length} ${sources.length === 1 ? "Source" : "Sources"}`
            : `참고 문서 ${sources.length}건`}
        </span>
        <ChevronRight
          className={`w-3 h-3 transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="mt-2 space-y-1.5 rounded-xl border border-on-surface/10 bg-surface-low/65 p-3">
              {sources.map((src, idx) => (
                <div
                  key={`${src.title}-${idx}`}
                  className="text-xs leading-relaxed pb-1.5 last:pb-0 border-b last:border-b-0 border-on-surface/8"
                >
                  <div className="font-semibold text-on-surface">{src.title}</div>
                  {src.content_preview && (
                    <p className="text-[11.5px] text-on-surface-variant/80 line-clamp-2 mt-0.5">
                      {src.content_preview}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function getInitialMessages(): ChatMessage[] {
  try {
    window.localStorage.removeItem(CHAT_HISTORY_STORAGE_KEY);
  } catch {
    // localStorage 접근 불가 환경은 무시합니다.
  }
  if (!inMemoryMessages || inMemoryMessages.length === 0) {
    inMemoryMessages = [createWelcomeMessage()];
  }
  return inMemoryMessages;
}

export function ChatPanel({
  onClose,
  onNavigate,
  attachedQuote,
  onClearQuote,
}: {
  onClose?: () => void;
  onNavigate?: (nav: PortfolioNavigation) => void;
  attachedQuote?: ChatQuote | null;
  onClearQuote?: () => void;
}) {
  const { lang, isEn } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>(() => getInitialMessages());
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    inMemoryMessages = messages.slice(-40);
  }, [messages]);

  useEffect(() => {
    if (!attachedQuote) return;
    const frameId = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [attachedQuote?.id]);

  const handleSendMessage = async (textToSend: string, quoteToSend?: ChatQuote | null) => {
    const trimmed = textToSend.trim();
    if ((!trimmed && !quoteToSend) || isLoading) return;

    const visibleText = trimmed || (isEn ? "Explain this." : "이 부분에 대해 쉽게 설명해 줘");
    const quotePayload = quoteToSend
      ? {
          text: quoteToSend.text.trim(),
          source: quoteToSend.projectTitle || null,
        }
      : null;

    const suppressAutoNavigate =
      /(넘어가지|이동하지|열지\s*마|화면\s*고정|\b(?:don'?t|do not)\s+(?:navigate|scroll|open|move|jump)\b)/i.test(
        visibleText
      );

    setErrorMessage(null);
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: visibleText,
      timestamp: new Date(),
      ...(quoteToSend
        ? { quote: { text: quoteToSend.text, projectTitle: quoteToSend.projectTitle } }
        : {}),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    if (quoteToSend) {
      onClearQuote?.();
    }
    setIsLoading(true);
    // 사용자가 새 질문을 보낼 때만 1회 스크롤하고, 답변 스트리밍 중에는 스크롤을 강제로 끌어내리지 않습니다.
    window.requestAnimationFrame(() => scrollToBottom());

    try {
      // 최근 대화만 전달해 후속 질문의 대상을 해석하면서 요청 크기를 제한합니다.
      // 일시적인 오류 안내 문구는 멀티턴 문맥 오염 방지를 위해 제외합니다.
      const errorPlaceholders = [
        "답변을 가져오는 도중 문제가 발생했습니다.",
        "Sorry, something went wrong",
        "서버와의 통신에 실패했습니다",
        "Failed to connect to the server",
      ];
      const historyPayload = messages
        .filter((msg) => {
          if (msg.id === "welcome") return false;
          if (
            msg.role === "model" &&
            errorPlaceholders.some((placeholder) => msg.text.includes(placeholder))
          ) {
            return false;
          }
          return true;
        })
        .slice(-10)
        .map((msg) => {
          const priorQuoteTag = msg.quote
            ? msg.quote.projectTitle
              ? `[${msg.quote.projectTitle} · "${msg.quote.text}"]\n`
              : `["${msg.quote.text}"]\n`
            : "";
          return {
            role: msg.role === "model" ? "assistant" : "user",
            content: `${priorQuoteTag}${msg.text}`,
          };
        });

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: visibleText,
          quote: quotePayload,
          history: historyPayload,
          lang,
          stream: true,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(
          errData?.error ||
            (isEn
              ? "Failed to connect to the server. Please try again."
              : "서버와의 통신에 실패했습니다. 다시 시도해 주세요.")
        );
      }

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8");
        const modelMsgId = `model-${Date.now()}`;
        let buffer = "";
        let accumulatedText = "";
        let hasAppendedModelMsg = false;
        let activeNavLabel: string | undefined;
        let activeNavigation: PortfolioNavigation | undefined;
        let activeSources: ChatSource[] | undefined;

        const upsertModelMessage = (nextText: string) => {
          if (!hasAppendedModelMsg) {
            hasAppendedModelMsg = true;
            const initialMsg: ChatMessage = {
              id: modelMsgId,
              role: "model",
              text: nextText,
              timestamp: new Date(),
              navLabel: activeNavLabel,
              navigation: activeNavigation,
              sources: activeSources,
            };
            setMessages((prev) => [...prev, initialMsg]);
          } else {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === modelMsgId
                  ? {
                      ...msg,
                      text: nextText,
                      ...(activeNavLabel ? { navLabel: activeNavLabel } : {}),
                      ...(activeNavigation ? { navigation: activeNavigation } : {}),
                      ...(activeSources ? { sources: activeSources } : {}),
                    }
                  : msg
              )
            );
          }
        };

        const processEventBlock = (block: string) => {
          const dataLines = block
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trim());
          if (dataLines.length === 0) return;

          const payload = JSON.parse(dataLines.join("\n"));
          if (payload.type === "navigate" && payload.navigation) {
            activeNavLabel = payload.navigation.label || undefined;
            activeNavigation = payload.navigation;
            if (!suppressAutoNavigate) {
              onNavigate?.(payload.navigation);
            }
          } else if (payload.type === "token" && typeof payload.text === "string") {
            accumulatedText += payload.text;
            upsertModelMessage(accumulatedText);
          } else if (payload.type === "done") {
            if (Array.isArray(payload.sources) && payload.sources.length > 0) {
              activeSources = payload.sources;
            }
            if (payload.navigation) {
              activeNavigation = payload.navigation;
              activeNavLabel = payload.navigation.label || activeNavLabel;
            }
            const finalText =
              accumulatedText || (typeof payload.answer === "string" ? payload.answer : "");
            if (finalText) {
              upsertModelMessage(finalText);
            }
          } else if (payload.type === "error") {
            throw new Error(
              payload.error ||
                (isEn
                  ? "An error occurred while generating the response."
                  : "답변 생성 중 오류가 발생했습니다.")
            );
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() || "";
          for (const block of blocks) {
            if (block.trim()) processEventBlock(block);
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) {
          processEventBlock(buffer);
        }

        if (!hasAppendedModelMsg) {
          upsertModelMessage(
            isEn
              ? "Something went wrong while fetching the response."
              : "답변을 가져오는 도중 문제가 발생했습니다."
          );
        }
      } else {
        const data = await res.json().catch(() => null);
        if (data?.error) {
          throw new Error(data.error);
        }
        const modelMsg: ChatMessage = {
          id: `model-${Date.now()}`,
          role: "model",
          text:
            data?.text ||
            (isEn
              ? "Something went wrong while fetching the response."
              : "답변을 가져오는 도중 문제가 발생했습니다."),
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, modelMsg]);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(inputValue, attachedQuote);
  };

  return (
    <div className="font-chat glass-card rounded-2xl border border-white/10 [:is(.light)_&]:border-[#E5E7EB] bg-surface-low/50 [:is(.light)_&]:bg-white flex flex-col h-full relative overflow-hidden shadow-2xl [:is(.light)_&]:shadow-[0_20px_50px_-14px_rgba(15,23,42,0.14)]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/5 [:is(.light)_&]:border-[#E5E7EB] bg-surface-dim/80 [:is(.light)_&]:bg-[#F9FAFB] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-lg bg-primary-emerald/15 [:is(.light)_&]:bg-[#111827] border border-primary-emerald/30 [:is(.light)_&]:border-[#111827] flex items-center justify-center text-primary-emerald [:is(.light)_&]:text-white shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <h4 className="font-display text-sm font-bold text-on-surface truncate">
            Portfolio AI Assistant
          </h4>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-surface-high [:is(.light)_&]:bg-white hover:bg-surface-highest [:is(.light)_&]:hover:bg-[#F3F4F6] border border-white/5 [:is(.light)_&]:border-[#E5E7EB] flex items-center justify-center text-on-surface hover:text-primary-emerald [:is(.light)_&]:hover:text-[#0A0A0A] transition-colors cursor-pointer shrink-0"
            title={isEn ? "Close Assistant" : "챗봇 닫기"}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin [:is(.light)_&]:bg-white">
        {messages.map((msg) => {
          const isModel = msg.role === "model";
          const displayText = msg.id === "welcome" ? WELCOME_TEXT[lang] : msg.text;
          return (
            <div
              key={msg.id}
              className={`flex gap-3 max-w-[88%] ${isModel ? "self-start" : "self-end ml-auto flex-row-reverse"}`}
            >
              <div className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${isModel ? "bg-surface-high [:is(.light)_&]:bg-[#F9FAFB] border-white/5 [:is(.light)_&]:border-[#E5E7EB] text-primary-emerald [:is(.light)_&]:text-[#111827]" : "bg-primary-emerald [:is(.light)_&]:bg-[#111827] border-primary-emerald/20 [:is(.light)_&]:border-[#111827] text-void [:is(.light)_&]:text-white"}`}>
                {isModel ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
              </div>

              <div className={isModel ? "min-w-0 flex-1" : "min-w-0 flex flex-col items-end"}>
                <div className={`rounded-2xl ${isModel ? "px-4 py-3.5 text-[14.5px] sm:text-[15px] leading-[1.75] tracking-[0.005em] bg-surface-base [:is(.light)_&]:bg-[#F9FAFB] border border-white/5 [:is(.light)_&]:border-[#E5E7EB] text-on-surface/90 [:is(.light)_&]:text-[#374151] font-normal overflow-hidden break-words [overflow-wrap:anywhere]" : "w-fit max-w-full rounded-tr-sm px-3.5 py-2.5 text-[14px] leading-[1.6] bg-[#111827] text-white font-sans font-normal whitespace-pre-wrap break-words shadow-xs"}`}>
                  {isModel ? (
                    <RichMessageContent text={displayText} isEn={isEn} />
                  ) : (
                    <>
                      {msg.quote && (
                        <div className="border-l-2 border-white/35 pl-2.5 mb-1.5 text-[12px] leading-snug text-white/75 flex items-start gap-1.5">
                          <CornerDownRight className="w-3 h-3 shrink-0 mt-0.5 text-white/60" />
                          <span className="line-clamp-2 min-w-0">
                            {msg.quote.projectTitle ? (
                              <span className="font-mono text-[11px] text-white/85 mr-1">
                                {msg.quote.projectTitle} ·
                              </span>
                            ) : null}
                            &ldquo;{msg.quote.text}&rdquo;
                          </span>
                        </div>
                      )}
                      <div>{displayText}</div>
                    </>
                  )}
                </div>
                {isModel && (msg.navLabel || (msg.sources && msg.sources.length > 0)) && (
                  <div className="flex flex-col items-start">
                    {msg.navLabel && (
                      <button
                        type="button"
                        onClick={() => msg.navigation && onNavigate?.(msg.navigation)}
                        className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full bg-primary-emerald/10 [:is(.light)_&]:bg-indigo-50 hover:bg-primary-emerald/18 [:is(.light)_&]:hover:bg-indigo-100 border border-primary-emerald/25 [:is(.light)_&]:border-indigo-200 text-xs font-medium text-primary-emerald [:is(.light)_&]:text-indigo-700 transition-colors cursor-pointer"
                      >
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>
                          {isEn
                            ? `Go to ${localizeNavLabel(msg.navLabel, true)}`
                            : `${msg.navLabel} 화면으로 이동`}
                        </span>
                      </button>
                    )}
                    {msg.sources && msg.sources.length > 0 && (
                      <SourcesToggle sources={msg.sources} isEn={isEn} />
                    )}
                  </div>
                )}
                <div className={`text-[11px] text-on-surface-variant/55 [:is(.light)_&]:text-[#71717A] mt-1.5 ${isModel ? "" : "text-right"}`}>
                  {msg.timestamp.toLocaleTimeString(isEn ? "en-US" : "ko-KR", { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          );
        })}

        {/* Loading Indicator (첫 토큰 수신 전까지 표시) */}
        {isLoading && messages[messages.length - 1]?.role !== "model" && (
          <div className="flex gap-3 max-w-[80%] self-start">
            <div className="w-8 h-8 rounded-full bg-surface-high [:is(.light)_&]:bg-[#F9FAFB] border border-white/5 [:is(.light)_&]:border-[#E5E7EB] flex items-center justify-center text-primary-emerald [:is(.light)_&]:text-[#111827] shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-surface-base [:is(.light)_&]:bg-[#F9FAFB] border border-white/5 [:is(.light)_&]:border-[#E5E7EB] rounded-2xl px-4 py-3 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-primary-emerald [:is(.light)_&]:bg-[#111827] rounded-full animate-bounce [animation-delay:-0.3s]" />
              <span className="w-1.5 h-1.5 bg-primary-emerald [:is(.light)_&]:bg-[#111827] rounded-full animate-bounce [animation-delay:-0.15s]" />
              <span className="w-1.5 h-1.5 bg-primary-emerald [:is(.light)_&]:bg-[#111827] rounded-full animate-bounce" />
            </div>
          </div>
        )}

        {/* Error message */}
        {errorMessage && (
          <div className="bg-red-500/10 [:is(.light)_&]:bg-rose-50 border border-red-500/20 [:is(.light)_&]:border-rose-200 text-red-400 [:is(.light)_&]:text-rose-700 p-4 rounded-xl flex gap-3 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <div className="flex-1">
              <p className="font-semibold mb-1">
                {isEn ? "Connection error" : "통신 오류가 발생했습니다."}
              </p>
              <p className="text-red-400/80 [:is(.light)_&]:text-rose-600">{errorMessage}</p>
              <button
                onClick={() => setErrorMessage(null)}
                className="mt-2 text-primary-emerald [:is(.light)_&]:text-[#111827] hover:underline font-mono text-[10px] flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                {isEn ? "Close and try again" : "창 닫기 및 재시도"}
              </button>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Message Input Box */}
      <div className="p-4 bg-surface-dim [:is(.light)_&]:bg-[#F9FAFB] border-t border-white/5 [:is(.light)_&]:border-[#E5E7EB] space-y-2.5">
        <AnimatePresence initial={false}>
          {attachedQuote && (
            <motion.div
              data-attached-quote="true"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.14 }}
              className="flex items-start gap-2 rounded-xl bg-surface-low [:is(.light)_&]:bg-white border border-white/10 [:is(.light)_&]:border-[#E5E7EB] px-3 py-2 text-xs"
            >
              <CornerDownRight className="w-3.5 h-3.5 text-on-surface-variant [:is(.light)_&]:text-[#6B7280] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                {attachedQuote.projectTitle && (
                  <span className="font-mono text-[10.5px] font-medium px-1.5 py-0.5 rounded bg-surface-high [:is(.light)_&]:bg-[#F3F4F6] text-on-surface [:is(.light)_&]:text-[#111827] shrink-0">
                    {attachedQuote.projectTitle}
                  </span>
                )}
                <span className="text-on-surface/85 [:is(.light)_&]:text-[#374151] line-clamp-2 break-words">
                  &ldquo;{attachedQuote.text}&rdquo;
                </span>
              </div>
              <button
                type="button"
                onClick={() => onClearQuote?.()}
                className="text-on-surface-variant/60 [:is(.light)_&]:text-[#71717A] hover:text-on-surface [:is(.light)_&]:hover:text-[#111827] shrink-0 p-0.5 cursor-pointer"
                title={isEn ? "Remove quote" : "인용 제거"}
                aria-label={isEn ? "Remove quote" : "인용 제거"}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <form onSubmit={handleFormSubmit} className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={
              isLoading
                ? isEn
                  ? "Waiting for response..."
                  : "답변 대기 중..."
                : attachedQuote
                  ? isEn
                    ? "Ask about the selected text..."
                    : "선택한 내용에 대해 질문을 입력하세요..."
                  : isEn
                    ? "Ask me anything..."
                    : "궁금한 것을 물어보세요..."
            }
            disabled={isLoading}
            className="flex-1 bg-surface-low [:is(.light)_&]:bg-white border border-white/5 [:is(.light)_&]:border-[#E5E7EB] rounded-xl px-4 py-3 text-[14.5px] sm:text-[15px] text-on-surface placeholder:text-on-surface-variant/40 [:is(.light)_&]:placeholder:text-[#71717A] focus:outline-none focus:border-primary-emerald/40 [:is(.light)_&]:focus:border-[#111827] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={(!inputValue.trim() && !attachedQuote) || isLoading}
            className="bg-primary-emerald [:is(.light)_&]:bg-[#111827] hover:bg-primary-glow [:is(.light)_&]:hover:bg-[#1F2937] text-void [:is(.light)_&]:text-white font-bold p-3 rounded-xl disabled:opacity-50 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
