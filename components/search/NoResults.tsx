/**
 * The real no-results screen (capture §4.4, D27): a spotlight illustration,
 * "Try searching for a similar word", and an Import photos button (not built).
 */
export function NoResults() {
  return (
    <div className="flex flex-col items-center px-[32px] pt-[140px] text-center" data-testid="no-results">
      <svg width="120" height="160" viewBox="0 0 120 160" aria-hidden="true">
        <path d="M44 14 L20 16" stroke="var(--badge-lamp)" strokeWidth="5" strokeLinecap="round" />
        <circle cx="60" cy="20" r="19" fill="var(--surface)" stroke="var(--text-secondary)" strokeWidth="2" />
        <path d="M50 34 L22 140 H98 L70 34 Z" fill="var(--lamp-cone)" />
        <ellipse cx="60" cy="142" rx="40" ry="7" fill="var(--badge-lamp)" />
        <ellipse cx="60" cy="146" rx="38" ry="6" fill="var(--text-primary)" />
      </svg>
      <h2 className="mt-[36px] text-[24px] leading-[30px] text-text-primary">Try searching for a similar word</h2>
      <p className="mt-[10px] text-[17px] leading-[23px] text-text-primary">You can add missing photos from other places like Facebook, Canon, your computer and more</p>
      <span data-inert className="mt-[24px] rounded-full bg-primary px-[28px] py-[14px] text-[17px] text-on-primary">
        Import photos
      </span>
    </div>
  );
}
