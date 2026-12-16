import type { ReputationTier } from '../types/meritgate';

export const TIER_LABELS: Record<ReputationTier, string> = {
  Gold: 'Oro',
  Silver: 'Plata',
  New: 'Nuevo',
  Restricted: 'Restringido',
};

const TIER_STYLES: Record<ReputationTier, string> = {
  Gold: 'bg-[#FBF3DF] text-[#7A5410] border-[#D9BE7B]',
  Silver: 'bg-[#EEF1F5] text-[#334150] border-[#BFCAD6]',
  New: 'bg-[#E8F3EE] text-[#1C5542] border-[#A7CFC0]',
  Restricted: 'bg-[#FBEAEA] text-[#8A2222] border-[#DFB0B0]',
};

interface TierBadgeProps {
  tier: ReputationTier;
  size?: 'sm' | 'md';
}

export function TierBadge({ tier, size = 'sm' }: TierBadgeProps) {
  const padding = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2 py-0.5 text-[11px]';
  return (
    <span
      className={`inline-flex items-center gap-1.5 border font-mono uppercase tracking-[0.08em] font-medium ${padding} ${TIER_STYLES[tier]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          tier === 'Gold'
            ? 'bg-[#B37D1B]'
            : tier === 'Silver'
              ? 'bg-[#566779]'
              : tier === 'New'
                ? 'bg-[#2A7A5E]'
                : 'bg-[#B33030]'
        }`}
      />
      {TIER_LABELS[tier]}
    </span>
  );
}
