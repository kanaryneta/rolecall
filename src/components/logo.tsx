// The site's logo: a briefcase with a star ("the dream job"). The same drawing
// as scripts/app-icon.svg (the browser tab and phone icons), with round corners.
// Decorative: the title next to it already says the name.
export function Logo({ className = "logo" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx="22" fill="#002855" />
      <path d="M38 36v-6a5 5 0 0 1 5-5h14a5 5 0 0 1 5 5v6" fill="none" stroke="#fff" strokeWidth="6" />
      <rect x="18" y="36" width="64" height="44" rx="8" fill="#fff" />
      <path d="M50 45 53.5 54.5 63.5 54.8 55.6 61 58.5 70.6 50 65 41.5 70.6 44.4 61 36.5 54.8 46.5 54.5Z" fill="#f59e0b" />
    </svg>
  );
}
