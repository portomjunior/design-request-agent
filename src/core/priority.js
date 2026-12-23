// Priority = impact x urgency. Simple on purpose: everyone can read why a request is P1.

import { daysBetween } from "./brief.js";

/**
 * @param {Record<string, string>} brief  needs `deadline` (YYYY-MM-DD) and optionally `impact`
 *                                        ("revenue" | "customers" | "internal")
 * @param {object} config
 * @param {{ today: string }} options
 * @returns {{ level: "P1" | "P2" | "P3", score: number, reasons: string[] }}
 */
export function prioritize(brief, config, { today }) {
  const weights = config.priority?.impact ?? { revenue: 3, customers: 2, internal: 1 };
  const impactKey = weights[brief.impact] ? brief.impact : "internal";
  const impact = weights[impactKey];

  const days = brief.deadline ? daysBetween(today, brief.deadline) : Infinity;
  const urgentWithin = config.priority?.urgentWithinDays ?? 3;
  const soonWithin = config.priority?.soonWithinDays ?? 10;
  const urgency = days <= urgentWithin ? 3 : days <= soonWithin ? 2 : 1;

  const score = impact * urgency;
  const level = score >= 6 ? "P1" : score >= 3 ? "P2" : "P3";
  const when = Number.isFinite(days) ? `due in ${days} day${days === 1 ? "" : "s"}` : "no deadline";
  return { level, score, reasons: [`impact: ${impactKey}`, when] };
}
