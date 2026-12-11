const POSTER_THEMES = {
  movies: {
    bg: 'bg-[#1c1917]',
    accent: '#e85d04',
    secondary: '#f59e0b',
    label: 'CINEMA SCREENING',
  },
  concert: {
    bg: 'bg-[#18181b]',
    accent: '#e85d04',
    secondary: '#fb923c',
    label: 'LIVE MUSIC',
  },
  comedy: {
    bg: 'bg-[#451a03]',
    accent: '#f59e0b',
    secondary: '#fed7aa',
    label: 'STANDUP COMEDY',
  },
  theatre: {
    bg: 'bg-[#4c0519]',
    accent: '#fb7185',
    secondary: '#fef2f2',
    label: 'STAGE & THEATRE',
  },
  sports: {
    bg: 'bg-[#064e3b]',
    accent: '#34d399',
    secondary: '#ecfdf5',
    label: 'STADIUM SPORTS',
  },
  conference: {
    bg: 'bg-[#0f172a]',
    accent: '#38bdf8',
    secondary: '#e0f2fe',
    label: 'SUMMIT & FORUM',
  },
  workshop: {
    bg: 'bg-[#3f2e18]',
    accent: '#fbbf24',
    secondary: '#fef3c7',
    label: 'HANDS-ON STUDIO',
  },
};

function CategorySvg({ category, accent, secondary }) {
  switch (category) {
    case 'movies':
      return (
        <svg viewBox="0 0 240 140" className="h-full w-full" aria-hidden="true">
          <polygon points="35,20 220,5 220,135 35,115" fill={accent} opacity="0.22" />
          <circle cx="52" cy="70" r="28" fill="none" stroke={secondary} strokeWidth="3" />
          <circle cx="52" cy="70" r="8" fill={accent} />
          <circle cx="52" cy="50" r="4" fill={secondary} />
          <circle cx="52" cy="90" r="4" fill={secondary} />
          <circle cx="32" cy="70" r="4" fill={secondary} />
          <circle cx="72" cy="70" r="4" fill={secondary} />
          <rect x="112" y="34" width="94" height="72" rx="4" fill="none" stroke={secondary} strokeWidth="2" />
          <polygon points="150,55 150,85 176,70" fill={accent} />
        </svg>
      );
    case 'concert':
      return (
        <svg viewBox="0 0 240 140" className="h-full w-full" aria-hidden="true">
          <circle cx="120" cy="70" r="54" fill="none" stroke={accent} strokeWidth="2" opacity="0.5" />
          <circle cx="120" cy="70" r="38" fill="none" stroke={secondary} strokeWidth="2" opacity="0.7" />
          <circle cx="120" cy="70" r="20" fill={accent} opacity="0.85" />
          <rect x="44" y="54" width="6" height="32" rx="3" fill={secondary} />
          <rect x="56" y="40" width="6" height="60" rx="3" fill={accent} />
          <rect x="68" y="48" width="6" height="44" rx="3" fill={secondary} />
          <rect x="166" y="48" width="6" height="44" rx="3" fill={secondary} />
          <rect x="178" y="36" width="6" height="68" rx="3" fill={accent} />
          <rect x="190" y="54" width="6" height="32" rx="3" fill={secondary} />
        </svg>
      );
    case 'comedy':
      return (
        <svg viewBox="0 0 240 140" className="h-full w-full" aria-hidden="true">
          <polygon points="120,6 55,134 185,134" fill={accent} opacity="0.24" />
          <rect x="108" y="34" width="24" height="38" rx="12" fill="none" stroke={secondary} strokeWidth="3" />
          <line x1="108" y1="48" x2="132" y2="48" stroke={accent} strokeWidth="2" />
          <line x1="108" y1="56" x2="132" y2="56" stroke={accent} strokeWidth="2" />
          <path d="M98,62 A22,22 0 0,0 142,62" fill="none" stroke={secondary} strokeWidth="2.5" />
          <line x1="120" y1="84" x2="120" y2="112" stroke={secondary} strokeWidth="3" />
          <line x1="100" y1="112" x2="140" y2="112" stroke={accent} strokeWidth="3" />
        </svg>
      );
    case 'theatre':
      return (
        <svg viewBox="0 0 240 140" className="h-full w-full" aria-hidden="true">
          <path d="M25,130 L25,45 Q120,0 215,45 L215,130" fill="none" stroke={secondary} strokeWidth="2.5" opacity="0.7" />
          <path d="M45,130 L45,58 Q120,22 195,58 L195,130" fill="none" stroke={accent} strokeWidth="2.5" />
          <circle cx="96" cy="78" r="18" fill={accent} opacity="0.85" />
          <circle cx="144" cy="78" r="18" fill="none" stroke={secondary} strokeWidth="2.5" />
          <path d="M88,82 Q96,90 104,82" fill="none" stroke="#161412" strokeWidth="2.5" />
          <path d="M136,86 Q144,78 152,86" fill="none" stroke={secondary} strokeWidth="2.5" />
        </svg>
      );
    case 'sports':
      return (
        <svg viewBox="0 0 240 140" className="h-full w-full" aria-hidden="true">
          <rect x="28" y="24" width="184" height="92" rx="12" fill="none" stroke={secondary} strokeWidth="2" opacity="0.6" />
          <line x1="120" y1="24" x2="120" y2="116" stroke={secondary} strokeWidth="2" opacity="0.6" />
          <circle cx="120" cy="70" r="24" fill="none" stroke={accent} strokeWidth="3" />
          <circle cx="120" cy="70" r="6" fill={accent} />
          <line x1="28" y1="48" x2="54" y2="48" stroke={accent} strokeWidth="2" />
          <line x1="28" y1="92" x2="54" y2="92" stroke={accent} strokeWidth="2" />
          <line x1="54" y1="48" x2="54" y2="92" stroke={accent} strokeWidth="2" />
          <line x1="186" y1="48" x2="212" y2="48" stroke={accent} strokeWidth="2" />
          <line x1="186" y1="92" x2="212" y2="92" stroke={accent} strokeWidth="2" />
          <line x1="186" y1="48" x2="186" y2="92" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'conference':
      return (
        <svg viewBox="0 0 240 140" className="h-full w-full" aria-hidden="true">
          <line x1="50" y1="98" x2="120" y2="42" stroke={accent} strokeWidth="2" opacity="0.7" />
          <line x1="120" y1="42" x2="190" y2="98" stroke={accent} strokeWidth="2" opacity="0.7" />
          <line x1="50" y1="98" x2="190" y2="98" stroke={secondary} strokeWidth="2" opacity="0.5" />
          <circle cx="120" cy="42" r="10" fill={accent} />
          <circle cx="50" cy="98" r="8" fill={secondary} />
          <circle cx="190" cy="98" r="8" fill={secondary} />
          <circle cx="120" cy="98" r="12" fill="none" stroke={accent} strokeWidth="2.5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 240 140" className="h-full w-full" aria-hidden="true">
          <rect x="44" y="34" width="60" height="60" fill="none" stroke={secondary} strokeWidth="2.5" />
          <polygon points="145,30 194,104 96,104" fill="none" stroke={accent} strokeWidth="3" />
          <circle cx="145" cy="76" r="12" fill={accent} opacity="0.85" />
        </svg>
      );
  }
}

export function PosterArtwork({ category, eventCode, className = 'h-44' }) {
  const normalized = (category || 'workshop').toLowerCase();
  const theme = POSTER_THEMES[normalized] || POSTER_THEMES.workshop;

  return (
    <div
      data-testid={`poster-art-${normalized}`}
      className={`relative overflow-hidden ${theme.bg} ${className}`}
    >
      <div
        className="absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(255,255,255,0.12) 10px, rgba(255,255,255,0.12) 11px)',
        }}
      />
      <div className="relative z-10 h-full w-full p-3">
        <CategorySvg category={normalized} accent={theme.accent} secondary={theme.secondary} />
      </div>
      <div className="absolute bottom-2.5 left-3 right-3 z-20 flex items-center justify-between gap-2">
        <span className="bg-black/65 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-white">
          {theme.label}
        </span>
        {eventCode && (
          <span className="border border-white/40 bg-black/70 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-white">
            {eventCode}
          </span>
        )}
      </div>
    </div>
  );
}
