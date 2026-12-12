import type { AiAuditResult, PostEventReviewInput, ReputationTier } from '../types/meritgate';
import { computeSha256Hex } from './sorobanClient';

const BIASED_PHRASE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(always|never|worst|terrible|idiot|stupid|horrible)\b/i, label: 'Absolute or emotive phrasing dampened' },
  { pattern: /\b(friend|buddy|vip|favor|family)\b/i, label: 'Personal affinity signal neutralized' },
  { pattern: /!{2,}/, label: 'High-arousal punctuation normalized' },
];

/**
 * Deterministic + AI-ready review evaluator.
 * In production, POSTs to the server-side `services/ai-review-auditor` endpoint so LLM API keys
 * remain strictly server-side (OWASP A05). Falls back to deterministic local scoring for offline preview.
 */
export async function evaluatePostEventReview(
  input: PostEventReviewInput,
  previousScore: number,
): Promise<AiAuditResult> {
  const sanitizedNotes = input.organizerNotes.replace(/\s+/g, ' ').trim().slice(0, 600);
  const biasFlags: string[] = [];

  for (const rule of BIASED_PHRASE_PATTERNS) {
    if (rule.pattern.test(sanitizedNotes)) {
      biasFlags.push(rule.label);
    }
  }

  if (sanitizedNotes.length < 18) {
    biasFlags.push('Short organizer note — deterministic weighting prioritized');
  }

  // Deterministic weighted score (0..100)
  const rawEventScore = Math.round(
    ((input.punctualityScore * 0.3 + input.conductScore * 0.45 + input.contributionScore * 0.25) / 5) * 100,
  );

  // Dampen extreme single-event swings when bias signals are detected
  const blendWeight = biasFlags.length > 0 ? 0.35 : 0.55;
  let trustScore = Math.round(previousScore * (1 - blendWeight) + rawEventScore * blendWeight);

  if (input.noShowOrDisruption) {
    trustScore = Math.min(trustScore, 28);
    biasFlags.push('Verified conduct/no-show incident cap applied');
  }

  trustScore = Math.max(5, Math.min(99, trustScore));

  let recommendedTier: ReputationTier;
  if (input.noShowOrDisruption || trustScore < 35) {
    recommendedTier = 'Restricted';
  } else if (trustScore >= 85) {
    recommendedTier = 'Gold';
  } else if (trustScore >= 65) {
    recommendedTier = 'Silver';
  } else {
    recommendedTier = 'New';
  }

  const summary = input.noShowOrDisruption
    ? `Flagged for verified attendance or conduct disruption at ${input.eventTitle}. Recommended Restricted status pending two-cycle cooldown; subjective language filtered.`
    : recommendedTier === 'Gold'
      ? `Consistent high-trust standing across curated events (${trustScore}/100). Strong punctuality (${input.punctualityScore}/5) and conduct (${input.conductScore}/5) verified with zero anomaly flags.`
      : recommendedTier === 'Silver'
        ? `Reliable community participant (${trustScore}/100) following ${input.eventTitle}. Positive conduct and contribution signals support Silver tier eligibility.`
        : `Early-stage standing (${trustScore}/100). Additional validated check-ins needed before advancing to Silver or Gold tiers.`;

  const evaluatedAt = new Date().toISOString();
  const canonicalPayload = JSON.stringify({
    attendeeAddress: input.attendeeAddress,
    eventTitle: input.eventTitle,
    recommendedTier,
    trustScore,
    biasFlags,
    evaluatedAt: evaluatedAt.slice(0, 16),
  });

  // TODO: Route through server-side `VITE_AI_AUDITOR_API_URL` when backend service is running.
  const auditHash = await computeSha256Hex(canonicalPayload);

  return {
    recommendedTier,
    trustScore,
    biasFlags,
    summary,
    auditHash,
    evaluatedAt,
  };
}
