import React from "react";
import { motion } from "motion/react";
import { PortfolioNavigation } from "../types";
import { Language, useLanguage } from "../i18n";

// 1위 → 은상(2위급) → 3위 → 4위 → 특별상·부문상·장려상·교과우수상·입선 순으로 정렬
const AWARDS_BY_LANG: Record<Language, [string, string][]> = {
  ko: [
    ["2026 1학기 캡스톤 프로젝트 (CapTeam)", "1위"],
    ["제8회 SW·AI교육 창의융합 해커톤 고등부 (위험해(海) · 창의융합상·경상북도교육감상)", "1위"],
    ["2026 국제교류 포트폴리오 대회", "은상"],
    ["2025 동계 겨울방학 프로젝트 (JICHINI)", "3위"],
    ["2025 경북소마고 교내 프로젝트 (실직자)", "4위"],
    ["2026 한국인공지능올림피아드 (KOAI)", "특별상"],
    ["2026 경북 SWgo 해커톤 프로그램 (Toonmate)", "UI/UX상"],
    ["2025 DCC (Data Create Camp)", "장려상"],
    ["인공지능 1학년 교과우수상", "교과우수상"],
    ["2026 직업계고 K-TECH 아이디어 챌린지", "입선"],
  ],
  en: [
    ["2026 Spring Capstone Project (CapTeam)", "1st Place"],
    ["8th SW & AI Creative Convergence Hackathon — High School Div. (Wiheomhae · Superintendent of Education Award)", "1st Place"],
    ["2026 International Exchange Portfolio Contest", "Silver Award"],
    ["2025 Winter Break Project (JICHINI)", "3rd Place"],
    ["2025 High School Project Competition (Siljikja)", "4th Place"],
    ["2026 Korea AI Olympiad (KOAI)", "Special Award"],
    ["2026 Gyeongbuk SWgo Hackathon (Toonmate)", "UI/UX Award"],
    ["2025 DCC (Data Create Camp)", "Honorable Mention"],
    ["1st-Year Academic Excellence Award in Artificial Intelligence", "Academic Honors"],
    ["2026 Vocational High School K-TECH Idea Challenge", "Finalist"],
  ],
};

const ACTIVITIES_BY_LANG: Record<Language, [string, string][]> = {
  ko: [
    ["포스코DX 2026 AI Youth Challenge", "경진대회"],
    ["2026 한국코드페어 해커톤", "해커톤"],
    ["여수 SW연합 해커톤", "해커톤"],
    ["의성군 서비스 개선 공모제안 경진대회", "공모전"],
    ["일본 치바상업고등학교 국제교류", "국제교류"],
    ["싱가포르 연수", "해외 견학"],
  ],
  en: [
    ["POSCO DX 2026 AI Youth Challenge", "Competition"],
    ["2026 Korea Code Fair Hackathon", "Hackathon"],
    ["Yeosu Joint SW Hackathon", "Hackathon"],
    ["Uiseong County Public Service Improvement Contest", "Contest"],
    ["Chiba Commercial High School Exchange Program (Japan)", "Exchange"],
    ["Singapore Global Study Program", "Global Program"],
  ],
};

const LIGHT_BADGE_PALETTE = [
  "[:is(.light)_&]:text-orange-700 [:is(.light)_&]:bg-orange-50 [:is(.light)_&]:border-orange-200",
  "[:is(.light)_&]:text-indigo-700 [:is(.light)_&]:bg-indigo-50 [:is(.light)_&]:border-indigo-200",
  "[:is(.light)_&]:text-emerald-700 [:is(.light)_&]:bg-emerald-50 [:is(.light)_&]:border-emerald-200",
  "[:is(.light)_&]:text-violet-700 [:is(.light)_&]:bg-violet-50 [:is(.light)_&]:border-violet-200",
  "[:is(.light)_&]:text-rose-700 [:is(.light)_&]:bg-rose-50 [:is(.light)_&]:border-rose-200",
];

function AchievementGrid({
  title,
  targetKey,
  items,
  highlighted = false,
  lightHeaderColor = "[:is(.light)_&]:text-orange-600",
}: {
  title: string;
  targetKey: string;
  items: [string, string][];
  highlighted?: boolean;
  lightHeaderColor?: string;
}) {
  return (
    <div
      data-nav-section="about"
      data-nav-target={targetKey}
      className={`scroll-mt-28 grid grid-cols-1 @3xl:grid-cols-12 gap-6 @3xl:gap-14 items-start rounded-3xl transition-all duration-300 ${
        highlighted ? "p-4 -m-4 nav-highlight-glow border" : ""
      }`}
    >
      <div className={`@3xl:col-span-4 @3xl:sticky @3xl:top-28 font-mono text-xs text-primary-emerald ${lightHeaderColor} tracking-widest`}>
        {title}
      </div>
      <div className="@3xl:col-span-8 grid grid-cols-1 gap-4">
        {items.map(([name, badge], i) => (
          <motion.div
            key={name}
            initial={{ opacity: 0, y: 12 }}
            animate={highlighted ? { opacity: 1, y: 0 } : undefined}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ delay: i * 0.03 }}
            className="glass-card rounded-2xl px-6 py-5 flex items-center justify-between gap-4"
          >
            <span className="text-sm leading-relaxed text-on-surface/90 [:is(.light)_&]:text-[#0A0A0A] font-medium">{name}</span>
            <span className={`shrink-0 text-xs font-mono text-primary-emerald bg-primary-emerald/10 border border-primary-emerald/20 rounded-full px-3 py-1 ${LIGHT_BADGE_PALETTE[i % LIGHT_BADGE_PALETTE.length]}`}>
              {badge}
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
          <div className="@3xl:col-span-4 @3xl:sticky @3xl:top-28 font-mono text-xs text-primary-emerald [:is(.light)_&]:text-emerald-600 tracking-widest">
            EDUCATION & ACTIVITY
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
                  ? "Mar 2025 — Present (Expected Graduation: Mar 2028)"
                  : "2025.03 — 현재 (2028.03 졸업 예정)"}
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold mb-1.5 text-on-surface">
                {isEn ? "Gyeongbuk Software Meister High School" : "경북소프트웨어마이스터고등학교"}
              </h3>
              <p className="text-primary-glow [:is(.light)_&]:text-indigo-600 text-sm font-medium">
                {isEn ? "Department of Artificial Intelligence" : "인공지능과"}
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
          title="AWARDS & ACHIEVEMENTS"
          targetKey="AWARDS"
          items={AWARDS_BY_LANG[lang]}
          highlighted={highlightedGroup === "AWARDS"}
          lightHeaderColor="[:is(.light)_&]:text-orange-600"
        />
        <AchievementGrid
          title="ACTIVITIES"
          targetKey="ACTIVITIES"
          items={ACTIVITIES_BY_LANG[lang]}
          highlighted={highlightedGroup === "ACTIVITIES"}
          lightHeaderColor="[:is(.light)_&]:text-violet-600"
        />
      </div>
    </section>
  );
}
