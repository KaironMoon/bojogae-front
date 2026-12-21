/* eslint-disable react/prop-types */
export default function GooglePlayIcon({ size = 18, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
      style={{ display: "block", flexShrink: 0 }}
    >
      <path
        d="M3.609 1.814L13.792 12 3.61 22.186a1.987 1.987 0 0 1-.61-1.454V3.268c0-.558.227-1.08.609-1.454z"
        fill="#32BBFF"
      />
      <path
        d="M17.209 8.584L13.792 12l3.417 3.416 3.854-2.192c.869-.494.869-1.954 0-2.448l-3.854-2.192z"
        fill="#FFCB00"
      />
      <path
        d="M17.209 15.416L13.792 12 3.609 22.186c.42.416 1.076.506 1.674.166l11.926-6.936z"
        fill="#F44336"
      />
      <path
        d="M17.209 8.584L5.283 1.648c-.598-.34-1.254-.25-1.674.166L13.792 12l3.417-3.416z"
        fill="#00E676"
      />
    </svg>
  );
}
