// The assistant's face: a smiling woman with a headset and a microphone.
// On the round button at the bottom of the screen and at the top of the chat.
// The eyes blink now and then (not with prefers-reduced-motion).

export function AssistantFace({ className = "face" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill="#dbe8ff" />
      {/* hair, behind the face */}
      <path d="M14 36c-1-14 7-23 18-23s19 9 18 23c0 8-2 14-4 18H18c-2-4-4-10-4-18z" fill="#3b2a22" />
      {/* neck and shoulders */}
      <path d="M27 46h10v6H27z" fill="#efc4a3" />
      <path d="M12 64c2-9 10-13 20-13s18 4 20 13z" fill="#002855" />
      {/* face */}
      <ellipse cx="32" cy="35" rx="13" ry="14.5" fill="#f6d3b8" />
      {/* fringe */}
      <path d="M19 33c1-9 6-14 13-14 6 0 11 4 13 11-6 0-12-2-16-6-2 4-5 7-10 9z" fill="#3b2a22" />
      {/* eyes, cheeks, smile */}
      <g className="eyes" fill="#1f2937">
        <ellipse cx="26.5" cy="36" rx="1.8" ry="2.2" />
        <ellipse cx="37.5" cy="36" rx="1.8" ry="2.2" />
      </g>
      <circle cx="23.5" cy="41" r="2.4" fill="#f59e8b" opacity=".55" />
      <circle cx="40.5" cy="41" r="2.4" fill="#f59e8b" opacity=".55" />
      <path d="M27.5 42.5q4.5 4 9 0" fill="none" stroke="#9a3412" strokeWidth="1.8" strokeLinecap="round" />
      {/* headset: band, ear pieces, microphone */}
      <path d="M16 35a16 17 0 0 1 32 0" fill="none" stroke="#f97316" strokeWidth="3" strokeLinecap="round" />
      <rect x="13" y="32" width="6" height="10" rx="3" fill="#f97316" />
      <rect x="45" y="32" width="6" height="10" rx="3" fill="#f97316" />
      <path d="M16 41q0 7 9 6.5" fill="none" stroke="#f97316" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="26" cy="47.3" r="2.3" fill="#002855" />
    </svg>
  );
}
