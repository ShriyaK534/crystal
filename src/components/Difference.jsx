import { useState } from "react";
import { motion } from "framer-motion";
import microImg from "../assets/micro-world.webp";
import GlassFigure from "./GlassFigure.jsx";
import { CompareArrows } from "./Icons.jsx";

const EASE = [0.22, 1, 0.36, 1];

const heading = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } },
};

const lineUp = {
  hidden: { y: "112%" },
  show: { y: "0%", transition: { duration: 1.05, ease: EASE } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.85, ease: EASE } },
};

const RAW_SPECKS = [
  { x: 16, y: 28, s: 22, o: 0.55, b: 2, d: 0 },
  { x: 34, y: 62, s: 12, o: 0.7, b: 0.5, d: -2 },
  { x: 72, y: 22, s: 9, o: 0.6, b: 0, d: -4 },
  { x: 58, y: 78, s: 26, o: 0.34, b: 4, d: -1 },
  { x: 24, y: 84, s: 7, o: 0.7, b: 0, d: -3 },
  { x: 84, y: 68, s: 15, o: 0.5, b: 1.5, d: -5 },
  { x: 8, y: 52, s: 10, o: 0.48, b: 1, d: -2.5 },
  { x: 47, y: 38, s: 6, o: 0.75, b: 0, d: -6 },
  { x: 64, y: 56, s: 5, o: 0.65, b: 0, d: -1.5 },
  { x: 92, y: 40, s: 8, o: 0.5, b: 0.5, d: -3.5 },
];

const CLEAN_BUBBLES = [
  { x: 72, y: 82, s: 22, d: 0 },
  { x: 83, y: 68, s: 11, d: 1.4 },
  { x: 62, y: 74, s: 8, d: 2.6 },
  { x: 90, y: 86, s: 14, d: 3.4 },
  { x: 78, y: 90, s: 6, d: 4.2 },
];

function Comparison() {
  const [pos, setPos] = useState(52);

  return (
    <motion.div
      className="compare"
      initial={{ opacity: 0, y: 44 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 1, ease: EASE }}
    >
      <div className="compare-stage" style={{ "--pos": `${pos}%` }}>
        {/* Untreated side (always present underneath) */}
        <div className="compare-raw" aria-hidden="true">
          <img src={microImg} alt="" draggable="false" />
          <div className="compare-raw-tint" />
          {RAW_SPECKS.map((s, i) => (
            <span
              key={i}
              className="raw-speck"
              style={{
                left: `${s.x}%`,
                top: `${s.y}%`,
                width: s.s,
                height: s.s * 0.82,
                opacity: s.o,
                filter: `blur(${s.b}px)`,
                animationDelay: `${s.d}s`,
              }}
            />
          ))}
        </div>

        {/* CRYSTAL side (clipped to the slider position) */}
        <div className="compare-clean" aria-hidden="true">
          <span className="clean-bloom" />
          <svg className="clean-caustics" viewBox="0 0 800 500" preserveAspectRatio="none">
            <path d="M-20 320C120 180 260 400 420 240S690 160 850 280" />
            <path d="M-20 400C150 300 280 460 460 330S720 280 850 360" />
            <path d="M120-20C240 110 180 220 320 330S620 420 700 540" />
            <path d="M560-30C520 120 660 190 620 330S580 460 660 540" />
          </svg>
          {CLEAN_BUBBLES.map((b, i) => (
            <span
              key={i}
              className="clean-bubble"
              style={{
                left: `${b.x}%`,
                top: `${b.y}%`,
                width: b.s,
                height: b.s,
                animationDelay: `${b.d}s`,
              }}
            />
          ))}
          <span className="clean-flare" />
          <GlassFigure className="compare-glass" fill="64%" />
        </div>

        <div className="compare-labels">
          <div className={`compare-label compare-label--raw ${pos < 16 ? "is-dim" : ""}`}>
            <span className="compare-label-dot" />
            <span>
              <strong>Untreated</strong>
              <small>Illustrative close-up</small>
            </span>
          </div>
          <div className={`compare-label compare-label--clean ${pos > 84 ? "is-dim" : ""}`}>
            <span className="compare-label-dot" />
            <span>
              <strong>With CRYSTAL</strong>
              <small>Illustrative close-up</small>
            </span>
          </div>
        </div>

        <div className="compare-divider" aria-hidden="true">
          <span className="compare-handle">
            <CompareArrows />
          </span>
        </div>

        <div className="compare-hint" aria-hidden="true">
          Drag to compare
        </div>

        <input
          className="compare-range"
          type="range"
          min="0"
          max="100"
          step="1"
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Compare an illustrative view of untreated water with water after CRYSTAL"
          aria-valuetext={`${pos}% untreated, ${100 - pos}% with CRYSTAL`}
        />
      </div>

      <div className="compare-caption">
        <p>
          <strong>Move the lens.</strong> Particles on the untreated side are exaggerated so the idea is easy to see.
          CRYSTAL is designed to take water through a multi-stage process before it reaches your glass.
        </p>
        <p className="compare-disclaimer">
          Illustrative visualization only — not a laboratory result. Actual performance depends on source water, filter
          condition and use.
        </p>
      </div>
    </motion.div>
  );
}

export default function Difference() {
  return (
    <section id="difference" className="diff" aria-labelledby="difference-title">
      <div className="diff-inner">
        <div className="diff-head">
          <div>
            <p className="section-tag">01 — The difference is clear</p>
            <motion.h2
              id="difference-title"
              className="diff-title"
              variants={heading}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.45 }}
            >
              <span className="line-mask">
                <motion.span className="line-inner" variants={lineUp}>
                  Water deserves
                </motion.span>
              </span>
              <span className="line-mask">
                <motion.span className="line-inner" variants={lineUp}>
                  a <em>closer look.</em>
                </motion.span>
              </span>
            </motion.h2>
          </div>

          <motion.div
            className="diff-intro"
            variants={heading}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.5 }}
          >
            <motion.p className="diff-lead" variants={fadeUp}>
              Clear is only the beginning.
            </motion.p>
            <motion.p variants={fadeUp}>
              What you can see is one thing. What you can&apos;t is another. CRYSTAL is built around a simple idea:
              take water further, through filtration stages designed to meet what the eye misses.
            </motion.p>
            <motion.p variants={fadeUp}>
              Explore the illustration below, then look inside the purifier to see how the pieces fit together.
            </motion.p>
          </motion.div>
        </div>

        <Comparison />
      </div>
    </section>
  );
}
