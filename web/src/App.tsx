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

const FAB_SIZE = 56;
const FAB_MARGIN = 16;
const DRAG_THRESHOLD = 6;

function clampFabPosition(x: number, y: number) {
  const maxX = Math.max(FAB_MARGIN, window.innerWidth - FAB_SIZE - FAB_MARGIN);
  const maxY = Math.max(FAB_MARGIN, window.innerHeight - FAB_SIZE - FAB_MARGIN);
  return {
    x: Math.min(Math.max(FAB_MARGIN, x), maxX),
    y: Math.min(Math.max(FAB_MARGIN, y), maxY),
  };
}

export default function App() {
  const { isEn } = useLanguage();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [hasOpenedChat, setHasOpenedChat] = useState(false);
  const [showTooltip, setShowTooltip] = useState(true);
  const [fabPos, setFabPos] = useState<{ x: number; y: number } | null>(null);
  const [isDraggingFab, setIsDraggingFab] = useState(false);
  const [activeNav, setActiveNav] = useState<{ nav: PortfolioNavigation; nonce: number } | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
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
    const handleResize = () => {
      setFabPos((prev) => (prev ? clampFabPosition(prev.x, prev.y) : prev));
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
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
    setFabPos(clampFabPosition(drag.originX + dx, drag.originY + dy));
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
    const nextOpen = !isChatOpen;
    setIsChatOpen(nextOpen);
    if (nextOpen) setHasOpenedChat(true);
    setShowTooltip(false);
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
            <Projects navigation={activeNav} isChatOpen={isChatOpen} />
            <Experience navigation={activeNav} />
          </div>
        </main>

        {/* Footer */}
        <footer id="contact" className="border-t border-white/5 [:is(.light)_&]:border-[#E5E7EB] mt-24 pt-16 pb-12 bg-void/50 [:is(.light)_&]:bg-[#FFFFFF] backdrop-blur scroll-mt-24">
          <div className="max-w-5xl mx-auto px-6 sm:px-10">
            <div className="glass-card rounded-3xl p-8 md:p-12 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-8">
              <div>
                <div className="font-mono text-xs text-primary-emerald [:is(.light)_&]:text-indigo-600 tracking-widest mb-4">LET'S CONNECT</div>
                <h2 className="font-display text-3xl md:text-5xl font-bold mb-4 text-on-surface">
                  {isEn ? "Have a problem worth solving together?" : "함께 해결할 문제가 있나요?"}
                </h2>
                <p className="text-on-surface-variant [:is(.light)_&]:text-[#374151] max-w-xl">
                  {isEn
                    ? "Feel free to reach out anytime—even just for a quick chat."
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
        className={`fixed z-[130] w-14 h-14 pointer-events-none ${fabPos ? "" : "bottom-6 right-6"}`}
        style={fabPos ? { left: fabPos.x, top: fabPos.y } : undefined}
      >
        {/* Tooltip */}
        <AnimatePresence>
          {showTooltip && !isChatOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute bottom-[calc(100%+12px)] right-0 w-max max-w-[min(20rem,calc(100vw-3rem))] pointer-events-auto bg-surface-low [:is(.light)_&]:bg-white border border-primary-emerald/30 [:is(.light)_&]:border-[#E5E7EB] text-on-surface px-4 py-3 rounded-xl shadow-2xl [:is(.light)_&]:shadow-[0_12px_32px_-8px_rgba(15,23,42,0.12)] flex items-center gap-3 text-xs font-mono"
            >
              <Bot className="w-4 h-4 text-primary-emerald [:is(.light)_&]:text-indigo-600 animate-pulse shrink-0" />
              <div className="flex-1 [:is(.light)_&]:text-[#374151]">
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
              <button
                type="button"
                onClick={() => setShowTooltip(false)}
                className="text-on-surface-variant/50 [:is(.light)_&]:text-[#71717A] hover:text-on-surface shrink-0 p-0.5 cursor-pointer"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Action Button */}
        <motion.button
          type="button"
          whileHover={isDraggingFab ? undefined : { scale: 1.05 }}
          whileTap={isDraggingFab ? undefined : { scale: 0.95 }}
          onPointerDown={handleFabPointerDown}
          onPointerMove={handleFabPointerMove}
          onPointerUp={handleFabPointerEnd}
          onPointerCancel={handleFabPointerEnd}
          onClick={handleFabClick}
          className={`pointer-events-auto w-14 h-14 rounded-full bg-primary-emerald [:is(.light)_&]:bg-[#111827] hover:bg-primary-glow [:is(.light)_&]:hover:bg-[#1F2937] text-void [:is(.light)_&]:text-white flex items-center justify-center shadow-[0_0_30px_rgba(16,185,129,0.4)] [:is(.light)_&]:shadow-[0_12px_28px_-6px_rgba(15,23,42,0.28)] hover:shadow-[0_0_40px_rgba(16,185,129,0.6)] [:is(.light)_&]:hover:shadow-[0_16px_34px_-6px_rgba(15,23,42,0.36)] border border-primary-glow/30 [:is(.light)_&]:border-[#1F2937] transition-all duration-300 relative group touch-none select-none ${isDraggingFab ? "cursor-grabbing" : "cursor-grab"}`}
          title={fabLabel}
          aria-label={fabLabel}
        >
          <div className="absolute inset-0 rounded-full bg-primary-emerald/20 [:is(.light)_&]:hidden animate-ping opacity-75 pointer-events-none" />
          <Bot className="w-6 h-6 relative z-10 transition-transform duration-500 group-hover:rotate-12" />
          {!hasOpenedChat && (
            <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 bg-red-500 border-2 border-void [:is(.light)_&]:border-white rounded-full animate-pulse" />
          )}
        </motion.button>
      </div>

      {/* Floating ChatPanel Drawer Overlay */}
      <AnimatePresence>
        {isChatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="fixed bottom-24 right-4 sm:right-6 w-[calc(100vw-32px)] sm:w-[440px] h-[600px] max-h-[75vh] sm:max-h-[80vh] z-[120] flex flex-col shadow-2xl"
          >
            <ChatPanel onClose={() => setIsChatOpen(false)} onNavigate={handleChatNavigate} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
