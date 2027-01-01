import { forwardRef } from "react";
import glassImg from "../assets/glass-cutout.webp";

const GLASS_PATH =
  "M 42 45 C 170 33 390 36 519 53 C 514 190 502 330 490 470 C 480 580 472 678 462 742 C 456 770 438 788 410 796 C 340 806 230 806 160 798 C 132 792 118 772 112 744 C 96 640 82 560 72 480 C 60 360 48 200 42 45 Z";

/**
 * The clear glass is an independent DOM object.
 * The glass photograph, water body, water surface and highlights are separate layers,
 * so water can fill, drain and move with the glass.
 */
const GlassFigure = forwardRef(function GlassFigure(
  { className = "", fill = "0%", style, children, waterRef },
  ref
) {
  return (
    <div
      ref={ref}
      className={`hero-glass ${className}`}
      style={{ "--fill": fill, ...style }}
      aria-hidden="true"
    >
      <span className="hg-shadow" />
      <div ref={waterRef} className="hg-water">
        <span className="hg-surface" />
        <span className="hg-bubble hg-bubble--1" />
        <span className="hg-bubble hg-bubble--2" />
        <span className="hg-bubble hg-bubble--3" />
        <span className="hg-shimmer" />
      </div>
      <img className="hg-img" src={glassImg} alt="" draggable="false" />
      <svg
        className="hg-outline"
        viewBox="0 0 560 803"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <path className="hg-line hg-line--dark" d={GLASS_PATH} />
        <path className="hg-line hg-line--light" d={GLASS_PATH} />
        <ellipse className="hg-rim-line" cx="280" cy="44" rx="235" ry="8" />
      </svg>
      <span className="hg-glint" />
      <span className="hg-glint hg-glint--right" />
      {children}
    </div>
  );
});

export default GlassFigure;
