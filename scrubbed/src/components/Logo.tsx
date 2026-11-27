export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#0F172A" />
      <rect x="6" y="8" width="20" height="4" rx="1.5" fill="#FAF9F6" />
      <rect x="6" y="14" width="13" height="4" rx="1.5" fill="#0284C7" />
      <rect x="6" y="20" width="16" height="4" rx="1.5" fill="#FAF9F6" fillOpacity="0.45" />
      <circle cx="24" cy="22" r="2.5" fill="#10B981" />
    </svg>
  );
}
