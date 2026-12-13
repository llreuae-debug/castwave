import { APP_NAME } from '@/config/brand';

export function CastwaveLogo({
  size = 32,
  showWordmark = true,
  className = '',
}: {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      {/* Custom continuous-line monoline copper broadcast wave mark */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cw-copper-stroke" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8E5D3D" />
            <stop offset="45%" stopColor="#E9C2A0" />
            <stop offset="100%" stopColor="#B97F58" />
          </linearGradient>
        </defs>
        <path
          d="M10 26C6.5 22.5 6.5 16.5 10 13C13.5 9.5 19.5 9.5 23 13C26.5 16.5 26.5 22.5 23 26L20 29L17 26C14.8 23.8 14.8 20.2 17 18C19.2 15.8 22.8 15.8 25 18L31 24C34 21 34 15.5 31 12.5"
          stroke="url(#cw-copper-stroke)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="20" r="2.2" fill="url(#cw-copper-stroke)" />
      </svg>
      {showWordmark && (
        <span className="heading-display text-base font-normal tracking-[0.18em]">
          {APP_NAME}
        </span>
      )}
    </span>
  );
}
