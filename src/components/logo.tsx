// The site's logo: a briefcase (the job) with two ringing arcs (the
// recruiter's call), for the name RoleCall. The same drawing as
// scripts/app-icon.svg (the browser tab and phone icons), with round corners.
// Decorative: the title next to it already says the name.
export function Logo({ className = "logo" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx="22" fill="#002855" />
      <rect x="30" y="31.67" width="20" height="13.33" rx="4.17" fill="none" stroke="#fff" strokeWidth="5" />
      <rect x="13.33" y="40.83" width="53.33" height="40" rx="7.5" fill="#fff" />
      <rect x="13.33" y="56.67" width="53.33" height="4.17" fill="#002855" />
      <rect x="35.83" y="53.33" width="8.33" height="10.83" rx="1.67" fill="#6aa8ff" />
      <path
        d="M70 29.17A11.67 11.67 0 0 1 78.33 40.83M73.33 19.17A21.67 21.67 0 0 1 86.67 40.83"
        fill="none"
        stroke="#6aa8ff"
        strokeWidth="3.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
