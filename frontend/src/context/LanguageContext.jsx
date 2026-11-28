import React, { createContext, useContext, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { PHRASES, PATTERNS } from "../i18n/translations";

/* ------------------------------------------------------------------------------------------
   LANGUAGE + THEME for the whole app.

   Language: every page is written in English. When Hindi / Marathi is selected, the engine below
   swaps the text of EVERY element on screen (including pages opened later) using the dictionary in
   src/i18n/translations.js. Switching back to English restores the original text exactly.

   Dark mode: adds/removes the "dark" class on <html>; the dark colour rules live in index.css, so
   every page (user + admin) follows it. The choice is saved and stays until the user changes it.
------------------------------------------------------------------------------------------ */

// The admin panel and the citizen panel keep SEPARATE language + theme settings.
const KEYS = {
  citizen: { lang: "smartwaste_language", theme: "smartwaste_theme" },
  admin: { lang: "smartwaste_admin_language", theme: "smartwaste_admin_theme" },
};
const LANGUAGES = ["English", "Hindi", "Marathi"];
const COLUMN = { Hindi: 0, Marathi: 1 };
const LANG_CODE = { English: "en", Hindi: "hi", Marathi: "mr" };
const ATTRS = ["placeholder", "title", "aria-label", "alt"];
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "NOSCRIPT", "CODE", "PRE"]);

const normalize = (s) => s.replace(/\s+/g, " ").trim();

export function translateText(raw, language) {
  const col = COLUMN[language];
  if (col === undefined || !raw) return raw;
  const core = normalize(raw);
  if (!core) return raw;
  const lead = raw.match(/^\s*/)[0];
  const trail = raw.match(/\s*$/)[0];
  const hit = PHRASES[core];
  if (hit) return lead + hit[col] + trail;
  for (const rule of PATTERNS) {
    if (rule[0].test(core)) return lead + core.replace(rule[0], rule[col + 1]) + trail;
  }
  return raw;
}

// ---- the DOM translator -----------------------------------------------------------------
const textOriginal = new WeakMap(); // text node -> English text
const textWritten = new WeakMap(); // text node -> what we wrote into it
const attrState = new WeakMap(); // element -> { attr: { original, written } }
const grouped = new WeakMap(); // text node -> English text, for headings split into styled parts
const INLINE = new Set(["SPAN", "STRONG", "B", "EM", "I", "BR"]);

// Headings such as  Nearby <span>Bins</span>  or  Notifi<span>cations</span>  are several text
// nodes. They are translated as ONE phrase (put in the first part, the other parts emptied).
function applyGroup(el, language) {
  if (el.childNodes.length < 2 || el.closest?.("[data-no-translate]")) return false;
  const parts = [];
  let hasInline = false;
  for (const c of el.childNodes) {
    if (c.nodeType === 3) parts.push(c);
    else if (c.nodeType === 1 && INLINE.has(c.nodeName) && [...c.childNodes].every((x) => x.nodeType === 3)) {
      hasInline = hasInline || c.nodeName !== "BR";
      c.childNodes.forEach((x) => parts.push(x));
    } else return false;
  }
  if (!hasInline) return false;
  const already = parts.some((n) => grouped.has(n));
  const original = parts.map((n) => (grouped.has(n) ? grouped.get(n) : n.nodeValue));
  const phrase = normalize(original.join(""));
  if (language === "English") {
    if (already) parts.forEach((n, i) => { n.nodeValue = original[i]; grouped.delete(n); });
    return already;
  }
  const hit = PHRASES[phrase];
  if (!hit) return false;
  const first = parts.findIndex((n, i) => normalize(original[i]));
  parts.forEach((n, i) => {
    grouped.set(n, original[i]);
    n.nodeValue = i === first ? hit[COLUMN[language]] : "";
  });
  return true;
}

function applyText(node, language) {
  if (grouped.has(node)) {
    if (language === "English") { node.nodeValue = grouped.get(node); grouped.delete(node); }
    return; // part of a translated heading -> handled by applyGroup
  }
  const parent = node.parentNode;
  if (!parent || SKIP_TAGS.has(parent.nodeName) || parent.closest?.("[data-no-translate]")) return;
  const current = node.nodeValue;
  const written = textWritten.get(node);
  let original;
  if (written !== undefined && current === written) original = textOriginal.get(node);
  else {
    original = current; // brand-new text (React re-rendered it in English)
    textOriginal.set(node, original);
  }
  const next = translateText(original, language);
  if (next !== original && parent.nodeName === "OPTION" && !parent.hasAttribute("value")) {
    // An <option> without a value uses its text as the value — pin the English one so
    // forms/filters keep sending the same values whatever the display language is.
    parent.setAttribute("value", normalize(original));
  }
  if (next !== current) node.nodeValue = next;
  if (next !== original) textWritten.set(node, next);
  else textWritten.delete(node);
}

function applyAttrs(el, language) {
  if (el.closest?.("[data-no-translate]")) return;
  let state = attrState.get(el);
  for (const attr of ATTRS) {
    if (!el.hasAttribute(attr)) continue;
    const current = el.getAttribute(attr);
    const entry = state?.[attr];
    const original = entry && entry.written === current ? entry.original : current;
    const next = translateText(original, language);
    if (next !== current) el.setAttribute(attr, next);
    if (next !== original) {
      if (!state) attrState.set(el, (state = {}));
      state[attr] = { original, written: next };
    } else if (state) delete state[attr];
  }
}

// Form fields keep their typed text untouched, but their placeholder / title still get translated.
const ATTR_ONLY = new Set(["INPUT", "TEXTAREA"]);
const NEVER = new Set(["SCRIPT", "STYLE", "NOSCRIPT"]);

function walk(root, language) {
  if (!root) return;
  if (root.nodeType === 3) return applyText(root, language);
  if (root.nodeType !== 1 || NEVER.has(root.nodeName)) return;
  if (ATTR_ONLY.has(root.nodeName)) return applyAttrs(root, language);
  applyGroup(root, language);
  applyAttrs(root, language);
  const walker = document.createTreeWalker(root, 1 | 4, {
    acceptNode: (n) => (n.nodeType === 1 && (NEVER.has(n.nodeName) || n.nodeName === "CODE" || n.nodeName === "PRE") ? 2 : 1), // 2 = reject subtree
  });
  let n = walker.nextNode();
  while (n) {
    if (n.nodeType === 3) applyText(n, language);
    else {
      applyGroup(n, language);
      applyAttrs(n, language);
    }
    n = walker.nextNode();
  }
}

function useDomTranslator(language) {
  useEffect(() => {
    document.documentElement.lang = LANG_CODE[language] || "en";
    walk(document.body, language); // translate (or restore English) what is on screen now
    if (language === "English") return undefined;

    // ...and keep translating whatever React renders next (route changes, live updates, modals).
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "childList") r.addedNodes.forEach((n) => walk(n, language));
        else if (r.type === "characterData") applyText(r.target, language);
        else if (r.type === "attributes") applyAttrs(r.target, language);
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
    return () => observer.disconnect();
  }, [language]);
}

// ---- provider -----------------------------------------------------------------------------
const LanguageContext = createContext(null);

const readPrefs = (scope) => {
  try {
    const savedLang = localStorage.getItem(KEYS[scope].lang);
    return {
      language: LANGUAGES.includes(savedLang) ? savedLang : "English",
      dark: localStorage.getItem(KEYS[scope].theme) === "dark",
    };
  } catch {
    return { language: "English", dark: false };
  }
};

export function LanguageProvider({ children }) {
  const { pathname } = useLocation();
  const scope = pathname.startsWith("/admin") ? "admin" : "citizen";
  const [prefs, setPrefs] = useState(() => ({ citizen: readPrefs("citizen"), admin: readPrefs("admin") }));
  const { language, dark: darkMode } = prefs[scope];

  const patch = (changes) => setPrefs((p) => ({ ...p, [scope]: { ...p[scope], ...changes } }));

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.citizen.lang, prefs.citizen.language);
      localStorage.setItem(KEYS.citizen.theme, prefs.citizen.dark ? "dark" : "light");
      localStorage.setItem(KEYS.admin.lang, prefs.admin.language);
      localStorage.setItem(KEYS.admin.theme, prefs.admin.dark ? "dark" : "light");
    } catch {
      /* storage unavailable */
    }
  }, [prefs]);

  // Only the panel you are currently in decides how the page looks.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    document.documentElement.style.colorScheme = darkMode ? "dark" : "light";
  }, [darkMode]);

  useDomTranslator(language);

  const value = {
    language,
    languages: LANGUAGES,
    setLanguage: (l) => LANGUAGES.includes(l) && patch({ language: l }),
    darkMode,
    setDarkMode: (v) => patch({ dark: Boolean(v) }),
    toggleDarkMode: () => patch({ dark: !darkMode }),
    t: (text) => translateText(text, language), // for strings built in JS (e.g. confirm() boxes)
  };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within a <LanguageProvider>");
  return ctx;
}
