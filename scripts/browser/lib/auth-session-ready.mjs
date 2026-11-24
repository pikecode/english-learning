import assert from 'node:assert/strict';

// A long browser suite can exhaust the real, shared get-session limit through
// guest-page reloads. Pace the authenticated test before navigation, without
// weakening server limits or retrying failed application assertions.
export async function waitForAuthenticatedSession(request, base, account) {
  const deadline = Date.now() + 90000;
  for (;;) {
    const response = await request.get(`${base}/api/auth/get-session`);
    if (response.status() !== 429) {
      assert.ok(response.ok(), `Session preflight returned HTTP ${response.status()}`);
      assert.equal((await response.json())?.user?.id, account, 'Test account session must be available before navigation');
      return;
    }
    assert.ok(Date.now() < deadline, 'Session rate limit did not recover within 90 seconds');
    const headers = response.headers();
    const retryAfter = Number(headers['retry-after'] ?? headers['x-retry-after']);
    const delay = Math.min(30000, Math.max(1000, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 15000), deadline - Date.now());
    console.log(`Session preflight received HTTP 429; waiting ${Math.ceil(delay / 1000)}s for the existing limit to recover.`);
    await new Promise(resolve => setTimeout(resolve, delay));
  }
}
