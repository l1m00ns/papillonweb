import fs from "node:fs";

/**
 * Connexion ENT PRONOTE : reproduit le parcours WebView de l'application mobile Papillon.
 *
 * 1. Ouvre InfoMobileApp.json dans un vrai navigateur (mobile UA).
 * 2. Se connecte au CAS / ENT de l'établissement (identifiant + mot de passe).
 * 3. Quand PRONOTE renvoie le jeton CAS, pose les cookies attendus par l'app mobile
 *    (validationAppliMobile, uuidAppliMobile, ielang) puis ouvre mobile.eleve.html?fd=1.
 * 4. Lit window.loginState ({ status: 0, login, mdp }) comme le fait la WebView.
 */

export type EntBrowserResult =
  | { ok: true; login: string; token: string }
  | { ok: false; reason: "unavailable" | "invalid_credentials" | "incomplete"; message: string };

const MOBILE_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36";

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/snap/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
];

function findBrowserExecutable(): string | null {
  for (const candidate of CHROME_CANDIDATES) {
    if (!candidate) continue;
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {
      // Chemin invalide : on continue.
    }
  }
  return null;
}

interface LoginState {
  login?: unknown;
  mdp?: unknown;
  token?: unknown;
  status?: unknown;
}

function normalizeLoginState(value: unknown): { login: string; token: string } | null {
  if (!value || typeof value !== "object") return null;
  const state = value as LoginState;
  if (state.status !== undefined && Number(state.status) !== 0) return null;
  const login = state.login ?? (state as { username?: unknown }).username;
  const token = state.mdp ?? state.token;
  if (typeof login === "string" && login && typeof token === "string" && token) return { login, token };
  return null;
}

export async function resolveEntLoginWithBrowser(input: {
  url: string;
  username: string;
  password: string;
  deviceUUID: string;
  timeoutMs?: number;
}): Promise<EntBrowserResult> {
  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    return {
      ok: false,
      reason: "unavailable",
      message: "Aucun navigateur compatible n'est installé sur le serveur pour ouvrir la page ENT.",
    };
  }

  let chromium: typeof import("playwright-core").chromium;
  try {
    ({ chromium } = await import("playwright-core"));
  } catch {
    return { ok: false, reason: "unavailable", message: "Le pilote de navigateur n'est pas disponible." };
  }

  const baseUrl = input.url.replace(/\/+$/, "");
  const infoUrl = `${baseUrl}/InfoMobileApp.json?id=0D264427-EEFC-4810-A9E9-346942A862A4`;
  const mobileUrl = `${baseUrl}/mobile.eleve.html?fd=1`;
  const deadline = Date.now() + (input.timeoutMs ?? 55_000);
  const remaining = () => Math.max(3_000, Math.min(25_000, deadline - Date.now()));

  let browser: import("playwright-core").Browser | null = null;
  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--disable-blink-features=AutomationControlled",
        "--disable-features=IsolateOrigins,site-per-process",
      ],
    });
    const context = await browser.newContext({
      userAgent: MOBILE_UA,
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
      viewport: { width: 412, height: 915 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    await context.addInitScript(() => {
      // Hook utilisé par PRONOTE pour reconnaître l'application mobile.
      (window as unknown as { hookAccesDepuisAppli?: () => void }).hookAccesDepuisAppli = function hook() {
        // Certaines pages PRONOTE appellent cette méthode via GInterface.
      };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(remaining());
    await page.goto(infoUrl, { waitUntil: "domcontentloaded", timeout: remaining() }).catch(() => null);

    let submittedUsername = false;
    let submittedPassword = false;
    let sawPasswordForm = false;
    let lastErrorText = "";

    const tryExtractLoginState = async (): Promise<{ login: string; token: string } | null> => {
      const direct = await page
        .evaluate(() => {
          const w = window as unknown as Record<string, unknown>;
          const state = w.loginState as Record<string, unknown> | undefined;
          return state ? JSON.parse(JSON.stringify(state)) : null;
        })
        .catch(() => null);
      const fromWindow = normalizeLoginState(direct);
      if (fromWindow) return fromWindow;
      const text = await page.evaluate(() => document.body?.innerText ?? "").catch(() => "");
      try {
        return normalizeLoginState(JSON.parse(text.trim()));
      } catch {
        return null;
      }
    };

    const tryCasToken = async (): Promise<string | null> => {
      const text = await page.evaluate(() => document.body?.innerText ?? "").catch(() => "");
      try {
        const parsed = JSON.parse(text.trim()) as { CAS?: { jetonCAS?: unknown } };
        if (typeof parsed?.CAS?.jetonCAS === "string" && parsed.CAS.jetonCAS) return parsed.CAS.jetonCAS;
      } catch {
        // Pas un JSON CAS.
      }
      return null;
    };

    const completeMobileFlow = async (casToken: string): Promise<{ login: string; token: string } | null> => {
      // Même script que INJECT_PRONOTE_JSON dans l'app mobile.
      await page
        .evaluate(
          ({ token, deviceUUID }) => {
            const expired = new Date(0).toUTCString();
            const shortExpiry = new Date(Date.now() + 5 * 60 * 1000).toUTCString();
            const longExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toUTCString();
            document.cookie = `appliMobile=; expires=${expired}; path=/`;
            document.cookie = `validationAppliMobile=${token}; expires=${shortExpiry}; path=/`;
            document.cookie = `uuidAppliMobile=${deviceUUID}; expires=${shortExpiry}; path=/`;
            document.cookie = `ielang=1036; expires=${longExpiry}; path=/`;
          },
          { token: casToken, deviceUUID: input.deviceUUID },
        )
        .catch(() => null);
      await page.goto(mobileUrl, { waitUntil: "domcontentloaded", timeout: remaining() }).catch(() => null);
      const until = Date.now() + 18_000;
      while (Date.now() < until) {
        const state = await tryExtractLoginState();
        if (state) return state;
        const html = await page.evaluate(() => document.documentElement?.innerHTML ?? "").catch(() => "");
        const match = /"login"\s*:\s*"((?:[^"\\]|\\.)*)"[\s\S]{0,400}?"mdp"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(html);
        if (match) {
          try {
            return { login: JSON.parse(`"${match[1]}"`) as string, token: JSON.parse(`"${match[2]}"`) as string };
          } catch {
            // On continue d'attendre.
          }
        }
        await page.waitForTimeout(350);
      }
      return null;
    };

    for (let step = 0; step < 14 && Date.now() < deadline; step += 1) {
      // 1. Page JSON CAS renvoyée par PRONOTE après le login ENT.
      const casToken = await tryCasToken();
      if (casToken) {
        const state = await completeMobileFlow(casToken);
        if (state) return { ok: true, ...state };
        return {
          ok: false,
          reason: "incomplete",
          message: "La session ENT est ouverte mais PRONOTE n'a pas transmis de jeton mobile.",
        };
      }

      // 2. Déjà sur mobile.eleve.html avec loginState prêt.
      const directState = await tryExtractLoginState();
      if (directState) return { ok: true, ...directState };

      // 3. Chercher un formulaire de connexion (CAS, ENT, page intermédiaire).
      const pageInfo = await page
        .evaluate(() => {
          const isVisible = (el: Element | null): el is HTMLElement => {
            if (!el) return false;
            const html = el as HTMLElement;
            const style = window.getComputedStyle(html);
            const rect = html.getBoundingClientRect();
            return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
          };
          const inputs = [...document.querySelectorAll("input")].filter((el) => isVisible(el));
          const password = inputs.find((el) => el.type === "password") ?? null;
          const textInputs = inputs.filter((el) =>
            ["text", "email", "tel", "search", ""].includes((el.getAttribute("type") || "").toLowerCase()),
          );
          const form = password?.closest("form") ?? textInputs[0]?.closest("form") ?? null;
          const formInputs = form
            ? [...form.querySelectorAll("input")].filter((el) => isVisible(el))
            : [];
          const usernameField =
            formInputs.find((el) => /user|login|ident|email|mail|courriel|account/i.test(el.name || el.id || "")) ??
            formInputs.find((el) => ["text", "email", "tel"].includes((el.getAttribute("type") || "").toLowerCase())) ??
            textInputs[0] ??
            null;
          const buttons = [...document.querySelectorAll('button, input[type="submit"], a[role="button"]')].filter((el) =>
            isVisible(el),
          );
          const submit =
            (form
              ? [...form.querySelectorAll('button, input[type="submit"]')].find((el) => isVisible(el))
              : null) ??
            buttons.find((el) =>
              /connexion|connecter|valider|continuer|suivant|s'identifier|se connecter|login|sign in/i.test(
                (el.textContent || (el as HTMLInputElement).value || "").trim(),
              ),
            ) ??
            null;
          const errorText = (document.body?.innerText ?? "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase();
          const hasError = /identifiant.*(incorrect|invalide|inconnu)|mot de passe.*(incorrect|invalide|errone)|connexion impossible|echec de (la )?connexion|authentification.*(refus|echou)|mauvais identifiant/.test(
            errorText,
          );
          return {
            hasPassword: Boolean(password),
            hasUsername: Boolean(usernameField),
            hasSubmit: Boolean(submit),
            hasError,
            url: location.href,
            title: document.title,
          };
        })
        .catch(() => null);

      if (!pageInfo) {
        await page.waitForTimeout(700);
        continue;
      }
      lastErrorText = pageInfo.hasError ? "credentials" : lastErrorText;

      if (pageInfo.hasError && sawPasswordForm && submittedPassword) {
        return {
          ok: false,
          reason: "invalid_credentials",
          message: "Identifiant ou mot de passe ENT refusé. Vérifie tes accès Mon ENT / MBN.",
        };
      }

      if (pageInfo.hasPassword) {
        sawPasswordForm = true;
        // Remplir identifiant + mot de passe (dans la même page ou en deux étapes).
        const filled = await page
          .evaluate(
            ({ username, password }) => {
              const isVisible = (el: Element | null): el is HTMLElement => {
                if (!el) return false;
                const html = el as HTMLElement;
                const style = window.getComputedStyle(html);
                const rect = html.getBoundingClientRect();
                return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
              };
              const setValue = (el: HTMLInputElement, value: string) => {
                const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
                setter?.call(el, value);
                el.dispatchEvent(new Event("input", { bubbles: true }));
                el.dispatchEvent(new Event("change", { bubbles: true }));
              };
              const inputs = [...document.querySelectorAll("input")].filter((el) => isVisible(el));
              const pass = inputs.find((el) => el.type === "password");
              if (!pass) return { filledUser: false, filledPass: false };
              const form = pass.closest("form");
              const formInputs = form ? [...form.querySelectorAll("input")].filter((el) => isVisible(el)) : inputs;
              const user =
                formInputs.find((el) => /user|login|ident|email|mail|courriel/i.test(el.name || el.id || "")) ??
                formInputs.find((el) => ["text", "email", "tel"].includes((el.getAttribute("type") || "").toLowerCase()));
              let filledUser = false;
              if (user && !user.value) {
                setValue(user, username);
                filledUser = true;
              }
              setValue(pass, password);
              return { filledUser, filledPass: true };
            },
            { username: input.username, password: input.password },
          )
          .catch(() => ({ filledUser: false, filledPass: false }));

        if (filled.filledPass) {
          const waitNav = page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15_000 }).catch(() => null);
          await submitLoginForm(page);
          await waitNav;
          submittedPassword = true;
          await page.waitForTimeout(900);
          continue;
        }
      } else if (pageInfo.hasUsername && !submittedUsername) {
        const filled = await page
          .evaluate(
            ({ username }) => {
              const isVisible = (el: Element | null): el is HTMLElement => {
                if (!el) return false;
                const html = el as HTMLElement;
                const style = window.getComputedStyle(html);
                const rect = html.getBoundingClientRect();
                return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
              };
              const inputs = [...document.querySelectorAll("input")].filter((el) => isVisible(el));
              const field =
                inputs.find((el) => /user|login|ident|email|mail|courriel/i.test(el.name || el.id || "")) ??
                inputs.find((el) => ["text", "email", "tel"].includes((el.getAttribute("type") || "").toLowerCase()));
              if (!field) return false;
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
              setter?.call(field, username);
              field.dispatchEvent(new Event("input", { bubbles: true }));
              field.dispatchEvent(new Event("change", { bubbles: true }));
              return true;
            },
            { username: input.username },
          )
          .catch(() => false);
        if (filled && pageInfo.hasSubmit) {
          const waitNav = page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15_000 }).catch(() => null);
          await submitLoginForm(page);
          await waitNav;
          submittedUsername = true;
          await page.waitForTimeout(900);
          continue;
        }
      } else if (pageInfo.hasSubmit) {
        // Page d'accueil ENT avec un bouton « Se connecter » : on clique pour atteindre le CAS.
        await page
          .evaluate(() => {
            const isVisible = (el: Element | null): el is HTMLElement => {
              if (!el) return false;
              const html = el as HTMLElement;
              const style = window.getComputedStyle(html);
              const rect = html.getBoundingClientRect();
              return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
            };
            const buttons = [...document.querySelectorAll('button, input[type="submit"], a[role="button"], a')].filter((el) =>
              isVisible(el),
            );
            const target = buttons.find((el) =>
              /connexion|connecter|s'identifier|se connecter|login|sign in/i.test(
                (el.textContent || (el as HTMLInputElement).value || "").trim(),
              ),
            );
            (target as HTMLElement | undefined)?.click();
          })
          .catch(() => null);
        await page.waitForTimeout(1800);
        continue;
      }

      await page.waitForTimeout(900);
    }

    // Dernière vérification avant de conclure.
    const finalCas = await tryCasToken();
    if (finalCas) {
      const state = await completeMobileFlow(finalCas);
      if (state) return { ok: true, ...state };
    }
    const finalState = await tryExtractLoginState();
    if (finalState) return { ok: true, ...finalState };

    if (lastErrorText === "credentials" || submittedPassword) {
      return {
        ok: false,
        reason: "invalid_credentials",
        message: "Identifiant ou mot de passe ENT refusé. Vérifie tes accès Mon ENT / MBN.",
      };
    }
    return {
      ok: false,
      reason: "incomplete",
      message:
        "La connexion ENT demande une étape supplémentaire (consentement, captcha ou double authentification). Utilise la connexion par QR Code ou par identifiant PRONOTE.",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    if (/Executable doesn't exist|spawn|ENOENT|browserType\.launch/i.test(message)) {
      return { ok: false, reason: "unavailable", message: "Impossible de démarrer le navigateur intégré pour l'ENT." };
    }
    return { ok: false, reason: "incomplete", message: "La page ENT n'a pas répondu à temps. Réessaie dans un instant." };
  } finally {
    if (browser) await browser.close().catch(() => null);
  }
}

async function submitLoginForm(page: import("playwright-core").Page): Promise<void> {
  const clicked = await page
    .evaluate(() => {
      const isVisible = (el: Element | null): el is HTMLElement => {
        if (!el) return false;
        const html = el as HTMLElement;
        const style = window.getComputedStyle(html);
        const rect = html.getBoundingClientRect();
        return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
      };
      const pass = [...document.querySelectorAll("input")].find(
        (el) => el.type === "password" && isVisible(el),
      ) as HTMLInputElement | undefined;
      const form = pass?.closest("form") ?? null;
      const candidates = [
        ...(form ? [...form.querySelectorAll('button, input[type="submit"]')] : []),
        ...document.querySelectorAll('button, input[type="submit"], a[role="button"]'),
      ].filter((el) => isVisible(el));
      const submit =
        candidates.find((el) => /connexion|connecter|valider|continuer|suivant|s'identifier|se connecter|login|sign in/i.test((el.textContent || (el as HTMLInputElement).value || "").trim())) ??
        candidates.find((el) => (el as HTMLButtonElement).type === "submit" || (el as HTMLInputElement).type === "submit") ??
        candidates[0];
      if (submit) {
        (submit as HTMLElement).click();
        return true;
      }
      if (pass && form) {
        form.requestSubmit?.();
        return true;
      }
      if (pass) {
        pass.form?.requestSubmit?.();
        return true;
      }
      return false;
    })
    .catch(() => false);
  if (!clicked) {
    await page.keyboard.press("Enter").catch(() => null);
  }
}
