#!/usr/bin/env node
/**
 * Staging smoke test (JQ-801). Checks a deployed Jifunze Quest over HTTP without a browser.
 *
 *   node scripts/staging-smoke.mjs https://your-staging-host [--expect-ip 203.0.113.7]
 *
 * It signs in as the demo learner, teacher and admin (so the database needs the demo seed),
 * then only reads data. Opening a lesson marks it "started" for the demo learner.
 * It does NOT complete the learner journey: run the Playwright test for that (see DEPLOYMENT.md).
 *
 * Environment: SMOKE_PASSWORD (default SEED_PASSWORD, then Jifunze@123).
 * Exit code 0 only when every check passes.
 */

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const baseUrl = (args.find((a) => /^https?:\/\//.test(a)) ?? "").replace(/\/+$/, "");
if (!baseUrl) {
  console.error("Usage: node scripts/staging-smoke.mjs <https://host> [--expect-ip <address>]");
  process.exit(2);
}
const expectIp = flag("--expect-ip");
const origin = new URL(baseUrl).origin;
const password = process.env.SMOKE_PASSWORD || process.env.SEED_PASSWORD || "Jifunze@123";

let failures = 0;
const pass = (name, note = "") => console.log(`PASS  ${name}${note ? `  (${note})` : ""}`);
const fail = (name, note = "") => {
  failures += 1;
  console.log(`FAIL  ${name}${note ? `  (${note})` : ""}`);
};
const warn = (name, note = "") => console.log(`WARN  ${name}${note ? `  (${note})` : ""}`);
const check = (name, ok, note = "") => (ok ? pass(name, note) : fail(name, note));

async function call(method, path, { cookie, csrf, sendOrigin = origin, body } = {}) {
  const headers = { accept: "application/json" };
  if (cookie) headers.cookie = cookie;
  if (csrf) headers["x-csrf-token"] = csrf;
  if (method !== "GET" && sendOrigin) headers.origin = sendOrigin;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
    signal: AbortSignal.timeout(60_000),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, headers: res.headers, text, json };
}

async function signIn(email) {
  const res = await call("POST", "/auth/sign-in", { body: { email, password } });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  const raw = setCookie.find((c) => c.startsWith("jq_session="));
  return { res, raw, cookie: raw ? raw.split(";")[0] : undefined, csrf: res.json?.csrfToken };
}

const isPrivateAddress = (ip) => {
  const v = ip.replace(/^::ffff:/, "");
  return (
    v === "::1" ||
    /^(127\.|10\.|192\.168\.|169\.254\.)/.test(v) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(v) ||
    /^f[cd][0-9a-f]{2}:/i.test(v)
  );
};

function firstLessonId(node) {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = firstLessonId(item);
      if (found) return found;
    }
  } else if (node && typeof node === "object") {
    if (Array.isArray(node.lessons) && node.lessons[0]?.id) return node.lessons[0].id;
    for (const value of Object.values(node)) {
      const found = firstLessonId(value);
      if (found) return found;
    }
  }
  return undefined;
}

async function main() {
  console.log(`Smoke test against ${baseUrl}\n`);

  // 1. Health. A free Render service may be asleep, so allow a cold start.
  let health;
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    try {
      health = await call("GET", "/health");
      if (health.status === 200) break;
    } catch (error) {
      health = { status: 0, text: String(error), headers: new Headers(), json: null };
    }
    if (attempt < 6) {
      console.log(`      waiting for the service (attempt ${attempt}/6)...`);
      await new Promise((r) => setTimeout(r, 10_000));
    }
  }
  check("Health endpoint reports the database is reachable", health.status === 200 && health.json?.status === "ok", `HTTP ${health.status}`);
  if (health.status !== 200) return;
  check("API responses are not cacheable", /no-store/i.test(health.headers.get("cache-control") ?? ""));
  check("Security headers are present", Boolean(health.headers.get("x-content-type-options")) && Boolean(health.headers.get("content-security-policy")));

  // 2. Public data.
  const pub = await call("GET", "/public/curriculum");
  check("Public curriculum is published", pub.status === 200 && Array.isArray(pub.json?.grades) && pub.json.grades.length > 0, `HTTP ${pub.status}`);

  // 3. Access control without a session.
  const anon = await call("GET", "/learner/progress");
  check("Learner data needs a session", anon.status === 401, `HTTP ${anon.status}`);

  // 4. Origin check.
  const evil = await call("POST", "/auth/sign-in", { sendOrigin: "https://evil.example", body: { email: "learner@jifunze.ac.ke", password } });
  check("Sign-in from another origin is refused", evil.status === 403 && evil.json?.error?.code === "BAD_ORIGIN", `HTTP ${evil.status}`);

  // 5. Learner.
  const learner = await signIn("learner@jifunze.ac.ke");
  check("Demo learner can sign in", learner.res.status === 200 && Boolean(learner.cookie) && Boolean(learner.csrf), `HTTP ${learner.res.status}; is the demo seed loaded?`);
  if (!learner.cookie) return;
  check("Session cookie is HttpOnly", /;\s*HttpOnly/i.test(learner.raw));
  if (baseUrl.startsWith("https://")) check("Session cookie is Secure", /;\s*Secure/i.test(learner.raw));
  const noCsrf = await call("POST", "/learner/attempts/smoke-test/submit", { cookie: learner.cookie, body: { responses: [] } });
  check("Signed-in writes without a CSRF token are refused", noCsrf.status === 403 && noCsrf.json?.error?.code === "CSRF", `HTTP ${noCsrf.status}`);
  const tree = await call("GET", "/learner/curriculum", { cookie: learner.cookie });
  check("Learner sees the curriculum for their grade", tree.status === 200 && Array.isArray(tree.json?.grades) && tree.json.grades.length > 0, `HTTP ${tree.status}`);
  const progress = await call("GET", "/learner/progress", { cookie: learner.cookie });
  check("Learner progress loads", progress.status === 200, `HTTP ${progress.status}`);
  const lessonId = firstLessonId(tree.json);
  if (lessonId) {
    const lesson = await call("GET", `/learner/lessons/${encodeURIComponent(lessonId)}`, { cookie: learner.cookie });
    check("A lesson opens", lesson.status === 200, `HTTP ${lesson.status}`);
    check("Lesson response contains no answer key", !/answer_?key/i.test(lesson.text));
  } else {
    warn("No lesson found in the learner curriculum", "skipped the lesson checks");
  }
  const crossRole = await call("GET", "/admin/curriculum/versions", { cookie: learner.cookie });
  check("A learner cannot reach admin routes", crossRole.status === 403, `HTTP ${crossRole.status}`);

  // 6. Teacher.
  const teacher = await signIn("teacher@jifunze.ac.ke");
  check("Demo teacher can sign in", teacher.res.status === 200 && Boolean(teacher.cookie), `HTTP ${teacher.res.status}`);
  if (teacher.cookie) {
    const rooms = await call("GET", "/teacher/classrooms", { cookie: teacher.cookie });
    check("Teacher sees their classrooms", rooms.status === 200, `HTTP ${rooms.status}`);
  }

  // 7. Admin and client address.
  const admin = await signIn("admin@jifunze.ac.ke");
  check("Demo admin can sign in", admin.res.status === 200 && Boolean(admin.cookie), `HTTP ${admin.res.status}`);
  if (!admin.cookie) return;
  const versions = await call("GET", "/admin/curriculum/versions", { cookie: admin.cookie });
  check("Admin can list curriculum versions", versions.status === 200, `HTTP ${versions.status}`);
  const diag = await call("GET", "/admin/diagnostics/request-ip", { cookie: admin.cookie });
  if (diag.status !== 200 || typeof diag.json?.ip !== "string") {
    fail("Request-IP diagnostic is available", `HTTP ${diag.status}`);
    return;
  }
  const { ip, trustProxy, forwardedFor } = diag.json;
  console.log(`      API sees client address ${ip} (TRUST_PROXY=${trustProxy}, x-forwarded-for: ${forwardedFor ?? "none"})`);
  if (expectIp) {
    check("API sees the real client address", ip.replace(/^::ffff:/, "") === expectIp, `expected ${expectIp}`);
  } else if (isPrivateAddress(ip)) {
    fail("API sees the real client address", "it is a private or loopback address: TRUST_PROXY is too low for this hosting layout");
  } else {
    warn("Client address not confirmed", "rerun with --expect-ip <your public address> (curl https://api.ipify.org); a wrong TRUST_PROXY can still show a proxy's public address");
  }
}

main()
  .catch((error) => {
    failures += 1;
    console.log(`FAIL  Unexpected error: ${error?.stack ?? error}`);
  })
  .finally(() => {
    console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
    process.exit(failures === 0 ? 0 : 1);
  });
