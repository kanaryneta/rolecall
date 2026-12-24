// The interviewer in a practice interview: a man with glasses and a buttoned
// shirt. Drawn like the assistant (assistant-face.tsx), but without the orange
// headset and on a warm background, so nobody takes one for the other.

export function InterviewerFace({ className = "face" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill="#fdebd3" />
      {/* neck, shirt, collar, buttons */}
      <path d="M27 45h10v9H27z" fill="#dfae89" />
      <path d="M11 64c2-9 10-13 21-13s19 4 21 13z" fill="#3f6b8f" />
      <path d="m26 50 6 6 6-6 3 2-6 8-3-4-3 4-6-8z" fill="#fff" />
      <circle cx="32" cy="62" r="1" fill="#fff" />
      {/* ears and face */}
      <circle cx="19" cy="35" r="3" fill="#ecc09d" />
      <circle cx="45" cy="35" r="3" fill="#ecc09d" />
      <path d="M19 31c0-9 5-14 13-14s13 5 13 14v5c0 8-6 13.5-13 13.500S19 44 19 36z" fill="#f1c9a7" />
      {/* short hair, combed to the side */}
      <path d="M18 32c-2-12 5-19 15-19 9 0 15 7 13 19-1-5-3-8-5-9-6 1-13 0-17-3-2 3-5 6-6 12z" fill="#5b5f68" />
      {/* eyes behind the glasses */}
      <g className="eyes" fill="#1f2937">
        <ellipse cx="26" cy="34.5" rx="1.7" ry="2" />
        <ellipse cx="38" cy="34.5" rx="1.7" ry="2" />
      </g>
      <g fill="none" stroke="#1f2937" strokeWidth="1.7" strokeLinecap="round">
        <rect x="21" y="30" width="10" height="9" rx="3.5" />
        <rect x="33" y="30" width="10" height="9" rx="3.5" />
        <path d="M31 33.500q1-.8 2 0M21 33l-2-.6M43 33l2-.6" />
      </g>
      {/* a small smile */}
      <path d="M28.5 43.500q3.5 2 7 0" fill="none" stroke="#8a4b2a" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
