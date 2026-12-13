import { APP_NAME } from '@/config/brand';

export function CastwaveLogo({
  size = 32,
  showWordmark = true,
  variant = 'horizontal',
  className = '',
}: {
  size?: number;
  showWordmark?: boolean;
  variant?: 'horizontal' | 'stacked';
  className?: string;
}) {
  if (variant === 'stacked') {
    const height = Math.round(size * (618 / 640));
    return (
      <span className={`inline-flex items-center justify-center ${className}`}>
        <img
          src="/castwave-logo.png"
          alt={`${APP_NAME} Live`}
          width={size}
          height={height}
          className="h-auto w-auto object-contain select-none"
          style={{ width: size, height }}
        />
      </span>
    );
  }

  const markWidth = Math.round(size * (512 / 455));

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <img
        src="/castwave-mark.png"
        alt={showWordmark ? '' : `${APP_NAME} logo`}
        aria-hidden={showWordmark ? true : undefined}
        width={markWidth}
        height={size}
        className="shrink-0 object-contain select-none"
        style={{ width: markWidth, height: size }}
      />
      {showWordmark && (
        <span className="heading-display text-base font-medium tracking-[0.14em]">
          {APP_NAME}
        </span>
      )}
    </span>
  );
}
