/**
 * The theme's storage key and the inline <head> script that applies it before first paint.
 *
 * Kept out of lib/theme.ts on purpose: that module is "use client", and a string exported from a
 * client module reaches a server component (app/layout.tsx) as a stub that throws, not as the
 * script, so the page started in the wrong theme until the app loaded.
 */
export const THEME_KEY = 'raksha-theme';
export const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Keep it in step with resolve() in lib/theme.ts. */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem("${THEME_KEY}")||"system";var d=p==="dark"||(p!=="light"&&matchMedia("${DARK_QUERY}").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){document.documentElement.setAttribute("data-theme","light")}})();`;
