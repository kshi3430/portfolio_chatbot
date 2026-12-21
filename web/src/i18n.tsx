import React, { createContext, useContext, useEffect, useState } from "react";

export type Language = "ko" | "en";

const LANGUAGE_STORAGE_KEY = "portfolio-language";

const PAGE_TITLES: Record<Language, string> = {
  ko: "김성현 | AI Engineer Portfolio",
  en: "Seonghyeon Kim | AI Engineer Portfolio",
};

function getInitialLanguage(): Language {
  if (typeof window === "undefined") return "ko";
  try {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get("lang")?.toLowerCase();
    if (urlLang === "en" || urlLang === "ko") {
      return urlLang;
    }
  } catch {
    // 쿼리 파싱 실패 시 저장값/기본값 사용
  }
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === "en" || saved === "ko") {
      return saved;
    }
  } catch {
    // localStorage 접근 불가 환경은 기본값 사용
  }
  try {
    const browserLang =
      (Array.isArray(window.navigator.languages) && window.navigator.languages[0]) ||
      window.navigator.language ||
      "";
    if (browserLang) {
      return browserLang.toLowerCase().startsWith("ko") ? "ko" : "en";
    }
  } catch {
    // 브라우저 언어 조회 실패 시 기본값 사용
  }
  return "ko";
}

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  isEn: boolean;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => getInitialLanguage());

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = PAGE_TITLES[lang];
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // localStorage 저장 불가 환경은 무시
    }
  }, [lang]);

  const setLang = (next: Language) => {
    setLangState(next);
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, isEn: lang === "en" }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}
