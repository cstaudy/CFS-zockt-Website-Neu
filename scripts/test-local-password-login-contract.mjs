import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const helper = await readFile(new URL("./lib/local-password-login-acceptance.mjs", import.meta.url), "utf8");
const browser = await readFile(new URL("./test-authenticated-browser.mjs", import.meta.url), "utf8");
const runner = await readFile(new URL("./run-local-codex-session.mjs", import.meta.url), "utf8");
assert.match(helper, /#loginForm/);
assert.match(helper, /csrf\.invalid/);
assert.match(helper, /wrong-password|wrong`/);
assert.match(helper, /logout_cookie_cleared_and_session_revoked/);
assert.match(helper, /creator_admin_route_forbidden/);
assert.match(helper, /admin_redirect_and_role/);
assert.match(browser, /runLocalPasswordLoginAcceptance/);
assert.match(runner, /runLocalPasswordLoginAcceptance/);
assert.match(runner, /CFS_LOCAL_INTERACTIVE_ACCEPTANCE/);
assert.match(runner, /LAUNCHER_DEVICE_SIGNING_SECRET/);
console.log("Local password login acceptance contract: UI login, CSRF, roles, redirects, logout/revocation and runner integration are present.");
