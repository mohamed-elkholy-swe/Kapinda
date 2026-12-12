export default function BrandMark({ className = 'brand-icon' }: { className?: string }) {
  return <span className={className} aria-hidden="true"><svg
    width="48"
    height="40"
    viewBox="0 0 64 48"
    fill="none"
    stroke="currentColor"
    strokeWidth="3.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  ><circle cx="14" cy="36" r="8" /><circle cx="51" cy="36" r="8" /><path d="M14 36h21c6 0 9-4 9-9L38 9h-8 M35 9h8 M36 17H22l-7 11h21 M7 17h17v9H7Z M5 12h17 M49 28l-5-13 M11 32l4-7 M31 5h7" /></svg></span>;
}
