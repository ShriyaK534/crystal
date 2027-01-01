/**
 * Individual filtration-layer illustrations for the exploded view.
 * They share one lighting model: bright upper-left highlight, cool shadow on the right.
 */
export default function PartArt({ type }) {
  switch (type) {
    case "intake":
      return (
        <svg className="ex-svg" viewBox="0 0 360 120" aria-hidden="true">
          <defs>
            <linearGradient id="cap-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.5" stopColor="#e2f2f5" />
              <stop offset="1" stopColor="#9fc5d0" />
            </linearGradient>
            <radialGradient id="cap-top" cx="0.36" cy="0.25" r="0.9">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.6" stopColor="#e9f7fa" />
              <stop offset="1" stopColor="#b9d9e0" />
            </radialGradient>
            <linearGradient id="cap-chrome" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.5" stopColor="#93aab3" />
              <stop offset="1" stopColor="#e9f3f5" />
            </linearGradient>
          </defs>
          <ellipse cx="180" cy="105" rx="122" ry="10" fill="#02131d" opacity="0.55" />
          <path d="M42 46C42 84 86 100 180 100s138-16 138-54V38H42Z" fill="url(#cap-body)" />
          <path d="M42 58C52 86 100 100 180 100s128-14 138-42" stroke="#7eeaf6" strokeWidth="2.4" fill="none" opacity="0.8" />
          <path d="M58 48C60 76 102 90 180 90" stroke="#ffffff" strokeWidth="3" fill="none" opacity="0.65" strokeLinecap="round" />
          <ellipse cx="180" cy="42" rx="138" ry="35" fill="url(#cap-top)" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.2" />
          <ellipse cx="180" cy="42" rx="68" ry="19" fill="url(#cap-chrome)" stroke="#ffffff" strokeOpacity="0.8" />
          <ellipse cx="180" cy="44" rx="55" ry="13.5" fill="#062838" />
          <ellipse cx="180" cy="46" rx="43" ry="8.5" fill="#55cfdf" opacity="0.7" />
          <path d="M148 43C164 39 196 39 212 43" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </svg>
      );

    case "sediment":
      return (
        <svg className="ex-svg" viewBox="0 0 420 120" aria-hidden="true">
          <defs>
            <linearGradient id="sed-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.48" stopColor="#e5f3f6" />
              <stop offset="1" stopColor="#a5c8d2" />
            </linearGradient>
            <linearGradient id="sed-pleat" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#7fa5b1" />
              <stop offset="0.5" stopColor="#ffffff" />
              <stop offset="1" stopColor="#89aebb" />
            </linearGradient>
          </defs>
          <ellipse cx="210" cy="104" rx="146" ry="11" fill="#02131d" opacity="0.55" />
          <rect x="58" y="25" width="304" height="70" rx="16" fill="url(#sed-body)" />
          {Array.from({ length: 27 }).map((_, i) => (
            <rect
              key={i}
              x={69 + i * 10.4}
              y="30"
              width="4.6"
              height="60"
              rx="2.3"
              fill="url(#sed-pleat)"
              opacity={i % 2 ? 0.68 : 0.4}
            />
          ))}
          <ellipse cx="210" cy="28" rx="152" ry="17" fill="#f3fbfd" stroke="#ffffff" strokeOpacity="0.75" />
          <ellipse cx="210" cy="28" rx="138" ry="12.5" fill="none" stroke="#9ac4d0" strokeOpacity="0.6" />
          <ellipse cx="210" cy="28" rx="112" ry="8.5" fill="none" stroke="#c1dfe7" strokeOpacity="0.5" />
          <ellipse cx="210" cy="92" rx="152" ry="15" fill="#9fc3ce" />
          <ellipse cx="210" cy="90" rx="146" ry="12" fill="none" stroke="#e7f6f9" strokeOpacity="0.55" />
          <path d="M60 44V76C64 86 80 92 102 96" stroke="#ffffff" strokeWidth="4" fill="none" opacity="0.55" strokeLinecap="round" />
        </svg>
      );

    case "carbon":
      return (
        <svg className="ex-svg" viewBox="0 0 420 120" aria-hidden="true">
          <defs>
            <linearGradient id="car-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#48606b" />
              <stop offset="0.45" stopColor="#223843" />
              <stop offset="1" stopColor="#0b1d27" />
            </linearGradient>
            <linearGradient id="car-sheen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.38" />
              <stop offset="0.35" stopColor="#ffffff" stopOpacity="0.05" />
              <stop offset="1" stopColor="#7cecf8" stopOpacity="0.18" />
            </linearGradient>
          </defs>
          <ellipse cx="210" cy="104" rx="146" ry="11" fill="#02131d" opacity="0.65" />
          <rect x="58" y="25" width="304" height="70" rx="16" fill="url(#car-body)" />
          {Array.from({ length: 27 }).map((_, i) => (
            <rect
              key={i}
              x={68 + i * 10.4}
              y="30"
              width="4.2"
              height="60"
              rx="2.1"
              fill="#91a9b2"
              opacity={i % 2 ? 0.14 : 0.06}
            />
          ))}
          <rect x="58" y="25" width="304" height="70" rx="16" fill="url(#car-sheen)" />
          <path d="M80 36V84" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="210" cy="28" rx="152" ry="17" fill="#3e5560" stroke="#7b96a2" strokeOpacity="0.65" />
          <ellipse cx="210" cy="28" rx="136" ry="12" fill="#1b303b" stroke="#5e7a86" strokeOpacity="0.5" />
          <ellipse cx="210" cy="28" rx="108" ry="8" fill="#0b1e28" />
          <ellipse cx="210" cy="92" rx="152" ry="15" fill="#0a1b25" />
          <path d="M60 80C90 100 330 100 360 80" stroke="#7cecf8" strokeOpacity="0.4" strokeWidth="1.6" fill="none" />
        </svg>
      );

    case "ro":
      return (
        <svg className="ex-svg" viewBox="0 0 420 120" aria-hidden="true">
          <defs>
            <linearGradient id="ro-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.5" stopColor="#e4f3f6" />
              <stop offset="1" stopColor="#a2c6d1" />
            </linearGradient>
            <linearGradient id="ro-band" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1a7089" />
              <stop offset="0.5" stopColor="#0b4b63" />
              <stop offset="1" stopColor="#05293b" />
            </linearGradient>
            <linearGradient id="ro-aqua" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#0fa3ba" />
              <stop offset="0.5" stopColor="#8bf4ff" />
              <stop offset="1" stopColor="#17a8be" />
            </linearGradient>
          </defs>
          <ellipse cx="210" cy="104" rx="146" ry="11" fill="#02131d" opacity="0.55" />
          <rect x="58" y="25" width="304" height="70" rx="16" fill="url(#ro-body)" />
          <rect x="58" y="25" width="42" height="70" fill="url(#ro-band)" />
          <rect x="320" y="25" width="42" height="70" fill="url(#ro-band)" />
          <path d="M58 44H100M58 58H100M58 72H100M320 44H362M320 58H362M320 72H362" stroke="#7cecf8" strokeOpacity="0.4" strokeWidth="1.4" />
          {Array.from({ length: 16 }).map((_, i) => (
            <path
              key={i}
              d={`M${116 + i * 12} 34 C${108 + i * 12} 52 ${124 + i * 12} 68 ${116 + i * 12} 86`}
              stroke="#86adb9"
              strokeOpacity={i % 3 === 0 ? 0.5 : 0.24}
              strokeWidth="1.5"
              fill="none"
            />
          ))}
          <path d="M112 34V86" stroke="url(#ro-aqua)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M300 34V86" stroke="url(#ro-aqua)" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="210" cy="28" rx="152" ry="17" fill="#f3fbfd" stroke="#ffffff" strokeOpacity="0.75" />
          <ellipse cx="210" cy="28" rx="134" ry="12" fill="none" stroke="#0c5068" strokeOpacity="0.55" strokeWidth="2" />
          <ellipse cx="210" cy="28" rx="112" ry="8.5" fill="none" stroke="#6a95a3" strokeOpacity="0.55" />
          <ellipse cx="210" cy="28" rx="82" ry="5.5" fill="none" stroke="#0c5068" strokeOpacity="0.45" />
          <ellipse cx="210" cy="92" rx="152" ry="15" fill="#9fc3ce" />
          <ellipse cx="210" cy="92" rx="138" ry="11" fill="none" stroke="#0b4b63" strokeOpacity="0.5" strokeWidth="2" />
          <path d="M62 44V76C64 86 80 92 102 96" stroke="#ffffff" strokeWidth="4" fill="none" opacity="0.5" strokeLinecap="round" />
        </svg>
      );

    case "mineral":
      return (
        <svg className="ex-svg" viewBox="0 0 420 120" aria-hidden="true">
          <defs>
            <linearGradient id="min-shell" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
              <stop offset="0.5" stopColor="#c7f2f8" stopOpacity="0.16" />
              <stop offset="1" stopColor="#4fb8ca" stopOpacity="0.42" />
            </linearGradient>
            <linearGradient id="min-chrome" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.5" stopColor="#96adb6" />
              <stop offset="1" stopColor="#eaf4f6" />
            </linearGradient>
            <clipPath id="min-clip">
              <rect x="58" y="27" width="304" height="66" rx="16" />
            </clipPath>
          </defs>
          <ellipse cx="210" cy="104" rx="146" ry="11" fill="#02131d" opacity="0.5" />
          <rect x="58" y="27" width="304" height="66" rx="16" fill="#0d3d50" opacity="0.7" />
          <g clipPath="url(#min-clip)">
            {[
              [82, 52, 15, "#b9f6fc"], [108, 72, 13, "#6fdfee"], [128, 46, 11, "#b7a7ff"],
              [152, 68, 16, "#8fe9f4"], [178, 48, 13, "#e8fdff"], [198, 78, 12, "#6ad6e8"],
              [224, 46, 15, "#a7f2fa"], [248, 72, 13, "#b7a7ff"], [274, 48, 12, "#7fe0ed"],
              [294, 76, 15, "#e2fcff"], [322, 50, 13, "#83e6f2"], [342, 74, 12, "#9ceef7"],
              [118, 88, 10, "#d6fbff"], [164, 86, 11, "#5dcede"], [232, 88, 12, "#d2faff"], [310, 90, 10, "#65d2e3"],
            ].map(([cx, cy, r, fill], i) => (
              <g key={i}>
                <circle cx={cx} cy={cy} r={r} fill={fill} opacity="0.9" />
                <circle cx={cx - r * 0.3} cy={cy - r * 0.32} r={r * 0.26} fill="#ffffff" opacity="0.85" />
              </g>
            ))}
          </g>
          <rect x="58" y="27" width="304" height="66" rx="16" fill="url(#min-shell)" stroke="#c8f6fc" strokeOpacity="0.55" />
          <path d="M72 42V80" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="210" cy="30" rx="152" ry="16" fill="url(#min-chrome)" stroke="#ffffff" strokeOpacity="0.8" />
          <ellipse cx="210" cy="30" rx="132" ry="11" fill="#bfe9f0" opacity="0.55" />
          <ellipse cx="210" cy="93" rx="152" ry="14" fill="#8bb8c4" />
          <ellipse cx="210" cy="91" rx="144" ry="10.5" fill="url(#min-chrome)" opacity="0.85" />
        </svg>
      );

    case "uv":
      return (
        <svg className="ex-svg" viewBox="0 0 420 120" aria-hidden="true">
          <defs>
            <linearGradient id="uv-chrome" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#8097a1" />
              <stop offset="0.22" stopColor="#ffffff" />
              <stop offset="0.5" stopColor="#9bb1ba" />
              <stop offset="0.76" stopColor="#f2f9fa" />
              <stop offset="1" stopColor="#738b95" />
            </linearGradient>
            <linearGradient id="uv-aqua" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#0a94aa" />
              <stop offset="0.3" stopColor="#9ff6ff" />
              <stop offset="0.55" stopColor="#27c1d5" />
              <stop offset="0.8" stopColor="#d4fcff" />
              <stop offset="1" stopColor="#0f9db3" />
            </linearGradient>
            <filter id="uv-glow" x="-20%" y="-50%" width="140%" height="200%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <ellipse cx="210" cy="102" rx="136" ry="10" fill="#0b7f95" opacity="0.35" filter="url(#uv-glow)" />
          <ellipse cx="210" cy="60" rx="148" ry="36" fill="none" stroke="url(#uv-chrome)" strokeWidth="15" />
          <ellipse cx="210" cy="60" rx="148" ry="36" fill="none" stroke="url(#uv-aqua)" strokeWidth="5.5" filter="url(#uv-glow)" />
          <ellipse cx="210" cy="58" rx="146" ry="34" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.5" />
          <ellipse cx="210" cy="60" rx="128" ry="28" fill="none" stroke="#b8f6fd" strokeOpacity="0.5" strokeWidth="1.4" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const angle = (Math.PI * 2 * i) / 7 + 0.35;
            return (
              <circle
                key={i}
                cx={210 + Math.cos(angle) * 128}
                cy={60 + Math.sin(angle) * 28}
                r="2.6"
                fill="#d9fcff"
                opacity="0.9"
              />
            );
          })}
        </svg>
      );

    case "shell":
      return (
        <svg className="ex-svg" viewBox="0 0 420 140" aria-hidden="true">
          <defs>
            <linearGradient id="sh-panel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.5" stopColor="#e3f2f5" />
              <stop offset="1" stopColor="#a3c7d2" />
            </linearGradient>
            <linearGradient id="sh-panel-r" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#e9f6f8" />
              <stop offset="0.55" stopColor="#c8e0e7" />
              <stop offset="1" stopColor="#93bcc8" />
            </linearGradient>
            <linearGradient id="sh-glass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#0b506a" />
              <stop offset="0.55" stopColor="#062d42" />
              <stop offset="1" stopColor="#0e607a" />
            </linearGradient>
            <linearGradient id="sh-aqua" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#0fa3ba" />
              <stop offset="0.5" stopColor="#a8f7ff" />
              <stop offset="1" stopColor="#18a9bf" />
            </linearGradient>
            <filter id="sh-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="10" />
            </filter>
          </defs>
          <ellipse cx="210" cy="126" rx="170" ry="10" fill="#02131d" opacity="0.55" />
          <path d="M40 42C64 18 130 8 204 16V114C130 124 66 116 40 94Z" fill="url(#sh-panel)" stroke="#ffffff" strokeOpacity="0.65" />
          <path d="M216 16C290 8 356 18 380 42V94C354 116 290 124 216 114Z" fill="url(#sh-panel-r)" stroke="#ffffff" strokeOpacity="0.45" />
          <path d="M58 38C84 22 132 16 190 20" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="4" fill="none" strokeLinecap="round" />
          <rect x="68" y="45" width="114" height="42" rx="14" fill="url(#sh-glass)" />
          <path d="M82 50H130L104 82H74Z" fill="#ffffff" fillOpacity="0.1" />
          <path d="M54 93C86 110 138 112 190 106" stroke="#8aeef8" strokeOpacity="0.5" strokeWidth="1.6" fill="none" />
          <path d="M230 100C284 106 336 100 370 84" stroke="#8aeef8" strokeOpacity="0.5" strokeWidth="1.6" fill="none" />
          <path d="M232 28C286 22 334 28 362 42" stroke="url(#sh-aqua)" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M232 34C286 28 334 34 362 48" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M208 16H212V114H208Z" fill="url(#sh-aqua)" />
          <circle cx="210" cy="66" r="34" fill="#7cecf8" opacity="0.2" filter="url(#sh-glow)" />
        </svg>
      );

    default:
      return null;
  }
}

