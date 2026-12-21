interface ProgressBarProps {
  value: number;
  tone?: 'rose' | 'sage' | 'blue';
  label?: string;
}

export function ProgressBar({ value, tone = 'rose', label }: ProgressBarProps) {
  const safeValue = Math.min(100, Math.max(0, value));
  return (
    <div
      className={`progress-track progress-track--${tone}`}
      role="progressbar"
      aria-label={label ?? 'Progression'}
      aria-valuenow={safeValue}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span className="progress-fill" style={{ width: `${safeValue}%` }} />
    </div>
  );
}
