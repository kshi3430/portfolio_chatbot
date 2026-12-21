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

export default function App() {
  const { isEn } = useLanguage();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [hasOpenedChat, setHasOpenedChat] = useState(false);
  const [showTooltip, setShowTooltip] = useState(true);
  const [activeNav, setActiveNav] = useState<{ nav: PortfolioNavigation; nonce: number } | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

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
      <div className="fixed bottom-6 right-6 z-[120] flex flex-col items-end gap-3 pointer-events-none">
        {/* Tooltip */}
        <AnimatePresence>
          {showTooltip && !isChatOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="pointer-events-auto bg-surface-low [:is(.light)_&]:bg-white border border-primary-emerald/30 [:is(.light)_&]:border-[#E5E7EB] text-on-surface px-4 py-3 rounded-xl shadow-2xl [:is(.light)_&]:shadow-[0_12px_32px_-8px_rgba(15,23,42,0.12)] flex items-center gap-3 max-w-xs text-xs font-mono relative"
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
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            const nextOpen = !isChatOpen;
            setIsChatOpen(nextOpen);
            if (nextOpen) setHasOpenedChat(true);
            setShowTooltip(false);
          }}
          className="pointer-events-auto w-14 h-14 rounded-full bg-primary-emerald [:is(.light)_&]:bg-[#111827] hover:bg-primary-glow [:is(.light)_&]:hover:bg-[#1F2937] text-void [:is(.light)_&]:text-white flex items-center justify-center shadow-[0_0_30px_rgba(16,185,129,0.4)] [:is(.light)_&]:shadow-[0_12px_28px_-6px_rgba(15,23,42,0.28)] hover:shadow-[0_0_40px_rgba(16,185,129,0.6)] [:is(.light)_&]:hover:shadow-[0_16px_34px_-6px_rgba(15,23,42,0.36)] border border-primary-glow/30 [:is(.light)_&]:border-[#1F2937] transition-all duration-300 relative group cursor-pointer"
          title={isEn ? "Toggle Portfolio AI Assistant" : "Portfolio AI 어시스턴트 열기"}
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
