interface BrandLogoProps {
  size?: number
}

export function BrandLogo({ size = 28 }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <rect width="64" height="64" rx="16" fill="#0F2147" />
      <path
        d="M18 22C18 18.6863 20.6863 16 24 16H35C36.6569 16 38 17.3431 38 19V25H26C24.8954 25 24 25.8954 24 27V37C24 38.1046 24.8954 39 26 39H38V45C38 46.6569 36.6569 48 35 48H24C20.6863 48 18 45.3137 18 42V22Z"
        fill="#60A5FA"
      />
      <rect x="31" y="25" width="16" height="14" rx="5" fill="#14B8A6" />
      <circle cx="43" cy="21" r="4" fill="#5EEAD4" />
    </svg>
  )
}
