import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const localUrl = value => {
  const parsed = new URL(value);
  if (parsed.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname)) {
    throw new Error("LOCAL_LOGIN_ACCEPTANCE_REQUIRES_LOOPBACK_HTTP");
  }
  return parsed;
};

async function credentialsFrom(context, baseUrl) {
  const cookie = (await context.cookies(baseUrl)).find(item => item.name === "cfs_session");
  assert(cookie?.value, "Password login must create a browser session cookie.");
  assert.equal(cookie.httpOnly, true, "Session cookie must remain HttpOnly.");
  assert.equal(cookie.sameSite, "Lax", "Session cookie must retain SameSite=Lax.");
  return `cfs_session=${cookie.value}`;
}

async function logout(page, context, baseUrl) {
  const oldCookie = await credentialsFrom(context, baseUrl);
  await page.locator("[data-logout]:visible").first().click();
  await page.waitForURL(/\/pages\/login\.html(?:$|[?#])/, { timeout: 10000 });
  const meResponse = await page.request.get(new URL("/api/account/me", baseUrl).toString());
  assert.equal(meResponse.status(), 200);
  assert.equal((await meResponse.json()).authenticated, false, "Logout must clear the browser session.");
  const staleResponse = await fetch(new URL("/api/account/me", baseUrl), {
    headers: { cookie: oldCookie }, signal: AbortSignal.timeout(5000)
  });
  assert.equal(staleResponse.status, 200);
  assert.equal((await staleResponse.json()).authenticated, false, "Logout must revoke the server-side session, not only clear the cookie.");
}

async function submitLogin(page, { email, password, expectedPath }) {
  await page.goto("/pages/login.html", { waitUntil: "domcontentloaded" });
  await page.locator("#loginForm").waitFor({ state: "visible" });
  await page.locator("#loginEmail").fill(email);
  await page.locator("#loginPassword").fill(password);
  await page.locator("#loginButton").click();
  await page.waitForURL(new RegExp(`/pages/${expectedPath}\\.html(?:$|[?#])`), { timeout: 15000 });
}

async function loginView(page) {
  const response = await page.request.get("/api/account/me");
  assert.equal(response.status(), 200);
  return (await response.json()).account;
}

async function mobileAdminNavigation(page, baseUrl) {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/pages/admin.html", "/pages/admin-creators.html"]) {
    await page.goto(new URL(path, baseUrl).toString(), { waitUntil: "domcontentloaded" });
    const nav = page.locator(".admin-primary-nav, .creator-nav[data-nav]").first();
    const toggle = page.locator(".site-header [data-mobile-toggle]").first();
    await nav.waitFor({ state: "attached" });
    await toggle.waitFor({ state: "attached" });
    const toggleState = await toggle.evaluate(element => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const header = element.closest(".site-header");
      return {
        viewport: innerWidth,
        mobileMediaMatches: matchMedia("(max-width: 760px)").matches,
        bodyClasses: document.body.className,
        hiddenAttribute: element.hasAttribute("hidden"),
        display: style.display,
        visibility: style.visibility,
        rect: { width: rect.width, height: rect.height },
        headerDisplay: header ? getComputedStyle(header).display : null,
        adminMobileStylesheetLoaded: [...document.styleSheets].some(sheet => sheet.href?.endsWith("/assets/css/admin-mobile-nav-v1.css"))
      };
    });
    assert(await toggle.isVisible(), `Admin mobile menu toggle must be visible at ${path}: ${JSON.stringify(toggleState)}.`);
    if (!(await nav.isVisible())) await toggle.click();
    assert.equal(await nav.isVisible(), true, `Admin navigation must open on mobile at ${path}.`);
    assert.equal(await toggle.getAttribute("aria-expanded"), "true", `Mobile menu state must be announced at ${path}.`);
    assert.equal(await page.locator("[data-logout]:visible").count(), 1, `Mobile admin menu must expose one logout action at ${path}.`);
    const layout = await page.evaluate(() => ({
      viewport: innerWidth,
      pageWidth: document.documentElement.scrollWidth,
      navWidth: document.querySelector(".admin-primary-nav, .creator-nav[data-nav]")?.scrollWidth || 0,
      linkCount: [...document.querySelectorAll(".admin-primary-nav a, .creator-nav[data-nav] a")].filter(link => {
        const style = getComputedStyle(link);
        const rect = link.getBoundingClientRect();
        return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
      }).length
    }));
    assert(layout.pageWidth <= layout.viewport + 1, `Admin mobile page must not overflow at ${path}: ${JSON.stringify(layout)}.`);
    assert(layout.navWidth <= layout.viewport + 1, `Admin mobile navigation must fit the viewport at ${path}: ${JSON.stringify(layout)}.`);
    assert(layout.linkCount >= 3, `Admin mobile navigation must keep its destinations reachable at ${path}: ${JSON.stringify(layout)}.`);
    await toggle.click();
    assert.equal(await nav.isVisible(), false, `Admin mobile menu must close at ${path}.`);
    assert.equal(await toggle.getAttribute("aria-expanded"), "false", `Closed mobile state must be announced at ${path}.`);
  }
  await page.goto(new URL("/pages/admin.html", baseUrl).toString(), { waitUntil: "domcontentloaded" });
  const nav = page.locator(".admin-primary-nav");
  const toggle = page.locator(".site-header [data-mobile-toggle]");
  if (!(await nav.isVisible())) await toggle.click();
}

export async function runLocalPasswordLoginAcceptance({ baseUrl, creator, admin }) {
  const base = localUrl(baseUrl).origin;
  assert(creator?.email && creator?.password && admin?.email && admin?.password, "Synthetic creator and admin credentials are required.");
  const browser = await chromium.launch({ headless: true });
  const contexts = [];
  try {
    const makeContext = async () => {
      const context = await browser.newContext({ baseURL: base });
      contexts.push(context);
      await context.route("**/*", route => {
        const requestUrl = new URL(route.request().url());
        return requestUrl.origin === base ? route.continue() : route.abort();
      });
      return context;
    };

    const csrfContext = await makeContext();
    const csrf = await csrfContext.request.post("/api/account/login", {
      headers: { origin: "https://csrf.invalid" },
      data: { email: creator.email, password: creator.password }
    });
    assert.equal(csrf.status(), 403, "Cross-origin login POST must fail CSRF/Origin validation.");
    assert.equal((await csrf.json()).error, "ORIGIN_NOT_ALLOWED");
    await csrfContext.close();
    contexts.splice(contexts.indexOf(csrfContext), 1);

    const creatorContext = await makeContext();
    const creatorPage = await creatorContext.newPage();
    await creatorPage.goto("/pages/login.html", { waitUntil: "domcontentloaded" });
    await creatorPage.locator("#loginEmail").fill(creator.email);
    await creatorPage.locator("#loginPassword").fill(`${creator.password}-wrong`);
    await creatorPage.locator("#loginButton").click();
    await creatorPage.locator("#loginMsg.danger").waitFor({ state: "visible", timeout: 10000 });
    assert.equal((await creatorContext.cookies(base)).some(item => item.name === "cfs_session" && item.value), false,
      "Rejected password must not create a session.");

    await submitLogin(creatorPage, { ...creator, expectedPath: "dashboard" });
    const creatorView = await loginView(creatorPage);
    assert.equal(creatorView?.admin, false, "Creator login must receive a non-admin account view.");
    await credentialsFrom(creatorContext, base);
    assert.equal((await creatorPage.request.get("/api/creator/projects")).status(), 200, "Creator route must be available.");
    assert.equal((await creatorPage.request.get("/api/admin/creator-suite/overview")).status(), 403,
      "Creator must not access the admin overview.");
    await logout(creatorPage, creatorContext, base);
    await submitLogin(creatorPage, { ...creator, expectedPath: "dashboard" });
    const creatorCookie = await credentialsFrom(creatorContext, base);

    const adminContext = await makeContext();
    const adminPage = await adminContext.newPage();
    await submitLogin(adminPage, { ...admin, expectedPath: "admin" });
    const adminView = await loginView(adminPage);
    assert.equal(adminView?.admin, true, "Admin login must receive an admin account view.");
    await credentialsFrom(adminContext, base);
    assert.equal((await adminPage.request.get("/api/admin/creator-suite/overview")).status(), 200,
      "Admin route must be available to the authorized administrator.");
    assert.equal((await adminPage.request.get("/api/creator/projects")).status(), 200,
      "Creator API remains available to the admin account.");
    await mobileAdminNavigation(adminPage, base);
    await logout(adminPage, adminContext, base);
    await submitLogin(adminPage, { ...admin, expectedPath: "admin" });
    const adminCookie = await credentialsFrom(adminContext, base);

    return { creatorCookie, adminCookie, checks: [
      "csrf_origin_rejected", "wrong_password_rejected", "http_only_session_cookie",
      "creator_redirect_and_role", "creator_route_allowed", "creator_admin_route_forbidden",
      "logout_cookie_cleared_and_session_revoked", "creator_relogin",
      "admin_redirect_and_role", "admin_route_allowed", "admin_logout_and_relogin",
      "mobile_admin_navigation_open_close_and_logout"
    ] };
  } finally {
    await Promise.all(contexts.map(context => context.close().catch(() => {})));
    await browser.close();
  }
}
