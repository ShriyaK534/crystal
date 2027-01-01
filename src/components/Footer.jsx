import { ArrowUpRight, CrystalMark } from "./Icons.jsx";

export default function Footer({ onExplore }) {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div className="footer-brand">
          <a className="brand brand--footer" href="#top" aria-label="CRYSTAL — back to top">
            <CrystalMark className="brand-mark" />
            <span className="brand-word">CRYSTAL</span>
          </a>
          <p>
            Purity, perfected.
            <br />
            A quieter ritual, every day.
          </p>
        </div>

        <div className="footer-cols">
          <div className="footer-col">
            <h4>Explore</h4>
            <a href="#difference">The difference</a>
            <a href="#inside">Inside CRYSTAL</a>
            <a href="#living">Designed for living</a>
            <a href="#top">Back to the film</a>
          </div>
          <div className="footer-col">
            <h4>CRYSTAL</h4>
            <button type="button" onClick={onExplore} className="footer-link-btn">
              Explore the purifier <ArrowUpRight />
            </button>
            <a href="#discover">Make every drop count</a>
            <span className="footer-muted">Countertop water purifier</span>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© 2026 CRYSTAL. Concept experience.</span>
        <span className="footer-note">
          Visuals are illustrative. Layer names, features and specifications are placeholders until final product details are confirmed.
        </span>
        <span className="footer-credit">
          Kitchen photography: Max Vakhtbovych via Pexels. Glass photography: Engin Akyurt via Pexels.
        </span>
      </div>
    </footer>
  );
}
