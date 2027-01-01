import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import Purifier from "./Purifier.jsx";
import GlassFigure from "./GlassFigure.jsx";
import { ArrowUpRight } from "./Icons.jsx";

const EASE = [0.22, 1, 0.36, 1];

const copy = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } },
};

const lineUp = {
  hidden: { y: "112%" },
  show: { y: "0%", transition: { duration: 1.05, ease: EASE } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.85, ease: EASE } },
};

export default function FinalCta({ onExplore }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const stageY = useTransform(scrollYProgress, [0, 1], ["9%", "-7%"]);
  const productY = useTransform(scrollYProgress, [0, 1], ["10%", "-8%"]);
  const glassY = useTransform(scrollYProgress, [0, 1], ["16%", "-12%"]);
  const glowOpacity = useTransform(scrollYProgress, [0, 0.55, 1], [0.35, 0.85, 0.55]);

  return (
    <section id="discover" ref={ref} className="final-cta" aria-labelledby="final-cta-title">
      <div className="final-cta-bg" aria-hidden="true">
        <motion.span className="final-orb final-orb--a" style={{ opacity: glowOpacity }} />
        <span className="final-orb final-orb--b" />
        <div className="final-cta-grid" />
      </div>

      <div className="final-cta-inner">
        <motion.div
          className="final-cta-copy"
          variants={copy}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.35 }}
        >
          <motion.p className="section-tag section-tag--light" variants={fadeUp}>
            04 — The CRYSTAL standard
          </motion.p>
          <h2 id="final-cta-title" className="final-cta-title">
            <span className="line-mask">
              <motion.span className="line-inner" variants={lineUp}>
                Make every
              </motion.span>
            </span>
            <span className="line-mask">
              <motion.span className="line-inner" variants={lineUp}>
                <em>drop</em> count.
              </motion.span>
            </span>
          </h2>
          <motion.p className="final-cta-lead" variants={fadeUp}>
            One considered purifier. One simple ritual. A glass of water that feels like it belongs on your counter —
            and in your day.
          </motion.p>
          <motion.div className="final-cta-actions" variants={fadeUp}>
            <button type="button" className="btn btn--aqua" onClick={onExplore}>
              <span>Explore CRYSTAL</span>
              <ArrowUpRight />
            </button>
            <a href="#top" className="final-cta-replay">
              Replay the film
              <ArrowUpRight />
            </a>
          </motion.div>
        </motion.div>

        <motion.div
          className="final-cta-stage"
          style={{ y: stageY }}
          initial={{ opacity: 0, scale: 0.94 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 1.1, ease: EASE }}
        >
          <div className="final-arch">
            <span className="final-arch-glow" aria-hidden="true" />
            <span className="final-arch-rings" aria-hidden="true" />
            <span className="final-arch-ray" aria-hidden="true" />
            <span className="final-arch-floor" aria-hidden="true" />

            <motion.div className="final-arch-product" style={{ y: productY }}>
              <Purifier className="final-purifier" />
            </motion.div>

            <motion.div className="final-arch-glass-wrap" style={{ y: glassY }}>
              <GlassFigure className="final-glass" fill="60%" />
            </motion.div>

            <span className="final-arch-tag">
              CRYSTAL <i>·</i> COUNTERTOP PURIFIER
            </span>
          </div>

          <span className="final-stage-caption">Concept render · Features and specifications are placeholders</span>
        </motion.div>
      </div>
    </section>
  );
}
