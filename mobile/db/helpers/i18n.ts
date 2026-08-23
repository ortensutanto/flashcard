import * as Localization from "expo-localization";
import en from "../../locales/en.json";
import id from "../../locales/id.json";

export type SupportedLanguage = "en" | "id";

const dictionaries: Record<SupportedLanguage, any> = {
    en,
    id
};

export function getDefaultSystemLanguage(): SupportedLanguage {
    try {
        const locales = Localization.getLocales();
        if (locales && locales.length > 0) {
            const langCode = locales[0].languageCode?.toLowerCase();
            if (langCode === "id" || langCode === "in" || langCode === "ind") {
                return "id";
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
