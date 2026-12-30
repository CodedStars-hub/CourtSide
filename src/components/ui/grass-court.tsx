/**
 * The start page picture: a grass court from above, with the ball on your side of the net.
 * Light comes from the top left, so shadows fall to the bottom right.
 */
export function GrassCourt({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id="ball-light" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#eefb86" />
          <stop offset="0.6" stopColor="#d9ef45" />
          <stop offset="1" stopColor="#a9bf22" />
        </radialGradient>
        <pattern id="net" width="9" height="9" patternUnits="userSpaceOnUse">
          <path d="M0 0H9M0 0V9" stroke="#fff" strokeOpacity="0.45" />
        </pattern>
      </defs>

      <rect width="640" height="900" fill="#174a38" />
      <g transform="rotate(-9 320 450)">
        {/* The mown stripes of a grass court. */}
        <rect x="70" y="-200" width="500" height="1300" fill="#1f5f48" />
        {[0, 2, 4].map((stripe) => (
          <rect
            key={stripe}
            x={70 + stripe * 100}
            y="-200"
            width="100"
            height="1300"
            fill="#246a51"
          />
        ))}
        <g fill="none" stroke="#fff" strokeWidth="5">
          <path d="M70 -200V1100M570 -200V1100" />
          <path d="M132 -200V1100M508 -200V1100" />
          <path d="M132 640H508M320 270V640" />
          <path d="M132 -100H508M320 -100V270" />
        </g>

        {/* The net, seen from above, and its shadow. */}
        <path d="M30 276H620L636 306H46Z" fill="#0c2a20" fillOpacity="0.45" />
        <rect x="30" y="258" width="580" height="18" fill="url(#net)" />
        <rect x="30" y="252" width="580" height="8" fill="#fff" />
        <circle cx="30" cy="260" r="8" fill="#0c2a20" />
        <circle cx="610" cy="260" r="8" fill="#0c2a20" />
      </g>

      {/* The way the ball came: over the net, to you. */}
      <path
        d="M470 60C430 210 330 330 236 432"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.5"
        strokeWidth="2.5"
        strokeDasharray="2 11"
        strokeLinecap="round"
      />
      <ellipse cx="238" cy="492" rx="36" ry="25" fill="#0c2a20" fillOpacity="0.5" />
      <circle cx="212" cy="456" r="34" fill="url(#ball-light)" />
      <path
        d="M186 435C205 443 212 466 202 488M221 423C221 441 231 452 245 452"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.85"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
