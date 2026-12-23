// The life of a request. Every change is timestamped, which is what makes the metrics honest.

export const STATES = ["submitted", "needs_info", "ready", "in_progress", "in_review", "done"];

const NEXT = {
  submitted: ["needs_info", "ready"],
  needs_info: ["ready"],
  ready: ["in_progress", "done"],
  in_progress: ["in_review", "ready", "done"],
  in_review: ["in_progress", "done"],
  done: [],
};

export const LABELS = {
  submitted: "Submitted",
  needs_info: "Needs info",
  ready: "Ready",
  in_progress: "In progress",
  in_review: "In review",
  done: "Done",
};

export function canMove(from, to) {
  return NEXT[from]?.includes(to) ?? false;
}

/** Returns a new request with the status changed and the change recorded. */
export function move(request, to, at) {
  if (!canMove(request.status, to)) {
    throw new Error(`Cannot move a request from "${request.status}" to "${to}"`);
  }
  return { ...request, status: to, history: [...request.history, { status: to, at }] };
}
