import React, { useState, useEffect, useRef } from "react";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Projects } from "./components/Projects";
import { Experience } from "./components/Experience";
import { Skills } from "./components/Skills";
import { ChatPanel } from "./components/ChatPanel";
import { PortfolioNavigation } from "./types";
import { useLanguage } from "./i18n";
import { Bot, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const DEFAULT_FAB_WIDTH = 112;
const DEFAULT_FAB_HEIGHT = 48;
const FAB_MARGIN = 16;
const DRAG_THRESHOLD = 6;
const POPUP_WIDTH = 96;
const POPUP_HEIGHT = 36;
const POPUP_GAP = 10;
const POPUP_EDGE_PAD = 12;

function clampFabPosition(
  x: number,
  y: number,
  width = DEFAULT_FAB_WIDTH,
  height = DEFAULT_FAB_HEIGHT
) {
  const maxX = Math.max(FAB_MARGIN, window.innerWidth - width - FAB_MARGIN);
  const maxY = Math.max(FAB_MARGIN, window.innerHeight - height - FAB_MARGIN);
  return {
    x: Math.min(Math.max(FAB_MARGIN, x), maxX),
    y: Math.min(Math.max(FAB_MARGIN, y), maxY),
  };
}

function isIgnoredSelectionNode(node: Node | null): boolean {
  const el = node instanceof Element ? node : node?.parentElement ?? null;
  if (!el) return true;
  return Boolean(
    el.closest(
      "[data-chat-panel], [data-selection-ask-popup], [data-chat-fab], input, textarea, button, select, [contenteditable='true']"
    )
  );
}

function getSelectionProjectTitle(node: Node | null): string | null {
  const el = node instanceof Element ? node : node?.parentElement ?? null;
  return el?.closest<HTMLElement>("[data-project-modal]")?.getAttribute("data-project-modal") || null;
}

export default function App() {
  const { isEn } = useLanguage();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(true);
  const [fabPos, setFabPos] = useState<{ x: number; y: number } | null>(null);
  const [isDraggingFab, setIsDraggingFab] = useState(false);
  const [activeNav, setActiveNav] = useState<{ nav: PortfolioNavigation; nonce: number } | null>(null);
  const [activeProjectTitle, setActiveProjectTitle] = useState<string | null>(null);
  const [selectionPopup, setSelectionPopup] = useState<{
    text: string;
    left: number;
    top: number;
    projectTitle: string | null;
  } | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<{ id: number; text: string } | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const fabButtonRef = useRef<HTMLButtonElement | null>(null);
  const activeProjectTitleRef = useRef<string | null>(null);
  activeProjectTitleRef.current = activeProjectTitle;
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    // 페이지 진입 시 Render 백엔드를 백그라운드에서 미리 깨워 챗봇 첫 응답 지연을 줄입니다.
    fetch("/api/chat?warmup=1").catch(() => {});

    // Automatically fade out the tooltip after 8 seconds if not interacted with
    const timer = setTimeout(() => {
      setShowTooltip(false);
    }, 8000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const clampCurrentFab = () => {
      const rect = fabButtonRef.current?.getBoundingClientRect();
      const width = rect?.width || DEFAULT_FAB_WIDTH;
      const height = rect?.height || DEFAULT_FAB_HEIGHT;
      setFabPos((prev) => (prev ? clampFabPosition(prev.x, prev.y, width, height) : prev));
    };
    window.addEventListener("resize", clampCurrentFab);
    return () => window.removeEventListener("resize", clampCurrentFab);
  }, []);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      const rect = fabButtonRef.current?.getBoundingClientRect();
      if (!rect) return;
      setFabPos((prev) => (prev ? clampFabPosition(prev.x, prev.y, rect.width, rect.height) : prev));
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isChatOpen]);

  useEffect(() => {
    let mouseUpTimer: number | null = null;

    const updateSelectionPopup = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        setSelectionPopup(null);
        return;
      }

      const range = selection.getRangeAt(0);
      if (
        isIgnoredSelectionNode(selection.anchorNode) ||
        isIgnoredSelectionNode(selection.focusNode) ||
        isIgnoredSelectionNode(range.commonAncestorContainer)
      ) {
        setSelectionPopup(null);
        return;
      }

      const text = selection.toString().replace(/\s+/g, " ").trim();
      if (text.length < 2 || text.length > 180) {
        setSelectionPopup(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSelectionPopup(null);
        return;
      }

      const modalTitleFromDom =
        getSelectionProjectTitle(selection.anchorNode) ||
        getSelectionProjectTitle(range.commonAncestorContainer);
      const projectTitle =
        modalTitleFromDom ??
        (document.querySelector("[data-project-modal]") &&
        range.commonAncestorContainer instanceof Node &&
        document.querySelector("[data-project-modal]")?.contains(range.commonAncestorContainer)
          ? activeProjectTitleRef.current
          : null);

      const left = Math.min(
        Math.max(POPUP_EDGE_PAD, rect.left + rect.width / 2 - POPUP_WIDTH / 2),
        Math.max(POPUP_EDGE_PAD, window.innerWidth - POPUP_WIDTH - POPUP_EDGE_PAD)
      );
      let top = rect.top - POPUP_HEIGHT - POPUP_GAP;
      if (top < POPUP_EDGE_PAD) {
        top = Math.min(
          rect.bottom + POPUP_GAP,
          Math.max(POPUP_EDGE_PAD, window.innerHeight - POPUP_HEIGHT - POPUP_EDGE_PAD)
        );
      }

      setSelectionPopup({ text, left, top, projectTitle });
    };

    const handleMouseUp = () => {
      if (mouseUpTimer !== null) {
        window.clearTimeout(mouseUpTimer);
      }
      mouseUpTimer = window.setTimeout(updateSelectionPopup, 10);
    };

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest("[data-selection-ask-popup]")) {
        setSelectionPopup(null);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.querySelector("[data-selection-ask-popup]")) {
          window.getSelection()?.removeAllRanges();
        }
        setSelectionPopup(null);
        return;
      }
      if (e.key === "Shift" || e.key.startsWith("Arrow")) {
        updateSelectionPopup();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.querySelector("[data-selection-ask-popup]")) {
          window.getSelection()?.removeAllRanges();
        }
        setSelectionPopup(null);
      }
    };

    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        setSelectionPopup(null);
      }
    };

    const handleDismiss = () => {
      setSelectionPopup(null);
    };

    document.addEventListener("mouseup", handleMouseUp);
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keyup", handleKeyUp);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("selectionchange", handleSelectionChange);
    window.addEventListener("scroll", handleDismiss, true);
    window.addEventListener("resize", handleDismiss);

    return () => {
      if (mouseUpTimer !== null) {
        window.clearTimeout(mouseUpTimer);
      }
      document.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keyup", handleKeyUp);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("selectionchange", handleSelectionChange);
      window.removeEventListener("scroll", handleDismiss, true);
      window.removeEventListener("resize", handleDismiss);
    };
  }, []);

  const handleFabPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const originX = fabPos ? fabPos.x : rect.left;
    const originY = fabPos ? fabPos.y : rect.top;
    suppressClickRef.current = false;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX,
      originY,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleFabPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      drag.moved = true;
      setIsDraggingFab(true);
      setShowTooltip(false);
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setFabPos(clampFabPosition(drag.originX + dx, drag.originY + dy, rect.width, rect.height));
  };

  const handleFabPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (drag.moved) {
      suppressClickRef.current = true;
    }
    dragStateRef.current = null;
    setIsDraggingFab(false);
  };

  const handleFabClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    setIsChatOpen((prev) => !prev);
    setShowTooltip(false);
  };

  const handleAskSelection = () => {
    if (!selectionPopup) return;
    const prompt = isEn
      ? selectionPopup.projectTitle
        ? `Explain '${selectionPopup.text}' in ${selectionPopup.projectTitle}.`
        : `Explain '${selectionPopup.text}' from the portfolio.`
      : selectionPopup.projectTitle
        ? `${selectionPopup.projectTitle}에서 '${selectionPopup.text}'에 대해 쉽게 설명해 줘`
        : `포트폴리오의 '${selectionPopup.text}'에 대해 쉽게 설명해 줘`;

    window.getSelection()?.removeAllRanges();
    setSelectionPopup(null);
    setShowTooltip(false);
    setIsChatOpen(true);
    setPendingPrompt({ id: Date.now(), text: prompt });
  };

  const fabLabel = isChatOpen
    ? isEn
      ? "Click to close · Drag to move"
      : "클릭하여 닫기 · 드래그하여 이동"
    : isEn
      ? "Click to open · Drag to move"
      : "클릭하여 열기 · 드래그하여 이동";

  const handleChatNavigate = (nav: PortfolioNavigation) => {
    const nonce = Date.now();
    setActiveNav({ nav, nonce });

    let targetEl: HTMLElement | null = null;
    if (nav.highlightText && nav.section !== "projects") {
      targetEl = document.querySelector<HTMLElement>(
        `[data-nav-section="${CSS.escape(nav.section)}"][data-nav-target="${CSS.escape(nav.highlightText)}"]`
      );
    }
    if (!targetEl) {
      targetEl = document.getElementById(nav.section);
    }

    targetEl?.scrollIntoView({ behavior: "smooth", block: "start" });

    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setActiveNav((current) => (current?.nonce === nonce ? null : current));
    }, 4500);
  };

  return (
    <div className="min-h-screen bg-void text-on-surface relative pb-32 selection:bg-indigo-100 selection:text-[#0A0A0A]">
      {/* Navigation Header */}
      <Header />

      <div className={`transition-[padding] duration-300 ease-out ${isChatOpen ? "lg:pr-[472px]" : ""}`}>
        <main className="@container max-w-5xl mx-auto px-6 sm:px-10 mt-12 md:mt-16 relative z-10">
          {/* Full-width clean single stack layout for the portfolio sections */}
          <div>
            <Hero />
            <Skills navigation={activeNav} />
            <Projects
              navigation={activeNav}
              isChatOpen={isChatOpen}
              onActiveProjectChange={setActiveProjectTitle}
            />
            <Experience navigation={activeNav} />
          </div>
        </main>

        {/* Footer */}
        <footer id="contact" className="border-t border-white/5 [:is(.light)_&]:border-[#E5E7EB] mt-24 pt-16 pb-12 bg-void/50 [:is(.light)_&]:bg-[#FFFFFF] backdrop-blur scroll-mt-24">
          <div className="max-w-5xl mx-auto px-6 sm:px-10">
            <div className="glass-card rounded-3xl p-8 md:p-12 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-8">
              <div>
                <div className="font-mono text-xs text-primary-emerald [:is(.light)_&]:text-[#52525B] tracking-widest mb-4">LET'S CONNECT</div>
                <h2 className="font-display text-3xl md:text-5xl font-bold mb-4 text-on-surface">
                  {isEn ? "Want to solve a problem together?" : "함께 해결할 문제가 있나요?"}
                </h2>
                <p className="text-on-surface-variant [:is(.light)_&]:text-[#374151] max-w-xl">
                  {isEn
                    ? "Feel free to message me anytime, even for a quick chat."
                    : "작은 이야기라도 언제든 편하게 연락해 주세요."}
                </p>
              </div>
              <a href="mailto:kshi3430@gmail.com" className="shrink-0 bg-primary-emerald [:is(.light)_&]:bg-[#111827] text-void [:is(.light)_&]:text-white font-semibold px-6 py-3 rounded-xl hover:bg-primary-glow [:is(.light)_&]:hover:bg-[#1F2937] transition-colors shadow-sm">
                {isEn ? "Send Email" : "이메일 보내기"}
              </a>
            </div>
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 font-mono text-xs text-on-surface-variant/50 [:is(.light)_&]:text-[#71717A]">
            <div>
              {isEn ? "© 2026 Seonghyeon Kim. All rights reserved." : "© 2026 Kim Seonghyeon. All rights reserved."}
            </div>
            <div className="flex items-center gap-1">
              <span>AI_ENGINEER_PORTFOLIO</span>
            </div>
            </div>
          </div>
        </footer>
      </div>

      {/* Floating Chat Trigger & Panel */}
      <div
        data-chat-fab="true"
        className={`fixed z-[140] pointer-events-none ${fabPos ? "" : "bottom-6 right-6"}`}
        style={fabPos ? { left: fabPos.x, top: fabPos.y } : undefined}
      >
        {/* Tooltip */}
        <AnimatePresence>
          {showTooltip && !isChatOpen && (
            <motion.div
              role="button"
              tabIndex={0}
              onClick={() => {
                setIsChatOpen(true);
                setShowTooltip(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setIsChatOpen(true);
                  setShowTooltip(false);
                }
              }}
              initial={{ opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="absolute bottom-[calc(100%+12px)] right-0 w-max max-w-[min(20rem,calc(100vw-3rem))] pointer-events-auto cursor-pointer bg-surface-low [:is(.light)_&]:bg-white hover:border-primary-emerald/50 [:is(.light)_&]:hover:border-[#D1D5DB] border border-primary-emerald/30 [:is(.light)_&]:border-[#E5E7EB] text-on-surface px-4 py-3 rounded-xl shadow-2xl [:is(.light)_&]:shadow-[0_12px_32px_-8px_rgba(15,23,42,0.12)] flex items-start gap-3 text-xs font-mono transition-colors"
            >
              <Bot className="w-4 h-4 text-primary-emerald [:is(.light)_&]:text-[#111827] shrink-0 mt-0.5" />
              <div className="flex-1 [:is(.light)_&]:text-[#374151] space-y-1">
                <div>
                  {isEn ? (
                    <>
                      Ask Seonghyeon&apos;s <b className="text-primary-emerald [:is(.light)_&]:text-[#0A0A0A]">Portfolio AI</b> about his projects.
                    </>
                  ) : (
                    <>
                      김성현의 <b className="text-primary-emerald [:is(.light)_&]:text-[#0A0A0A]">Portfolio AI</b>에게 프로젝트를 물어보세요.
                    </>
                  )}
                </div>
                <div className="text-[11px] text-on-surface-variant/75 [:is(.light)_&]:text-[#6B7280]">
                  {isEn ? "Highlight any text to Ask AI" : "텍스트를 드래그해 Ask AI로 바로 물어보세요"}
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowTooltip(false);
                }}
                className="text-on-surface-variant/50 [:is(.light)_&]:text-[#71717A] hover:text-on-surface shrink-0 p-0.5 cursor-pointer"
                title={isEn ? "Dismiss" : "닫기"}
                aria-label={isEn ? "Dismiss tooltip" : "안내 닫기"}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Action Button */}
        <motion.button
          ref={fabButtonRef}
          type="button"
          whileHover={isDraggingFab ? undefined : { scale: 1.04 }}
          whileTap={isDraggingFab ? undefined : { scale: 0.96 }}
          onPointerDown={handleFabPointerDown}
          onPointerMove={handleFabPointerMove}
          onPointerUp={handleFabPointerEnd}
          onPointerCancel={handleFabPointerEnd}
          onClick={handleFabClick}
          className={`pointer-events-auto rounded-full bg-primary-emerald [:is(.light)_&]:bg-[#111827] hover:bg-primary-glow [:is(.light)_&]:hover:bg-[#1F2937] text-void [:is(.light)_&]:text-white inline-flex items-center justify-center shadow-[0_0_24px_rgba(16,185,129,0.35)] [:is(.light)_&]:shadow-[0_10px_28px_-6px_rgba(15,23,42,0.32)] border border-primary-glow/30 [:is(.light)_&]:border-[#1F2937] transition-all duration-200 relative touch-none select-none ${
            isChatOpen ? "w-12 h-12" : "h-12 px-5 gap-2"
          } ${isDraggingFab ? "cursor-grabbing" : "cursor-grab"}`}
          title={fabLabel}
          aria-label={fabLabel}
        >
          {isChatOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <>
              <Bot className="w-4 h-4 shrink-0" />
              <span className="text-sm font-semibold tracking-tight whitespace-nowrap">Ask AI</span>
            </>
          )}
        </motion.button>
      </div>

      {/* Text Selection Ask AI Popup */}
      <AnimatePresence>
        {selectionPopup && (
          <motion.button
            type="button"
            data-selection-ask-popup="true"
            initial={{ opacity: 0, y: 6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleAskSelection}
            style={{ left: selectionPopup.left, top: selectionPopup.top }}
            className="fixed z-[160] h-9 px-3.5 rounded-full inline-flex items-center gap-1.5 bg-primary-emerald [:is(.light)_&]:bg-[#111827] hover:bg-primary-glow [:is(.light)_&]:hover:bg-[#1F2937] text-void [:is(.light)_&]:text-white border border-primary-glow/30 [:is(.light)_&]:border-[#1F2937] text-xs font-semibold shadow-lg cursor-pointer select-none whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5 shrink-0" />
            <span>Ask AI</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Floating ChatPanel Drawer Overlay */}
      <AnimatePresence>
        {isChatOpen && (
          <motion.div
            data-chat-panel="true"
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="fixed bottom-24 right-4 sm:right-6 w-[calc(100vw-32px)] sm:w-[440px] h-[600px] max-h-[75vh] sm:max-h-[80vh] z-[120] flex flex-col shadow-2xl"
          >
            <ChatPanel
              onClose={() => setIsChatOpen(false)}
              onNavigate={handleChatNavigate}
              pendingPrompt={pendingPrompt}
              onPendingPromptConsumed={() => setPendingPrompt(null)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
