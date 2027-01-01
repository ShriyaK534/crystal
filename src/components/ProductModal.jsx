import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Purifier from "./Purifier.jsx";
import GlassFigure from "./GlassFigure.jsx";
import { ArrowUpRight, CloseIcon } from "./Icons.jsx";

const POINTS = [
  "Multi-stage filtration architecture",
  "Ocean-glass front with an aqua light seam",
  "Top intake basin and chrome dispensing spout",
  "Sculpted to stay in plain sight",
];

export default function ProductModal({ open, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add("is-locked");
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const timer = window.setTimeout(() => closeRef.current?.focus(), 120);
    return () => {
      document.body.classList.remove("is-locked");
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(timer);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <motion.button
            type="button"
            className="modal-backdrop"
            aria-label="Close product details"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          <motion.div
            className="modal-panel"
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 26, scale: 0.98 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <button ref={closeRef} type="button" className="modal-close" onClick={onClose} aria-label="Close product details">
              <CloseIcon />
            </button>

            <div className="modal-visual" aria-hidden="true">
              <span className="modal-glow" />
              <span className="modal-ring" />
              <Purifier className="modal-purifier" />
              <GlassFigure className="modal-glass" fill="58%" />
              <span className="modal-visual-tag">CRYSTAL · Concept render</span>
            </div>

            <div className="modal-copy">
              <p className="section-tag">CRYSTAL COUNTERTOP PURIFIER</p>
              <h2 id="modal-title">
                A quieter kind of <em>pure.</em>
              </h2>
              <p className="modal-lead">
                A considered purifier that turns an everyday glass of water into a small moment of calm.
              </p>

              <ul className="modal-list">
                {POINTS.map((point, i) => (
                  <li key={point}>
                    <span>0{i + 1}</span>
                    {point}
                  </li>
                ))}
              </ul>

              <p className="modal-note">
                Specifications and performance details are placeholders and will be confirmed at launch. Visuals are
                concept renders.
              </p>

              <div className="modal-actions">
                <button type="button" className="btn btn--primary" onClick={onClose}>
                  <span>Back to the story</span>
                  <ArrowUpRight />
                </button>
                <a href="#inside" className="btn btn--outline" onClick={onClose}>
                  See inside CRYSTAL
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
