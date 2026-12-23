// The numbers a design lead can bring to a leadership meeting.

export function median(values) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

const DAY = 86400000;
const firstAt = (req, status) => req.history.find((h) => h.status === status)?.at;

/** Days from the moment a request was submitted to the moment it was done. */
export function requestToDoneDays(req) {
  const done = firstAt(req, "done");
  if (!done) return null;
  return (new Date(done) - new Date(req.createdAt)) / DAY;
}

/**
 * @param {Array} requests
 * @param {{ from?: string, to?: string }} [range]  ISO timestamps, filters on submission time
 */
export function summarize(requests, { from, to } = {}) {
  const inRange = requests.filter(
    (r) => (!from || r.createdAt >= from) && (!to || r.createdAt <= to)
  );
  const done = inRange.filter((r) => r.status === "done");
  const stopped = inRange.filter((r) => r.history.some((h) => h.status === "needs_info"));
  const med = median(done.map(requestToDoneDays));
  return {
    requests: inRange.length,
    done: done.length,
    completionRate: inRange.length ? round(done.length / inRange.length) : null,
    medianDaysToDone: med == null ? null : round(med, 1),
    completeOnFirstTry: inRange.length ? round(1 - stopped.length / inRange.length) : null,
    incompleteBriefsStopped: stopped.length,
  };
}

function round(n, digits = 2) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}
