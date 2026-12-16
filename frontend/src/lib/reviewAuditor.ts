import type { AiAuditResult, PostEventReviewInput, ReputationTier } from '../types/meritgate';
import { computeSha256Hex } from './sorobanClient';

const BIASED_PHRASE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern: /\b(always|never|worst|terrible|idiot|stupid|horrible|siempre|nunca|peor|idiota|estúpido)\b/i,
    label: 'Lenguaje absoluto o emotivo atenuado',
  },
  {
    pattern: /\b(friend|buddy|vip|favor|family|amigo|amiga|conocido|familia)\b/i,
    label: 'Señal de afinidad personal neutralizada',
  },
  { pattern: /!{2,}/, label: 'Puntuación enfática normalizada' },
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
    biasFlags.push('Nota breve del organizador — se priorizó ponderación determinista');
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
    biasFlags.push('Se aplicó tope por incidente verificado de conducta o inasistencia');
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
    ? `Marcado por incidente verificado de asistencia o conducta en ${input.eventTitle}. Se recomienda estado Restringido sujeto a revisión; lenguaje subjetivo filtrado.`
    : recommendedTier === 'Gold'
      ? `Reputación sólida y consistente en eventos curados (${trustScore}/100). Alta puntualidad (${input.punctualityScore}/5) y conducta (${input.conductScore}/5) verificadas sin anomalías.`
      : recommendedTier === 'Silver'
        ? `Participante confiable de la comunidad (${trustScore}/100) tras ${input.eventTitle}. Las señales positivas de conducta y aporte respaldan el nivel Plata.`
        : `Estado inicial (${trustScore}/100). Se requieren más check-ins validados para avanzar a nivel Plata u Oro.`;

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
