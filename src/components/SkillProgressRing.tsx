import { SKILL_COLORS, type SkillColorToken } from '../types/cadence';

interface SkillProgressRingProps {
  percentage: number;
  colorToken: SkillColorToken;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}

export function SkillProgressRing({
  percentage,
  colorToken,
  size = 92,
  strokeWidth = 7,
  label,
  sublabel,
}: SkillProgressRingProps) {
  const clamped = Math.min(100, Math.max(0, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color = SKILL_COLORS[colorToken] ?? SKILL_COLORS.terracotta;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EFEAE1"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color.stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-sm font-semibold text-[#1C1917] tabular-nums leading-none">
          {label ?? `${Math.round(clamped)}%`}
        </span>
        {sublabel && (
          <span className="text-[10px] text-[#8A8277] mt-1 leading-none">{sublabel}</span>
        )}
      </div>
    </div>
  );
}
