import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import kitchenImg from "../assets/lifestyle-kitchen.jpg";
import Purifier from "./Purifier.jsx";
import GlassFigure from "./GlassFigure.jsx";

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

const FEATURES = [
  {
    no: "01",
    title: "Quietly capable",
    text: "A calm presence on the counter. Everything it needs sits inside one considered form.",
  },
  {
    no: "02",
    title: "Made to be seen",
    text: "Pearl-white curves, an ocean-glass front and a thin seam of aqua light. No hiding under the sink.",
  },
  {
    no: "03",
    title: "Pure at a touch",
    text: "Place a glass. Let it fill. A small, satisfying ritual that makes water feel special again.",
  },
];

export default function Lifestyle() {
  const panelRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: panelRef, offset: ["start end", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["-5%", "5%"]);
  const imgScale = useTransform(scrollYProgress, [0, 0.5, 1], [1.12, 1.06, 1.1]);
  const productY = useTransform(scrollYProgress, [0, 1], ["7%", "-7%"]);
  const captionY = useTransform(scrollYProgress, [0, 1], ["22%", "-22%"]);

  return (
    <section id="living" className="living" aria-labelledby="living-title">
      <div className="living-inner">
        <div className="living-head">
          <div>
            <p className="section-tag">03 — Designed for better living</p>
            <motion.h2
              id="living-title"
              className="living-title"
              variants={heading}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.45 }}
            >
              <span className="line-mask">
                <motion.span className="line-inner" variants={lineUp}>
                  Designed for
                </motion.span>
              </span>
              <span className="line-mask">
                <motion.span className="line-inner" variants={lineUp}>
                  <em>better living.</em>
                </motion.span>
              </span>
            </motion.h2>
          </div>

          <motion.div
            className="living-intro"
            variants={heading}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.5 }}
          >
            <motion.p variants={fadeUp}>
              The best appliances don&apos;t ask for attention. They simply make the room feel more complete.
            </motion.p>
            <motion.p variants={fadeUp}>
              CRYSTAL is shaped to sit proudly on the counter: soft where it should be, precise where it matters, and
              calm from every angle.
            </motion.p>
          </motion.div>
        </div>

        <div ref={panelRef} className="living-panel">
          <motion.img
            className="living-media-img"
            src={kitchenImg}
            alt="A bright modern kitchen with a window, stone counter and chrome tap"
            style={{ y: imgY, scale: imgScale }}
            draggable="false"
          />
          <div className="living-panel-tint" aria-hidden="true" />
          <div className="living-panel-grain" aria-hidden="true" />

          <motion.div className="living-product" style={{ y: productY }}>
            <Purifier className="living-purifier" />
            <GlassFigure className="living-glass" fill="60%" />
          </motion.div>

          <motion.div className="living-caption" style={{ y: captionY }}>
            <span className="living-caption-kicker">THE COUNTERTOP PIECE</span>
            <p>
              “Space to breathe.
              <br />
              Room to live.”
            </p>
          </motion.div>

          <span className="living-panel-tag">CRYSTAL · IN SITU</span>
        </div>

        <motion.div
          className="living-features"
          variants={heading}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.3 }}
        >
          {FEATURES.map((f) => (
            <motion.article key={f.no} className="living-feature" variants={fadeUp}>
              <span className="living-feature-no">{f.no}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </motion.article>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
