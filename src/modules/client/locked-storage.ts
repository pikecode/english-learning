/**
 * Run a synchronous or asynchronous storage critical section under a Web Lock
 * scoped to a specific domain and learner identity, with a bounded timeout and
 * abort support. Falls back cleanly when navigator.locks is unavailable.
 */
export async function runWithOwnerLock<T>(
  lockName: string,
  operation: () => T | Promise<T>,
  options: { timeoutMs?: number; controller?: AbortController } = {},
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 5000;
  const controller = options.controller ?? new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    if (typeof navigator !== "undefined" && navigator.locks) {
      return await navigator.locks.request(
        lockName,
        { signal: controller.signal },
        () => operation(),
      );
    }
    return await operation();
  } finally {
    clearTimeout(timer);
  }
}
