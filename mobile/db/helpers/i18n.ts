import * as Localization from "expo-localization";
import en from "../../locales/en.json";
import id from "../../locales/id.json";
import ja from "../../locales/ja.json";
import zh from "../../locales/zh.json";
import es from "../../locales/es.json";

export type SupportedLanguage = "en" | "id" | "ja" | "zh" | "es";

export interface LanguageOption {
    code: SupportedLanguage;
    shortLabel: string;
    nativeName: string;
    englishName: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
    { code: "id", shortLabel: "ID", nativeName: "Bahasa Indonesia", englishName: "Indonesian" },
    { code: "en", shortLabel: "EN", nativeName: "English", englishName: "English" },
    { code: "ja", shortLabel: "JA", nativeName: "日本語", englishName: "Japanese" },
    { code: "zh", shortLabel: "ZH", nativeName: "中文 (简体)", englishName: "Chinese (Simplified)" },
    { code: "es", shortLabel: "ES", nativeName: "Español", englishName: "Spanish" }
];

export function isSupportedLanguage(val: unknown): val is SupportedLanguage {
    return val === "en" || val === "id" || val === "ja" || val === "zh" || val === "es";
}

const dictionaries: Record<SupportedLanguage, any> = {
    en,
    id,
    ja,
    zh,
    es
};

export function getDefaultSystemLanguage(): SupportedLanguage {
    try {
        const locales = Localization.getLocales();
        if (locales && locales.length > 0) {
            const langCode = locales[0].languageCode?.toLowerCase();
            if (langCode === "id" || langCode === "in" || langCode === "ind") {
                return "id";
            }
            if (langCode === "ja" || langCode === "jpn") {
                return "ja";
            }
            if (langCode === "zh" || langCode === "zho" || langCode === "chi") {
                return "zh";
            }
            if (langCode === "es" || langCode === "spa") {
                return "es";
            }
        }
    } catch (e) {
        console.warn("Failed to get system locale:", e);
    }
    return "en";
}

export function translate(keyPath: string, lang: SupportedLanguage = "en"): string {
    const dict = dictionaries[lang] || dictionaries["en"];
    const keys = keyPath.split(".");
    let current: any = dict;

    for (const k of keys) {
        if (current && typeof current === "object" && k in current) {
            current = current[k];
        } else {
            let fallback: any = dictionaries["en"];
            for (const fk of keys) {
                if (fallback && typeof fallback === "object" && fk in fallback) {
                    fallback = fallback[fk];
                } else {
                    return keyPath;
                }
            }
            return typeof fallback === "string" ? fallback : keyPath;
        }
    }

    return typeof current === "string" ? current : keyPath;
}
