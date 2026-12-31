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
  const logoutButton = page.locator("[data-logout]").first();
  if (!(await logoutButton.isVisible())) {
    const mobileToggle = page.locator(".site-header [data-mobile-toggle]").first();
    assert(await mobileToggle.isVisible(), "Mobile logout must be reachable through the visible navigation toggle.");
    await mobileToggle.click();
  }
  await logoutButton.waitFor({ state: "visible", timeout: 5000 });
  await logoutButton.click();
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

async function mobileAdminNavigation(page, baseUrl, syntheticCreatorEmail, syntheticAdminPassword) {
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
  await page.goto(new URL("/pages/admin-creators.html", baseUrl).toString(), { waitUntil: "domcontentloaded" });
  const creatorPanel = page.locator("#adminCreatorsPanel");
  await page.locator('[data-admin-open="adminCreatorsPanel"]').first().click();
  await page.waitForFunction(() => document.querySelectorAll("#adminRows tr[data-id]").length > 0);
  const search = page.locator("#adminSearch");
  const searchMetrics = await search.evaluate(element => ({ height: element.getBoundingClientRect().height, width: element.getBoundingClientRect().width, viewport: innerWidth }));
  assert(searchMetrics.height >= 44, `Mobile admin search must be a usable touch target: ${JSON.stringify(searchMetrics)}.`);
  await search.fill(syntheticCreatorEmail);
  const matchingRow = page.locator("#adminRows tr[data-id]").filter({ hasText: syntheticCreatorEmail });
  await matchingRow.waitFor({ state: "visible", timeout: 10000 });
  await matchingRow.click();
  await page.locator("#adminDetail").getByText(syntheticCreatorEmail, { exact: false }).waitFor({ state: "visible" });
  const workflow = await page.evaluate(() => ({
    viewport: innerWidth,
    width: document.documentElement.scrollWidth,
    selectedCreator: Boolean(document.querySelector("#adminRows tr.active[data-id]")),
    detailVisible: Boolean(document.querySelector("#adminDetail")?.innerText.includes(document.querySelector("#adminSearch")?.value || "\u0000")),
    invitationPanelHidden: document.querySelector("#creator-invite-panel")?.hidden !== false
  }));
  assert.equal(await creatorPanel.evaluate(element => element.open), true, "Admin creator panel must open on mobile.");
  assert(workflow.width <= workflow.viewport + 1, `Authenticated mobile admin workflow must not overflow: ${JSON.stringify(workflow)}.`);
  assert.equal(workflow.selectedCreator, true, "Creator row selection must work from the mobile admin table.");
  assert.equal(workflow.detailVisible, true, "Selected creator details must remain reachable on mobile.");
  assert.equal(workflow.invitationPanelHidden, true, "The closed invitation phase must remain hidden during mobile acceptance.");

  const mobileAdminReads = [
    ["/api/admin/creator-suite/overview", "user overview and platform state"],
    ["/api/admin/creator-suite/release-operations", "tool and beta release permissions"],
    ["/api/admin/creator-suite/incident-state", "security incident state"],
    ["/api/admin/creator-suite/elevation", "step-up security status"],
    ["/api/admin/creator-invitations", "invitation management"],
    [`/api/admin/creator-access?q=${encodeURIComponent(syntheticCreatorEmail)}`, "individual creator access"],
    ["/api/admin/control-center/summary", "system and resource overview"]
  ];
  for (const [path, label] of mobileAdminReads) {
    const response = await page.request.get(new URL(path, baseUrl).toString());
    assert.equal(response.status(), 200, `Authenticated mobile admin must be able to read ${label}.`);
  }
  const invitations = await page.request.get(new URL("/api/admin/creator-invitations", baseUrl).toString()).then(response => response.json());
  assert.equal(invitations.invitation_gate?.approved, false, "CI acceptance must keep the private invitation gate closed.");

  await page.goto(new URL("/pages/admin-creators.html#adminSecurity", baseUrl).toString(), { waitUntil: "domcontentloaded" });
  await page.locator("#adminElevationPassword").fill(syntheticAdminPassword);
  await page.locator("#adminElevationUnlock").click();
  await page.waitForFunction(() => document.querySelector("#adminElevationStatus")?.textContent === "ENTSPERRT");

  await page.goto(new URL("/pages/admin.html#creator-invite-panel", baseUrl).toString(), { waitUntil: "domcontentloaded" });
  const invitePanel = page.locator("#creator-invite-panel");
  await invitePanel.waitFor({ state: "visible", timeout: 10000 });
  const inviteGate = page.locator("#creator-invite-gate");
  await inviteGate.waitFor({ state: "attached" });
  assert.match(await page.locator("#creator-invite-gate-status").innerText(), /Einladungen sind gesperrt/,
    "Mobile admin must show the invitation gate as closed.");
  for (const formId of ["#creator-invite-admin-form", "#creator-invite-bulk-form", "#creator-invite-group-form"]) {
    assert.equal(await page.locator(`${formId} button[type=submit]`).isEnabled(), true,
      `Invitation form must become available after fresh admin step-up: ${formId}.`);
  }
  const accessSearch = page.locator("#creator-access-search");
  const accessSearchHeight = await accessSearch.evaluate(element => element.getBoundingClientRect().height);
  assert(accessSearchHeight >= 44, `Mobile individual-access search must be a usable touch target: ${accessSearchHeight}px.`);
  await accessSearch.fill(syntheticCreatorEmail);
  const accessMutation = page.locator("#creator-access-results [data-access-account]").first();
  await accessMutation.waitFor({ state: "attached", timeout: 10000 });
  assert.equal(await accessMutation.isEnabled(), true, "Synthetic creator access action must be enabled after fresh admin step-up.");
  const confirmDialog = page.locator("#creator-invite-confirm");
  const confirmAccessAction = async button => {
    const responsePromise = page.waitForResponse(response => response.url().includes("/api/admin/creator-access/") &&
      response.request().method() === "PUT", { timeout: 10000 });
    await button.click();
    await confirmDialog.waitFor({ state: "visible" });
    await page.locator("#creator-invite-confirm-submit").click();
    const response = await responsePromise;
    assert.equal(response.status(), 200, "Synthetic creator permission update must be accepted by the authenticated admin API.");
    await confirmDialog.waitFor({ state: "hidden" });
  };
  const refreshAccessSearch = async expectedLabel => {
    await accessSearch.fill("");
    await accessSearch.fill(syntheticCreatorEmail);
    await page.waitForFunction(({ email, label }) => [...document.querySelectorAll("#creator-access-results [data-access-account]")]
      .some(button => button.closest(".cia-row")?.innerText.includes(email) && (!label || button.innerText.includes(label))),
    { email: syntheticCreatorEmail, label: expectedLabel || "" }, { timeout: 10000 });
    return page.locator("#creator-access-results [data-access-account]").first();
  };
  let action = accessMutation;
  if ((await action.innerText()).includes("90 Tage freigeben")) {
    await confirmAccessAction(action);
    action = await refreshAccessSearch("Zugang sperren");
  }
  assert.match(await action.innerText(), /Zugang sperren/, "Synthetic account must have an active grant before the suspension check.");
  await confirmAccessAction(action);
  action = await refreshAccessSearch("90 Tage freigeben");
  assert.match(await action.innerText(), /90 Tage freigeben/, "Suspension must update the visible mobile action.");
  await confirmAccessAction(action);
  action = await refreshAccessSearch("Zugang sperren");
  assert.match(await action.innerText(), /Zugang sperren/, "Restoring the synthetic account must leave it active.");
  const invitationLayout = await page.evaluate(() => ({ viewport: innerWidth, width: document.documentElement.scrollWidth }));
  assert(invitationLayout.width <= invitationLayout.viewport + 1,
    `Mobile invitation and access controls must fit the viewport: ${JSON.stringify(invitationLayout)}.`);

  await page.goto(new URL("/pages/admin-creators.html#adminReleasePanel", baseUrl).toString(), { waitUntil: "domcontentloaded" });
  const releasePanel = page.locator("#adminReleasePanel");
  if (!(await releasePanel.evaluate(element => element.open))) await releasePanel.locator("summary").click();
  await page.locator("#releaseDecision").selectOption("hold");
  await page.locator("#releaseDecisionRationale").fill("Isolated synthetic mobile CI acceptance; do not deploy.");
  const decisionResponse = page.waitForResponse(response => response.url().endsWith("/api/admin/creator-suite/release-decisions") &&
    response.request().method() === "POST", { timeout: 10000 });
  await page.locator("#saveReleaseDecision").click();
  assert.equal((await decisionResponse).status(), 201, "Mobile release HOLD decision must save in the isolated CI database.");
  await page.waitForFunction(() => document.querySelector("#releaseDecisionHistory")?.innerText.includes("HOLD"), null, { timeout: 10000 });

  await page.goto(new URL("/pages/admin-creators.html#adminSecurity", baseUrl).toString(), { waitUntil: "domcontentloaded" });
  await page.locator("#adminElevationLock").click();
  await page.waitForFunction(() => document.querySelector("#adminElevationStatus")?.textContent === "GESPERRT");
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

    await creatorPage.setViewportSize({ width: 1280, height: 900 });
    const creatorIdentity = creatorPage.waitForResponse(response => response.url().endsWith("/api/account/me"), { timeout: 10000 });
    await creatorPage.goto(new URL("/pages/dashboard.html", base).toString(), { waitUntil: "domcontentloaded" });
    const creatorIdentityResponse = await creatorIdentity;
    assert.equal(creatorIdentityResponse.status(), 200, "Creator navigation must use the authenticated account endpoint.");
    await creatorPage.waitForFunction(() => Boolean(document.querySelector(".cfs-global-sidebar")));
    assert.equal(await creatorPage.locator('.cfs-global-sidebar a[href="/pages/admin.html"]').count(), 0,
      "A non-admin creator must not see the admin destination in the active navigation.");

    const toolRoutes = [
      { href: "/pages/creator-planner.html", label: "Creator Planner", activeHref: "/pages/creator-planner.html" },
      { href: "/pages/analytics.html", label: "Analytics", activeHref: "/pages/analytics.html" },
      { href: "/pages/media-converter.html", label: "Medien-Konverter", activeHref: "/pages/media-converter.html" }
    ];
    for (const tool of toolRoutes) {
      await creatorPage.goto(new URL("/pages/creator-suite.html", base).toString(), { waitUntil: "domcontentloaded" });
      const card = creatorPage.locator(`.cfs-r20-studio-card[href="${tool.href}"]`);
      await card.waitFor({ state: "visible", timeout: 10000 });
      assert.equal((await card.innerText()).includes(tool.label), true, `${tool.label} must be visible on the real Creator Suite page.`);
      await card.click();
      await creatorPage.waitForURL(new RegExp(`${tool.href.replaceAll(".", "\\.")}(?:$|[?#])`), { timeout: 10000 });
      await creatorPage.waitForFunction(() => Boolean(document.querySelector(".cfs-global-sidebar")));
      const activeDestinations = creatorPage.locator('.cfs-global-sidebar a[aria-current="page"]');
      assert.equal(await activeDestinations.count(), 1, `${tool.label} must have exactly one active primary navigation destination.`);
      assert.equal(await activeDestinations.getAttribute("href"), tool.activeHref || tool.href,
        `${tool.label} must be assigned to its visible primary navigation destination.`);
      const layout = await creatorPage.evaluate(() => ({ viewport: innerWidth, pageWidth: document.documentElement.scrollWidth }));
      assert(layout.pageWidth <= layout.viewport + 1, `${tool.label} must not overflow the desktop viewport: ${JSON.stringify(layout)}.`);
    }
    await creatorPage.setViewportSize({ width: 390, height: 844 });
    for (const tool of toolRoutes) {
      await creatorPage.goto(new URL(tool.href, base).toString(), { waitUntil: "domcontentloaded" });
      await creatorPage.waitForFunction(() => Boolean(document.querySelector('.cfs-global-sidebar a[aria-current="page"]')));
      const active = creatorPage.locator('.cfs-global-sidebar a[aria-current="page"]');
      assert.equal(await active.getAttribute("href"), tool.mobileActiveHref || tool.activeHref || tool.href, `${tool.label} mobile active route must remain correct.`);
      assert(await active.isVisible(), `${tool.label} must expose its active navigation destination on mobile.`);
      const layout = await creatorPage.evaluate(() => ({ viewport: innerWidth, pageWidth: document.documentElement.scrollWidth }));
      assert(layout.pageWidth <= layout.viewport + 1, `${tool.label} must fit the mobile viewport: ${JSON.stringify(layout)}.`);
    }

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
    await adminPage.setViewportSize({ width: 1280, height: 900 });
    const adminIdentity = adminPage.waitForResponse(response => response.url().endsWith("/api/account/me"), { timeout: 10000 });
    await adminPage.goto(new URL("/pages/dashboard.html", base).toString(), { waitUntil: "domcontentloaded" });
    const adminIdentityResponse = await adminIdentity;
    assert.equal(adminIdentityResponse.status(), 200, "Admin navigation must use the authenticated account endpoint.");
    await adminPage.locator('.cfs-global-sidebar a[href="/pages/admin.html"]').waitFor({ state: "visible", timeout: 10000 });
    await mobileAdminNavigation(adminPage, base, creator.email, admin.password);
    await logout(adminPage, adminContext, base);
    await submitLogin(adminPage, { ...admin, expectedPath: "admin" });
    const adminCookie = await credentialsFrom(adminContext, base);

    return { creatorCookie, adminCookie, checks: [
      "csrf_origin_rejected", "wrong_password_rejected", "http_only_session_cookie",
      "creator_redirect_and_role", "creator_route_allowed", "creator_admin_route_forbidden",
      "planner_analytics_converter_desktop_mobile_active_navigation",
      "admin_link_hidden_for_creator_and_visible_for_admin",
      "logout_cookie_cleared_and_session_revoked", "creator_relogin",
      "admin_redirect_and_role", "admin_route_allowed", "admin_logout_and_relogin",
      "mobile_admin_navigation_open_close_and_logout", "mobile_admin_creator_search_select_and_details_without_inviting"
    ] };
  } finally {
    await Promise.all(contexts.map(context => context.close().catch(() => {})));
    await browser.close();
  }
}
