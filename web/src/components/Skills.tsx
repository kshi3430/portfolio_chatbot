import React from "react";
import { PortfolioNavigation, SkillGroup } from "../types";
import { motion } from "motion/react";
import { useLanguage } from "../i18n";
import pythonIcon from "../assets/icons/python.svg";
import langchainIcon from "../assets/icons/langchain.svg";
import langgraphIcon from "../assets/icons/langgraph.svg";
import langsmithIcon from "../assets/icons/langsmith.svg";
import pytorchIcon from "../assets/icons/pytorch.svg";
import fastapiIcon from "../assets/icons/fastapi.svg";
import dockerIcon from "../assets/icons/docker.svg";
import postgresqlIcon from "../assets/icons/postgresql.svg";

type TechStackGroup = SkillGroup & {
  subtitle: { ko: string; en: string };
};

const SKILL_GROUPS: TechStackGroup[] = [
  {
    category: "Primary Stack",
    subtitle: {
      ko: "AI 워크플로 설계와 RAG 시스템 구현에 주력으로 사용하는 기술",
      en: "Main tools I use to build AI workflows and RAG systems",
    },
    skills: ["Python", "LangChain", "LangGraph", "LangSmith"],
  },
  {
    category: "Also Used",
    subtitle: {
      ko: "모델 학습, 백엔드 API 및 데이터·배포 인프라 구성에 활용한 기술",
      en: "Other tools I use for model training, backend APIs, databases, and deployment",
    },
    skills: ["PyTorch", "FastAPI", "Docker", "PostgreSQL"],
  },
];

const SKILL_ICONS: Record<string, string> = {
  Python: pythonIcon,
  LangChain: langchainIcon,
  LangGraph: langgraphIcon,
  LangSmith: langsmithIcon,
  PyTorch: pytorchIcon,
  FastAPI: fastapiIcon,
  Docker: dockerIcon,
  PostgreSQL: postgresqlIcon,
};

export function Skills({
  navigation,
}: {
  navigation?: { nav: PortfolioNavigation; nonce: number } | null;
}) {
  const { lang, isEn } = useLanguage();
  const highlightedStack =
    navigation?.nav.section === "skills" ? navigation.nav.highlightText || null : null;

  return (
    <section id="skills" className="py-24 md:py-36 border-t border-white/5 [:is(.light)_&]:border-[#E5E7EB] scroll-mt-24">
      <div className="grid grid-cols-1 @3xl:grid-cols-12 gap-8 @3xl:gap-14 items-start">
        {/* Sticky Section Header */}
        <div className="@3xl:col-span-4 @3xl:sticky @3xl:top-28">
          <div className="font-mono text-xs text-primary-emerald [:is(.light)_&]:text-[#52525B] tracking-widest uppercase mb-2">
            TECH STACK
          </div>
          <h3 className="font-display text-3xl font-bold tracking-tight text-on-surface">
            {isEn ? "Tech Stack" : "기술 스택"}
          </h3>
          <p className="text-on-surface-variant [:is(.light)_&]:text-[#374151] text-sm max-w-md leading-relaxed mt-4">
            {isEn
              ? "Main AI tools I use and other tech from my projects."
              : "핵심으로 다루는 AI 엔지니어링 스택과 프로젝트 전반에서 함께 활용한 기술입니다."}
          </p>
        </div>

        {/* 1-Column Vertical Stack */}
        <div className="@3xl:col-span-8 grid grid-cols-1 gap-7">
          {SKILL_GROUPS.map((group, groupIdx) => {
            const isHighlighted = highlightedStack === group.category;
            return (
              <motion.div
                key={group.category}
                data-nav-section="skills"
                data-nav-target={group.category}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: groupIdx * 0.08 }}
                className={`scroll-mt-28 glass-card p-8 md:p-10 rounded-3xl border border-white/5 [:is(.light)_&]:border-[#E5E7EB] bg-surface-low/25 [:is(.light)_&]:bg-white flex flex-col justify-start gap-7 hover:border-primary-emerald/25 [:is(.light)_&]:hover:border-[#D1D5DB] transition-all duration-300 ${
                  isHighlighted ? "nav-highlight-glow" : ""
                }`}
              >
                <div>
                  <h4 className="font-display text-lg font-bold tracking-tight text-on-surface">
                    {group.category}
                  </h4>
                  <p className="text-xs text-on-surface-variant [:is(.light)_&]:text-[#71717A] mt-1 leading-relaxed">
                    {group.subtitle[lang]}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  {group.skills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-2.5 font-mono text-sm px-4 py-2.5 rounded-xl border transition-colors bg-surface-high/60 [:is(.light)_&]:bg-[#F9FAFB] [:is(.light)_&]:hover:bg-white text-on-surface [:is(.light)_&]:text-[#111827] border-white/10 [:is(.light)_&]:border-[#E5E7EB] [:is(.light)_&]:hover:border-[#D1D5DB]"
                    >
                      <img
                        src={SKILL_ICONS[skill]}
                        alt=""
                        aria-hidden="true"
                        className="w-[18px] h-[18px] object-contain shrink-0"
                      />
                      <span>{skill}</span>
                    </span>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
