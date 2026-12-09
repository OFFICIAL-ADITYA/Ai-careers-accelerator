import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import autocannon from 'autocannon';

const __dirname = dirname(fileURLToPath(import.meta.url));
const e2eServerPath = resolve(__dirname, '../helpers/e2eServer.mjs');

function startServerProcess(port) {
  return new Promise((resolveReady, rejectReady) => {
    const child = spawn(process.execPath, [e2eServerPath], {
      env: { ...process.env, E2E_PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const timer = setTimeout(() => {
      child.kill();
      rejectReady(new Error('Timed out waiting for benchmark server startup'));
    }, 60000);

    let out = '';
    child.stdout.on('data', (chunk) => {
      out += chunk.toString('utf8');
      if (out.includes('E2E_BACKEND_READY')) {
        clearTimeout(timer);
        resolveReady(child);
      }
    });
    child.stderr.on('data', (chunk) => {
      out += chunk.toString('utf8');
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      rejectReady(new Error(`Benchmark server exited early (${code}): ${out}`));
    });
  });
}

async function runBench({
  baseUrl,
  path,
  headers,
  connections = 10,
  overallRate = 50,
  duration = 5,
}) {
  const result = await autocannon({
    url: `${baseUrl}${path}`,
    connections,
    overallRate,
    duration,
    headers,
  });

  return {
    path,
    connections,
    overallRate,
    durationSec: duration,
    totalRequests: result.requests.total,
    reqPerSec: result.requests.average,
    errors: result.errors,
    non2xx: result.non2xx,
    p50Ms: result.latency.p50,
    p90Ms: result.latency.p90,
    p95EstMs: Number(
      (result.latency.p90 + ((result.latency.p97_5 - result.latency.p90) * 5) / 7.5).toFixed(1)
    ),
    p97_5Ms: result.latency.p97_5,
    p99Ms: result.latency.p99,
  };
}

async function main() {
  const port = 5066;
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProc = await startServerProcess(port);

  try {
    const email = 'perf.bench@example.com';
    const password = 'PerfStrongPassword!99';

    await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        fullName: 'Perf User',
        careerProfileType: 'student',
      }),
    });

    const tokenRes = await fetch(`${baseUrl}/_e2e/token?email=${encodeURIComponent(email)}`);
    const { token } = await tokenRes.json();

    await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const loginJson = await loginRes.json();
    const authHeaders = { Authorization: `Bearer ${loginJson.data.accessToken}` };

    // Complete onboarding + 1 assessment so CareerScore exists (steady-state user read workload)
    const rolesRes = await fetch(`${baseUrl}/api/v1/skills/roles`, { headers: authHeaders });
    const rolesJson = await rolesRes.json();
    const roleId = rolesJson.data?.roles?.[0]?._id || rolesJson.data?.roles?.[0]?.id;
    if (roleId) {
      await fetch(`${baseUrl}/api/v1/users/me/onboarding`, {
        method: 'PUT',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          careerProfileType: 'student',
          primaryTargetRoleId: roleId,
          experienceLevel: 'fresher',
          preferredWorkModes: ['remote'],
          preferredLocations: ['Remote'],
          weeklyLearningHours: 10,
          aiPersonalizationConsent: true,
        }),
      });
    }

    const assessListRes = await fetch(`${baseUrl}/api/v1/assessments`, { headers: authHeaders });
    const assessList = await assessListRes.json();
    const firstAssessId = assessList.data?.assessments?.[0]?.id;
    if (firstAssessId) {
      const startRes = await fetch(`${baseUrl}/api/v1/assessments/${firstAssessId}/start`, {
        method: 'POST',
        headers: authHeaders,
      });
      const startJson = await startRes.json();
      const answers = (startJson.data?.questions || []).map((q) => ({
        questionId: q.questionId,
        selectedOptionIndex: 0,
      }));
      await fetch(`${baseUrl}/api/v1/assessments/attempts/${startJson.data?.attemptId}/submit`, {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
    }
    await fetch(`${baseUrl}/api/v1/career-readiness/recalculate`, {
      method: 'POST',
      headers: authHeaders,
    });

    // Warmup
    await fetch(`${baseUrl}/api/v1/users/me/dashboard`, { headers: authHeaders });

    const results = [
      await runBench({ baseUrl, path: '/api/v1/health', connections: 50, overallRate: 50 }),
      await runBench({ baseUrl, path: '/api/v1/jobs', headers: authHeaders }),
      await runBench({ baseUrl, path: '/api/v1/career-readiness', headers: authHeaders }),
      await runBench({ baseUrl, path: '/api/v1/users/me/dashboard', headers: authHeaders }),
    ];

    process.stdout.write(`${JSON.stringify({ results }, null, 2)}\n`);
    const failed = results.some((r) => r.errors > 0 || r.non2xx > 0 || r.p95EstMs > 300);
    process.exitCode = failed ? 1 : 0;
  } finally {
    serverProc.kill();
  }
}

main().catch((err) => {
  process.stderr.write(`${err?.stack || err}\n`);
  process.exit(1);
});
