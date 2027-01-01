import { forwardRef, useId } from "react";

/**
 * CRYSTAL countertop purifier.
 * A single vector product render used across the hero and all page sections.
 * It keeps the product, glass and water visually consistent everywhere.
 */
const Purifier = forwardRef(function Purifier({ className = "" }, ref) {
  const uid = useId().replace(/:/g, "");
  const id = (name) => `${uid}-${name}`;
  const u = (name) => `url(#${id(name)})`;

  return (
    <svg
      ref={ref}
      className={`purifier ${className}`}
      viewBox="0 0 600 760"
      role="img"
      aria-label="The CRYSTAL countertop water purifier"
    >
      <defs>
        <linearGradient id={id("body")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor="#f8fdfe" />
          <stop offset="0.7" stopColor="#e2f1f5" />
          <stop offset="1" stopColor="#c4dde4" />
        </linearGradient>
        <linearGradient id={id("bodyShade")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="0.35" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.8" stopColor="#0a3a4c" stopOpacity="0.08" />
          <stop offset="1" stopColor="#0a3a4c" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id={id("side")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c7dfe6" />
          <stop offset="0.45" stopColor="#e7f5f8" />
          <stop offset="0.8" stopColor="#a8cbd5" />
          <stop offset="1" stopColor="#8cb7c3" />
        </linearGradient>
        <radialGradient id={id("top")} cx="0.38" cy="0.25" r="0.9">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#eef9fb" />
          <stop offset="1" stopColor="#c9e3e9" />
        </radialGradient>
        <linearGradient id={id("glass")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0a4963" />
          <stop offset="0.32" stopColor="#07374e" />
          <stop offset="0.62" stopColor="#041f31" />
          <stop offset="0.84" stopColor="#073e56" />
          <stop offset="1" stopColor="#0e607a" />
        </linearGradient>
        <linearGradient id={id("glassShine")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="0.55" stopColor="#9cecf8" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("aqua")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0fa3ba" />
          <stop offset="0.35" stopColor="#8bf4ff" />
          <stop offset="0.65" stopColor="#2ac6db" />
          <stop offset="1" stopColor="#c9fbff" />
        </linearGradient>
        <linearGradient id={id("chrome")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.24" stopColor="#dfe9ed" />
          <stop offset="0.5" stopColor="#8ea3ac" />
          <stop offset="0.72" stopColor="#eff6f8" />
          <stop offset="1" stopColor="#a5bac2" />
        </linearGradient>
        <linearGradient id={id("chromeV")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#869da6" />
          <stop offset="0.28" stopColor="#ffffff" />
          <stop offset="0.58" stopColor="#bdcfd6" />
          <stop offset="1" stopColor="#68838e" />
        </linearGradient>
        <radialGradient id={id("basin")} cx="0.5" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#1d6378" />
          <stop offset="0.55" stopColor="#0b3c50" />
          <stop offset="1" stopColor="#04202e" />
        </radialGradient>
        <linearGradient id={id("water")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#39c5da" />
          <stop offset="0.5" stopColor="#b7f7fd" />
          <stop offset="1" stopColor="#2ebdd2" />
        </linearGradient>
        <linearGradient id={id("reflect")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d6edf2" stopOpacity="0.55" />
          <stop offset="1" stopColor="#d6edf2" stopOpacity="0" />
        </linearGradient>
        <filter id={id("soft")} x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
        <filter id={id("tiny")} x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id={id("glow")} x="-30%" y="-60%" width="160%" height="220%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Floor shadow + soft reflection */}
      <ellipse cx="332" cy="714" rx="198" ry="25" fill="#03202d" opacity="0.26" filter={u("soft")} />
      <ellipse cx="306" cy="712" rx="118" ry="8" fill="#021722" opacity="0.3" filter={u("tiny")} />
      <rect x="186" y="712" width="238" height="28" rx="14" fill={u("reflect")} opacity="0.6" />

      {/* Right side wall */}
      <path
        d="M 436 104 C 478 118 506 148 506 196 L 506 604 C 506 660 476 694 432 702 Z"
        fill={u("side")}
      />
      <path
        d="M 482 176 C 491 240 489 520 475 610"
        stroke="#ffffff"
        strokeOpacity="0.5"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />

      {/* Pearl body */}
      <rect x="148" y="94" width="300" height="612" rx="62" fill={u("body")} />
      <rect x="148" y="94" width="300" height="612" rx="62" fill={u("bodyShade")} />
      <rect
        x="148"
        y="94"
        width="300"
        height="612"
        rx="62"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.75"
        strokeWidth="1.5"
      />
      <path
        d="M 164 132 C 175 107 200 100 236 97"
        stroke="#ffffff"
        strokeOpacity="0.95"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
        filter={u("tiny")}
      />

      {/* Top surface */}
      <ellipse cx="298" cy="104" rx="150" ry="31" fill={u("top")} />
      <ellipse cx="298" cy="104" rx="150" ry="31" fill="none" stroke="#ffffff" strokeOpacity="0.75" strokeWidth="1.5" />

      {/* Glowing aqua seam */}
      <path
        d="M 153 166 C 196 204 400 204 443 166"
        stroke={u("aqua")}
        strokeWidth="8"
        opacity="0.5"
        fill="none"
        strokeLinecap="round"
        filter={u("glow")}
      />
      <path
        d="M 153 166 C 196 204 400 204 443 166"
        stroke={u("aqua")}
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />

      {/* Top intake basin */}
      <g>
        <ellipse cx="294" cy="101" rx="76" ry="16" fill={u("chrome")} stroke="#ffffff" strokeOpacity="0.8" strokeWidth="1.2" />
        <ellipse cx="294" cy="103" rx="63" ry="11.5" fill={u("basin")} stroke="#b6f2fa" strokeOpacity="0.85" strokeWidth="1.2" />
        <ellipse className="p-basin" cx="294" cy="105" rx="49" ry="7" fill={u("water")} opacity="0.82" />
        <path d="M 260 106 C 276 110 312 110 328 106" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <path d="M 232 98 C 252 91 280 88 310 89" stroke="#ffffff" strokeOpacity="0.75" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>

      {/* Front glass panel */}
      <rect
        x="177"
        y="204"
        width="244"
        height="316"
        rx="36"
        fill={u("glass")}
        stroke="#9fe8f4"
        strokeOpacity="0.3"
        strokeWidth="1.2"
      />
      <rect x="184" y="211" width="230" height="302" rx="30" fill="none" stroke="#b8f4fb" strokeOpacity="0.12" />
      <path
        d="M 196 224 C 230 208 268 208 292 214 L 232 506 C 214 502 198 492 190 476 Z"
        fill="#ffffff"
        fillOpacity="0.06"
      />
      <path d="M 342 208 L 384 232 L 344 508 L 318 512 Z" fill={u("glassShine")} opacity="0.6" />
      <path
        d="M 388 300 C 380 360 368 420 350 486"
        stroke="#ffffff"
        strokeOpacity="0.28"
        strokeWidth="1.4"
        fill="none"
      />

      {/* Small wordmark + crystal drop */}
      <g opacity="0.92">
        <path d="M 294 226 L 303 240 L 294 254 L 285 240 Z" fill={u("aqua")} />
        <path d="M 294 231.5 L 298.6 240 L 294 248.5 L 289.4 240 Z" fill="#ffffff" fillOpacity="0.88" />
        <text
          x="294"
          y="274"
          textAnchor="middle"
          fontSize="12"
          letterSpacing="4.6"
          fill="#ffffff"
          fillOpacity="0.86"
          fontFamily="Manrope, sans-serif"
          fontWeight="700"
        >
          CRYSTAL
        </text>
      </g>

      {/* Luminous water ring inside the panel */}
      <g className="p-ring">
        <circle cx="296" cy="388" r="62" fill="none" stroke={u("aqua")} strokeWidth="4" opacity="0.35" filter={u("glow")} />
        <circle cx="296" cy="388" r="56" fill="none" stroke={u("aqua")} strokeWidth="1.8" strokeOpacity="0.88" />
        <circle cx="296" cy="388" r="44" fill="none" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1" />
        <path
          d="M 296 363 C 310 381 317 392 317 402 A 21 21 0 0 1 275 402 C 275 392 282 381 296 363 Z"
          fill="#9ff4ff"
          fillOpacity="0.16"
          stroke="#9ff4ff"
          strokeOpacity="0.75"
          strokeWidth="1.5"
        />
        <path d="M 286 400 C 286 393 291 386 296 379" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </g>
      <g fill="#ffffff">
        <circle cx="278" cy="497" r="2.4" fillOpacity="0.28" />
        <circle cx="294" cy="497" r="2.4" fillOpacity="0.85" />
        <circle cx="310" cy="497" r="2.4" fillOpacity="0.28" />
      </g>

      {/* Dispensing spout */}
      <g>
        <ellipse cx="300" cy="620" rx="58" ry="9" fill="#0a3345" opacity="0.18" filter={u("tiny")} />
        <rect x="243" y="566" width="102" height="25" rx="12.5" fill={u("chrome")} />
        <path d="M 254 571 H 328" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="248" cy="578.5" rx="10" ry="13" fill={u("chrome")} />
        <rect x="313" y="584" width="26" height="23" rx="7" fill={u("chromeV")} />
        <path d="M 318 590 V 598" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="2.5" strokeLinecap="round" />
        <ellipse cx="326" cy="606" rx="13" ry="5" fill="#7c99a3" />
        <ellipse cx="326" cy="607" rx="8.5" ry="2.8" fill="#0b2b3a" opacity="0.9" />
      </g>

      {/* Drip recess */}
      <rect x="250" y="636" width="94" height="15" rx="7.5" fill="#c3d8df" />
      <rect x="250" y="636" width="94" height="15" rx="7.5" fill="none" stroke="#ffffff" strokeOpacity="0.8" />
      <rect x="262" y="640" width="70" height="7" rx="3.5" fill="#3a6475" opacity="0.8" />
      <path d="M 268 642.5 H 300" stroke="#b4ecf5" strokeOpacity="0.7" strokeWidth="1.2" strokeLinecap="round" />

      {/* Foot + lower edge shade */}
      <path
        d="M 164 678 C 190 704 410 704 444 676"
        stroke="#0a3345"
        strokeOpacity="0.18"
        strokeWidth="8"
        fill="none"
        filter={u("tiny")}
      />
      <rect x="198" y="696" width="246" height="10" rx="5" fill="#9fbfc8" opacity="0.75" />

      {/* Aqua ambient bounce on the floor */}
      <ellipse className="p-ambient" cx="452" cy="704" rx="56" ry="8" fill="#83e9f5" opacity="0.32" filter={u("soft")} />
    </svg>
  );
});

export default Purifier;
