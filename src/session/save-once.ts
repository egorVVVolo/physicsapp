/** One step of a retryable finish. Retain the successful value (e.g. first-time
 * credit), share pending writes, and allow another attempt only on failure. */
export function saveOnce<T, Args extends unknown[]>(write: (...args: Args) => Promise<T>) {
  let pending: Promise<T> | undefined;
  return (...args: Args): Promise<T> => pending ??= Promise.resolve().then(() => write(...args)).catch(error => {
    pending = undefined;
    throw error;
  });
}
