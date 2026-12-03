// End-to-end smoke test against a running server (no browser, no JS):
// exercises the real HTML forms via progressive enhancement.
//   node tests/e2e/smoke.mjs [baseUrl]
import assert from "node:assert/strict";

const base = process.argv[2] ?? "http://localhost:3000";
const id = Date.now().toString(36);
const user = { email: `smoke_${id}@example.com`, username: `smoke_${id}`, password: "smokeTest123" };

/** Minimal cookie jar. */
const jar = new Map();
function storeCookies(res) {
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(";");
    const i = pair.indexOf("=");
    jar.set(pair.slice(0, i), pair.slice(i + 1));
  }
}
const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");

async function get(path) {
  const res = await fetch(base + path, { headers: { cookie: cookieHeader() }, redirect: "manual" });
  storeCookies(res);
  return res;
}

/** Submits the first form on `path` exactly as a no-JS browser would. */
async function submitForm(path, fields) {
  const html = await (await get(path)).text();
  const form = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) {
    form.append(m[1], (m[2] ?? "").replaceAll("&quot;", '"').replaceAll("&amp;", "&"));
  }
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  const res = await fetch(base + path, { method: "POST", body: form, headers: { cookie: cookieHeader(), origin: base }, redirect: "manual" });
  storeCookies(res);
  return res;
}

const steps = [];
async function step(name, fn) {
  await fn();
  steps.push(name);
  console.log(`  ✓ ${name}`);
}

await step("health endpoint reports database ok", async () => {
  const res = await get("/api/health");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: "ok", database: "ok" });
});

await step("landing page renders", async () => {
  const res = await get("/");
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Become the alien/);
});

await step("dashboard redirects anonymous users to /login", async () => {
  const res = await get("/dashboard");
  assert.ok([307, 308, 303].includes(res.status) || res.status === 200, `status ${res.status}`);
  if (res.status !== 200) assert.match(res.headers.get("location") ?? "", /\/login/);
  else assert.match(await res.text(), /NEXT_REDIRECT|\/login/);
});

await step("registration rejects invalid input", async () => {
  const res = await submitForm("/register", { email: "bad", username: "x", password: "short" });
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /Enter a valid email address/);
  assert.equal(jar.has("authjs.session-token"), false);
});

await step("registration creates account and signs in", async () => {
  const res = await submitForm("/register", user);
  assert.equal(res.status, 303, `expected redirect, got ${res.status}`);
  assert.match(res.headers.get("location") ?? "", /\/dashboard/);
  assert.ok(jar.has("authjs.session-token"), "session cookie set");
});

await step("dashboard shows the signed-in user", async () => {
  const res = await get("/dashboard");
  assert.equal(res.status, 200);
  assert.match(await res.text(), new RegExp(`Welcome, (<!-- -->)?${user.username}`));
});

await step("duplicate registration is rejected", async () => {
  jar.clear();
  const res = await submitForm("/register", user);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /already exists/);
});

await step("login with wrong password fails", async () => {
  jar.clear();
  const res = await submitForm("/login", { email: user.email, password: "wrongPass999" });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Invalid email or password/);
  assert.equal(jar.has("authjs.session-token"), false);
});

await step("login with correct password succeeds", async () => {
  jar.clear();
  const res = await submitForm("/login", { email: user.email.toUpperCase(), password: user.password });
  assert.equal(res.status, 303);
  assert.ok(jar.has("authjs.session-token"));
  const dash = await get("/dashboard");
  assert.equal(dash.status, 200);
  assert.match(await dash.text(), /Welcome/);
});

console.log(`\nSmoke test passed: ${steps.length} steps against ${base}`);
