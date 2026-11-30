/** App illustrations in the Netcompany greens with white details. */
const DARK = '#164844';
const MID = '#2F7A72';

type IconProps = { size?: number };

/** Document, calculator and money bag. */
export function BudgetPlanIcon({ size = 64 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect x="14" y="4" width="34" height="42" rx="4" fill={MID} />
      <text x="21" y="19" fill="#fff" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="Inter, sans-serif">$</text>
      <path d="M27 15h15M27 22h15M21 29h21" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="5" y="30" width="23" height="30" rx="3.5" fill={DARK} stroke="#fff" strokeWidth="2" />
      <rect x="9.5" y="34.5" width="14" height="6" rx="1.2" fill="#fff" />
      <text x="16.5" y="55" fill="#fff" fontSize="12" fontWeight="700" textAnchor="middle" fontFamily="Inter, sans-serif">%</text>
      <rect x="41" y="23" width="13" height="7" rx="2" fill={DARK} stroke="#fff" strokeWidth="2" />
      <path d="M41 30c-10 6-11 30 6 30h3c17 0 16-24 6-30z" fill={DARK} stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="48.5" cy="46" r="7.5" fill="#fff" />
      <text x="48.5" y="50" fill={DARK} fontSize="11" fontWeight="800" textAnchor="middle" fontFamily="Inter, sans-serif">$</text>
    </svg>
  );
}

/** Hanging "EVENT" sign. */
export function EventOperationIcon({ size = 64 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d="M32 7 12 22M32 7l20 15" stroke={DARK} strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <circle cx="32" cy="7" r="3.5" fill={MID} />
      <rect x="3" y="20" width="58" height="36" rx="4.5" fill={DARK} />
      <rect x="8" y="25" width="48" height="26" rx="2.5" fill={MID} />
      <text x="32" y="43" fill="#fff" fontSize="12.5" fontWeight="800" letterSpacing="0.5" textAnchor="middle" fontFamily="Inter, sans-serif">EVENT</text>
    </svg>
  );
}

/** Receipt with an arrow going up. */
export function ExpenseTrackingIcon({ size = 64 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path
        d="M8 9h32v49l-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3z"
        fill={DARK}
        strokeLinejoin="round"
      />
      <circle cx="16.5" cy="18.5" r="5.5" fill="#fff" />
      <text x="16.5" y="22.3" fill={DARK} fontSize="10" fontWeight="800" textAnchor="middle" fontFamily="Inter, sans-serif">$</text>
      <path d="M25 16h9M25 21h7M13 30h22M13 36h22M13 42h22M13 48h15" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M36 21c10 0 16-4 18-13" stroke={MID} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M47 9.5 55 2l4 10z" fill={MID} stroke={MID} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** Shield with a check. */
export function SystemConfigIcon({ size = 64 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d="M32 4 54 12v18c0 15-10 25-22 30C20 55 10 45 10 30V12z" fill={DARK} />
      <path d="M32 10 48 16v14c0 11-7 19-16 23z" fill={MID} />
      <path d="m22 32 7 7 14-15" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
