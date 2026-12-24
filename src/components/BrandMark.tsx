export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="#0F766E" />
      <path
        d="M8.5 19.5L13 14.5L17 17.5L23.5 10.5"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.5" cy="10.5" r="2.2" fill="#FFFFFF" />
      <path
        d="M9 22.5H23"
        stroke="#99F6E4"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
