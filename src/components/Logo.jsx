// Monogram: a staggered "SB" (S raised, B lowered) in an elegant serif inside a fine antique-gold ring.
export function Monogram({ className = 'h-10 w-10', light = false }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="none" stroke="#a6803d" strokeWidth="1.6" />
      <circle cx="50" cy="50" r="41" fill="none" stroke="#a6803d" strokeWidth="0.6" />
      {/* Staggered letters: S sits high on the left, B low on the right. */}
      <g
        fontFamily="'Cormorant Garamond', Georgia, serif"
        fontStyle="italic"
        fontWeight="600"
        fontSize="42"
        fill={light ? '#f4ecdf' : '#5c1a2e'}
        textAnchor="middle"
      >
        <text x="39" y="52">S</text>
        <text x="61" y="72">B</text>
      </g>
    </svg>
  )
}

export default function Logo({ compact = false, light = false }) {
  return (
    <span className="flex items-center gap-2.5">
      <Monogram className="h-10 w-10 shrink-0" light={light} />
      {!compact && (
        <span className="leading-none">
          <span className={`block font-serif text-[1.45rem] font-semibold tracking-tight ${light ? 'text-white' : 'text-wine-900'}`}>Sai Beads</span>
          <span className="mt-0.5 block text-[0.58rem] font-medium uppercase tracking-[0.42em] text-gold">Corner</span>
        </span>
      )}
    </span>
  )
}
