import React from "react";
import { motion } from "motion/react";
import { PortfolioNavigation } from "../types";
import { Language, useLanguage } from "../i18n";

type BadgeTone =
  | "gold"
  | "silver"
  | "bronze"
  | "fourth"
  | "special"
  | "category"
  | "merit"
  | "academic"
  | "selected"
  | "hackathon"
  | "contest"
  | "global";

type AchievementItem = {
  name: string;
  badge: string;
  tone: BadgeTone;
};

const BADGE_TONE_CLASSES: Record<BadgeTone, string> = {
  gold: "font-semibold border [:is(.light)_&]:bg-gradient-to-r [:is(.light)_&]:from-[#FEF9C3] [:is(.light)_&]:via-[#FEF3C7] [:is(.light)_&]:to-[#FDE68A]/80 [:is(.light)_&]:text-[#92400E] [:is(.light)_&]:border-[#F59E0B]/60 bg-amber-500/15 text-amber-300 border-amber-400/40",
  silver: "font-semibold border [:is(.light)_&]:bg-gradient-to-r [:is(.light)_&]:from-[#F8FAFC] [:is(.light)_&]:via-[#F1F5F9] [:is(.light)_&]:to-[#E2E8F0] [:is(.light)_&]:text-[#334155] [:is(.light)_&]:border-[#94A3B8]/70 bg-slate-400/15 text-slate-200 border-slate-300/40",
  bronze: "font-semibold border [:is(.light)_&]:bg-gradient-to-r [:is(.light)_&]:from-[#FFEDD5] [:is(.light)_&]:via-[#FED7AA]/75 [:is(.light)_&]:to-[#FDBA74]/55 [:is(.light)_&]:text-[#9A3412] [:is(.light)_&]:border-[#EA580C]/45 bg-orange-500/15 text-orange-300 border-orange-400/40",
  fourth: "font-medium border [:is(.light)_&]:bg-[#F0F9FF] [:is(.light)_&]:text-[#0369A1] [:is(.light)_&]:border-[#7DD3FC]/75 bg-sky-500/15 text-sky-300 border-sky-400/35",
  special: "font-medium border [:is(.light)_&]:bg-[#FFF1F2] [:is(.light)_&]:text-[#BE123C] [:is(.light)_&]:border-[#FDA4AF]/75 bg-rose-500/15 text-rose-300 border-rose-400/35",
  category: "font-medium border [:is(.light)_&]:bg-[#F5F3FF] [:is(.light)_&]:text-[#6D28D9] [:is(.light)_&]:border-[#C4B5FD]/80 bg-violet-500/15 text-violet-300 border-violet-400/35",
  merit: "font-medium border [:is(.light)_&]:bg-[#EEF2FF] [:is(.light)_&]:text-[#4338CA] [:is(.light)_&]:border-[#A5B4FC]/80 bg-indigo-500/15 text-indigo-300 border-indigo-400/35",
  academic: "font-medium border [:is(.light)_&]:bg-[#ECFDF5] [:is(.light)_&]:text-[#047857] [:is(.light)_&]:border-[#6EE7B7]/80 bg-emerald-500/15 text-emerald-300 border-emerald-400/35",
  selected: "font-medium border [:is(.light)_&]:bg-[#F4F4F5] [:is(.light)_&]:text-[#52525B] [:is(.light)_&]:border-[#D4D4D8] bg-zinc-500/15 text-zinc-300 border-zinc-400/35",
  hackathon: "font-medium border [:is(.light)_&]:bg-[#EEF2FF] [:is(.light)_&]:text-[#4338CA] [:is(.light)_&]:border-[#C7D2FE] bg-indigo-500/15 text-indigo-300 border-indigo-400/35",
  contest: "font-medium border [:is(.light)_&]:bg-[#F1F5F9] [:is(.light)_&]:text-[#334155] [:is(.light)_&]:border-[#CBD5E1] bg-slate-500/15 text-slate-300 border-slate-400/35",
  global: "font-medium border [:is(.light)_&]:bg-[#ECFDF5] [:is(.light)_&]:text-[#047857] [:is(.light)_&]:border-[#A7F3D0] bg-emerald-500/15 text-emerald-300 border-emerald-400/35",
};

// 1위 → 은상(2위급) → 3위 → 4위 → 특별상·부문상·장려상·교과우수상·입선 순으로 정렬
const AWARDS_BY_LANG: Record<Language, AchievementItem[]> = {
  ko: [
    { name: "2026 1학기 캡스톤 프로젝트 (CapTeam)", badge: "1위", tone: "gold" },
    { name: "제8회 SW·AI교육 창의융합 해커톤 고등부 (위험해(海) · 창의융합상·경상북도교육감상)", badge: "1위", tone: "gold" },
    { name: "2026 국제교류 포트폴리오 대회", badge: "은상", tone: "silver" },
    { name: "2025 동계 겨울방학 프로젝트 (JICHINI)", badge: "3위", tone: "bronze" },
    { name: "2025 경북소마고 교내 프로젝트 (실직자)", badge: "4위", tone: "fourth" },
    { name: "2026 한국인공지능올림피아드 (KOAI)", badge: "특별상", tone: "special" },
    { name: "2026 경북 SWgo 해커톤 프로그램 (ToneMate)", badge: "UI/UX상", tone: "category" },
    { name: "2025 DCC (Data Create Camp)", badge: "장려상", tone: "merit" },
    { name: "인공지능 1학년 교과우수상", badge: "교과우수상", tone: "academic" },
    { name: "2026 직업계고 K-TECH 아이디어 챌린지", badge: "입선", tone: "selected" },
  ],
  en: [
    { name: "2026 Spring Capstone Project (CapTeam)", badge: "1st Place", tone: "gold" },
    { name: "8th SW & AI Hackathon — High School (Wiheomhae · Education Office Award)", badge: "1st Place", tone: "gold" },
    { name: "2026 International Exchange Portfolio Contest", badge: "Silver Award", tone: "silver" },
    { name: "2025 Winter Break Project (JICHINI)", badge: "3rd Place", tone: "bronze" },
    { name: "2025 High School Project Competition (Siljikja)", badge: "4th Place", tone: "fourth" },
    { name: "2026 Korea AI Olympiad (KOAI)", badge: "Special Award", tone: "special" },
    { name: "2026 Gyeongbuk SWgo Hackathon (ToneMate)", badge: "UI/UX Award", tone: "category" },
    { name: "2025 DCC (Data Create Camp)", badge: "Honorable Mention", tone: "merit" },
    { name: "1st-Year Top Student Award in AI", badge: "Honor Award", tone: "academic" },
    { name: "2026 High School K-TECH Idea Challenge", badge: "Selected", tone: "selected" },
  ],
};

const ACTIVITIES_BY_LANG: Record<Language, AchievementItem[]> = {
  ko: [
    { name: "포스코DX 2026 AI Youth Challenge", badge: "경진대회", tone: "contest" },
    { name: "2026 한국코드페어 해커톤", badge: "해커톤", tone: "hackathon" },
    { name: "여수 SW연합 해커톤", badge: "해커톤", tone: "hackathon" },
    { name: "의성군 서비스 개선 공모제안 경진대회", badge: "공모전", tone: "contest" },
    { name: "일본 치바상업고등학교 국제교류", badge: "국제교류", tone: "global" },
    { name: "싱가포르 연수", badge: "해외 견학", tone: "global" },
  ],
  en: [
    { name: "POSCO DX 2026 AI Youth Challenge", badge: "Competition", tone: "contest" },
    { name: "2026 Korea Code Fair Hackathon", badge: "Hackathon", tone: "hackathon" },
    { name: "Yeosu Joint SW Hackathon", badge: "Hackathon", tone: "hackathon" },
    { name: "Uiseong County Service Idea Contest", badge: "Contest", tone: "contest" },
    { name: "Chiba Commercial High School Exchange Program (Japan)", badge: "Exchange", tone: "global" },
    { name: "Singapore Study Trip", badge: "Study Trip", tone: "global" },
  ],
};

function AchievementGrid({
  eyebrow,
  heading,
  targetKey,
  items,
  highlighted = false,
}: {
  eyebrow: string;
  heading: string;
  targetKey: string;
  items: AchievementItem[];
  highlighted?: boolean;
}) {
  return (
    <div
      data-nav-section="about"
      data-nav-target={targetKey}
      className={`scroll-mt-28 grid grid-cols-1 @3xl:grid-cols-12 gap-6 @3xl:gap-14 items-start rounded-3xl transition-all duration-300 ${
        highlighted ? "p-4 -m-4 nav-highlight-glow border" : ""
      }`}
    >
      <div className="@3xl:col-span-4 @3xl:sticky @3xl:top-28">
        <div className="font-mono text-xs text-primary-emerald [:is(.light)_&]:text-[#52525B] tracking-widest uppercase mb-2">
          {eyebrow}
        </div>
        <h3 className="font-display text-3xl font-bold tracking-tight text-on-surface">
          {heading}
        </h3>
      </div>
      <div className="@3xl:col-span-8 grid grid-cols-1 gap-4">
        {items.map((item, i) => (
          <motion.div
            key={item.name}
            initial={{ opacity: 0, y: 12 }}
            animate={highlighted ? { opacity: 1, y: 0 } : undefined}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ delay: i * 0.03 }}
            className="glass-card rounded-2xl px-6 py-5 flex items-center justify-between gap-4"
          >
            <span className="text-sm leading-relaxed text-on-surface/90 [:is(.light)_&]:text-[#0A0A0A] font-medium">{item.name}</span>
            <span className={`shrink-0 text-xs font-mono rounded-full px-3 py-1 ${BADGE_TONE_CLASSES[item.tone]}`}>
              {item.badge}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export function Experience({
  navigation,
}: {
  navigation?: { nav: PortfolioNavigation; nonce: number } | null;
}) {
  const { lang, isEn } = useLanguage();
  const highlightedGroup =
    navigation?.nav.section === "about" ? navigation.nav.highlightText || null : null;

  return (
    <section id="about" className="py-24 md:py-36 border-t border-white/5 [:is(.light)_&]:border-[#E5E7EB] scroll-mt-24">
      <div className="space-y-24 md:space-y-32">
        {/* Education & Activity */}
        <div
          data-nav-section="about"
          data-nav-target="EDUCATION"
          className="scroll-mt-28 grid grid-cols-1 @3xl:grid-cols-12 gap-6 @3xl:gap-14 items-start"
        >
          <div className="@3xl:col-span-4 @3xl:sticky @3xl:top-28">
            <div className="font-mono text-xs text-primary-emerald [:is(.light)_&]:text-[#52525B] tracking-widest uppercase mb-2">
              EDUCATION & ACTIVITY
            </div>
            <h3 className="font-display text-3xl font-bold tracking-tight text-on-surface">
              {isEn ? "Education" : "학력 및 활동"}
            </h3>
          </div>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={highlightedGroup === "EDUCATION" ? { opacity: 1, y: 0 } : undefined}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            className={`@3xl:col-span-8 glass-card rounded-2xl p-8 md:p-10 flex flex-col gap-8 ${
              highlightedGroup === "EDUCATION" ? "nav-highlight-glow" : ""
            }`}
          >
            <div>
              <div className="text-xs font-mono text-primary-emerald [:is(.light)_&]:text-[#71717A] mb-2.5">
                {isEn
                  ? "Mar 2025 — Present (Graduating Mar 2028)"
                  : "2025.03 — 현재 (2028.03 졸업 예정)"}
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold mb-1.5 text-on-surface">
                {isEn ? "Gyeongbuk Software Meister High School" : "경북소프트웨어마이스터고등학교"}
              </h3>
              <p className="text-primary-glow [:is(.light)_&]:text-indigo-600 text-sm font-medium">
                {isEn ? "Artificial Intelligence Major" : "인공지능과"}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 text-sm text-on-surface-variant [:is(.light)_&]:text-[#374151]">
              <div className="bg-surface-dim/60 [:is(.light)_&]:bg-[#F9FAFB] border border-white/5 [:is(.light)_&]:border-[#E5E7EB] rounded-xl px-4 py-3">
                {isEn ? "AI Club: AIgora" : "인공지능 동아리 AI고라"}
              </div>
              <div className="bg-surface-dim/60 [:is(.light)_&]:bg-[#F9FAFB] border border-white/5 [:is(.light)_&]:border-[#E5E7EB] rounded-xl px-4 py-3">
                {isEn ? "Student Council · Environment Department" : "교내 환경 학생부 활동"}
              </div>
              <div className="bg-surface-dim/60 [:is(.light)_&]:bg-[#F9FAFB] border border-white/5 [:is(.light)_&]:border-[#E5E7EB] rounded-xl px-4 py-3">
                {isEn ? "AI Service Project Development" : "AI 서비스 프로젝트 개발"}
              </div>
            </div>
          </motion.div>
        </div>

        <AchievementGrid
          eyebrow="AWARDS & ACHIEVEMENTS"
          heading={isEn ? "Awards" : "수상 경력"}
          targetKey="AWARDS"
          items={AWARDS_BY_LANG[lang]}
          highlighted={highlightedGroup === "AWARDS"}
        />
        <AchievementGrid
          eyebrow="ACTIVITIES"
          heading={isEn ? "Activities" : "대외활동"}
          targetKey="ACTIVITIES"
          items={ACTIVITIES_BY_LANG[lang]}
          highlighted={highlightedGroup === "ACTIVITIES"}
        />
      </div>
    </section>
  );
}
