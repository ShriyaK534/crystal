import { Component, Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createController } from "../hero3d/controller.js";
import { ArrowDown, ArrowUpRight } from "./Icons.jsx";

gsap.registerPlugin(ScrollTrigger);

const Hero3D = lazy(() => import("../hero3d/Hero3D.jsx"));

const SCENES = [
  { label: "The glass", short: "Glass" },
  { label: "The microscopic truth", short: "Microscope" },
  { label: "The transformation", short: "Transform" },
  { label: "Purity, perfected", short: "CRYSTAL" },
];

/* ---------- 3D capability check ---------- */
function detect3D() {
  if (typeof window === "undefined") return { ok: false, quality: "high" };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return { ok: false, quality: "high" };
  // URL overrides: ?quality=medium for weak GPUs, ?quality=test for automated checks.
  const forced = new URLSearchParams(window.location.search).get("quality");
  if (forced === "medium") return { ok: true, quality: "medium" };
  if (forced === "test") return { ok: true, quality: "test" };
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return { ok: false, quality: "high" };
    // A software renderer (SwiftShader, llvmpipe, etc.) cannot run the scene smoothly: use the static hero.
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(rendererName)) {
      return { ok: false, quality: "high" };
    }
    const mem = navigator.deviceMemory;
    if (typeof mem === "number" && mem < 1.5) return { ok: false, quality: "high" };
    const cores = navigator.hardwareConcurrency || 4;
    if (cores <= 1) return { ok: false, quality: "high" };
    const low =
      cores <= 4 ||
      (typeof mem === "number" && mem <= 2) ||
      window.matchMedia("(pointer: coarse)").matches;
    return { ok: true, quality: low ? "medium" : "high" };
  } catch {
    return { ok: false, quality: "high" };
  }
}

class SceneBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    if (this.props.onFail) this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/* ---------- Static fallback: no WebGL, low memory, reduced motion ---------- */
function HeroFallback() {
  return (
    <section id="top" className="hero hero--fallback" aria-label="CRYSTAL — Purity, perfected">
      <div className="hero-fallback">
        <img
          className="hero-fallback__img"
          src="/hero-fallback.jpg"
          alt="CRYSTAL countertop purifier dispensing purified water into a clear glass"
        />
        <div className="hero-fallback__copy">
          <p className="final-kicker">THE CRYSTAL COUNTERTOP PURIFIER</p>
          <h1 className="final-title">CRYSTAL</h1>
          <p className="final-tagline">Purity, perfected.</p>
          <div className="final-btn-wrap">
            <a className="btn btn--primary" href="#difference">
              <span>Discover CRYSTAL</span>
              <ArrowUpRight />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Interactive 3D hero ---------- */
function HeroInteractive({ quality, onFail }) {
  const heroRef = useRef(null);
  const pinRef = useRef(null);
  const veilRef = useRef(null);
  const scrimRef = useRef(null);
  const scene1CopyRef = useRef(null);
  const scene3CopyRef = useRef(null);
  const microCopyRef = useRef(null);
  const microKickerRef = useRef(null);
  const microTitleRef = useRef(null);
  const microSubRef = useRef(null);
  const microBodyRef = useRef(null);
  const finalCopyRef = useRef(null);
  const finalKickerRef = useRef(null);
  const finalTitleRef = useRef(null);
  const finalTaglineRef = useRef(null);
  const finalBtnWrapRef = useRef(null);
  const finalBtnRef = useRef(null);

  const ctl = useMemo(() => createController(), []);
  const [finalLive, setFinalLive] = useState(false);
  const [inView, setInView] = useState(true);

  // Stop rendering the 3D scene while the visitor is reading the sections below the hero.
  useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.01 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useLayoutEffect(() => {
    const pin = pinRef.current;
    const ctx = gsap.context(() => {
      const stopChars = microTitleRef.current.querySelectorAll(".stop-char");
      const finalChars = finalTitleRef.current.querySelectorAll(".final-char");

      /* ---------- initial overlay states ---------- */
      gsap.set(microCopyRef.current, { autoAlpha: 0 });
      gsap.set(scrimRef.current, { autoAlpha: 0 });
      gsap.set(veilRef.current, { opacity: 0, backgroundColor: "#041a22" });
      gsap.set(scene3CopyRef.current, { opacity: 0, y: 20 });
      gsap.set([finalKickerRef.current, finalTaglineRef.current, finalBtnWrapRef.current], { opacity: 0, y: 16 });
      gsap.set(finalKickerRef.current, { y: 10 });
      gsap.set(finalChars, { yPercent: 115, opacity: 0 });

      let currentScene = 0;
      let liveState = false;

      const update = (self) => {
        const p = self.progress;
        pin.style.setProperty("--hp", p.toFixed(4));
        const scene = p < 0.3 ? 1 : p < 0.51 ? 2 : p < 0.795 ? 3 : 4;
        if (scene !== currentScene) {
          currentScene = scene;
          pin.dataset.scene = String(scene);
          document.querySelector(".site-nav")?.classList.toggle("nav--light", scene === 2);
        }
        const live = p >= 0.935;
        if (live !== liveState) {
          liveState = live;
          setFinalLive(live);
          const btn = finalBtnRef.current;
          if (btn) {
            btn.classList.toggle("is-dormant", !live);
            if (live) btn.setAttribute("href", "#difference");
            else btn.removeAttribute("href");
            btn.setAttribute("aria-disabled", String(!live));
          }
        }
      };

      pin.dataset.scene = "1";
      pin.style.setProperty("--hp", "0");

      /* ---------- master scroll timeline: 0 -> 100 ---------- */
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: heroRef.current,
          start: "top top",
          end: () => `+=${window.innerHeight * 5.6}`,
          pin: pinRef.current,
          scrub: 1,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: update,
        },
      });

      const cam = ctl.cam;

      /* ===== 1 · KITCHEN: slow push-in while the glass fills ===== */
      tl.to(cam, { x: 0.04, y: 1.3, z: 3.35, tx: 0.26, ty: 0.94, tz: 0.06, duration: 23, ease: "sine.inOut" }, 0)
        .to(ctl, { kFill: 0.72, duration: 16.8, ease: "sine.inOut" }, 4.6)
        .to(ctl, { tap: 1, duration: 1.8, ease: "power2.out" }, 3.4)
        .to(ctl, { tap: 0, duration: 1.6, ease: "power1.in" }, 21.2)
        .to(scene1CopyRef.current, { opacity: 0, y: -28, filter: "blur(6px)", duration: 5.6, ease: "power2.in" }, 11.6)

        /* ===== Dive into the water ===== */
        .to(cam, { x: 0.0, y: 1.02, z: 2.05, tx: 0.03, ty: 0.72, tz: 0.1, fov: 31, duration: 3.6, ease: "power1.in" }, 23)
        .to(ctl, { fog: 1, duration: 2.4, ease: "power1.inOut" }, 27.0)
        .to(ctl, { micro: 1, duration: 2.2, ease: "power1.inOut" }, 27.2)
        .to(cam, { x: 0.1, y: -34.2, z: 6.4, tx: 0.2, ty: -39.9, tz: -2.2, fov: 36, duration: 3.2, ease: "power2.inOut" }, 26.6)
        .to(veilRef.current, { opacity: 1, duration: 2.2, ease: "power1.inOut" }, 26.6)
        .to(veilRef.current, { opacity: 0, duration: 2.4, ease: "power1.inOut" }, 29.6)

        /* ===== 2 · MICROSCOPIC WORLD ===== */
        .to(cam, { x: -0.5, y: -39.8, z: 3.6, tx: 0.45, ty: -40.25, tz: -3.0, duration: 10, ease: "sine.inOut" }, 29.8)
        .to(cam, { x: 0.85, y: -40.2, z: 1.9, tx: 0.1, ty: -40.4, tz: -4.4, duration: 9.4, ease: "sine.inOut" }, 39.8)
        .to(scrimRef.current, { autoAlpha: 1, duration: 2.2, ease: "power1.inOut" }, 28.4)
        .to(microCopyRef.current, { autoAlpha: 1, duration: 0.9, ease: "none" }, 28.6)
        .fromTo(microKickerRef.current, { autoAlpha: 0, x: -24 }, { autoAlpha: 1, x: 0, duration: 2.2, ease: "power2.out" }, 29.2)
        .fromTo(
          stopChars,
          { yPercent: 115, rotate: 8, autoAlpha: 0 },
          { yPercent: 0, rotate: 0, autoAlpha: 1, duration: 3.8, ease: "back.out(1.2)", stagger: 0.5 },
          29.8
        )
        .fromTo(microSubRef.current, { yPercent: 112, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 3.2, ease: "power3.out" }, 33.8)
        .fromTo(microBodyRef.current, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 2.4, ease: "power2.out" }, 36.4)
        .to(microCopyRef.current, { autoAlpha: 0, y: -40, duration: 3.6, ease: "power2.in" }, 44.8)
        .to(scrimRef.current, { autoAlpha: 0, duration: 2.6, ease: "power1.inOut" }, 47.8)

        /* ===== Return to the kitchen ===== */
        .to(ctl, { fog: 0, duration: 2.6, ease: "power1.inOut" }, 49.6)
        .to(ctl, { micro: 0, duration: 2.6, ease: "power1.inOut" }, 49.4)
        .to(veilRef.current, { opacity: 1, duration: 1.8, ease: "power1.inOut" }, 48.9)
        .to(cam, { x: 0.15, y: 1.32, z: 4.3, tx: 0.52, ty: 0.94, tz: 0.0, fov: 33, duration: 2.2, ease: "power2.inOut" }, 49.4)
        .to(veilRef.current, { opacity: 0, duration: 2.6, ease: "power1.inOut" }, 51.4)

        /* ===== 3 · THE TRANSFORMATION ===== */
        .to(cam, { x: 0.26, y: 1.2, z: 3.95, tx: 0.62, ty: 0.92, tz: 0, fov: 32, duration: 3.8, ease: "sine.inOut" }, 51.6)
        .to(scene3CopyRef.current, { opacity: 1, y: 0, duration: 3.2, ease: "power2.out" }, 54.6)
        // The glass lifts by itself, glides right, settles, tilts and pours.
        .to(ctl.kGlass, { y: 1.88, x: 0.4, z: -0.05, duration: 3.2, ease: "power2.out" }, 55.4)
        // Glass floats up beside the purifier's top and settles above the intake basin.
        .to(ctl.kGlass, { x: 0.85, y: 1.78, z: 0.22, duration: 5.8, ease: "power2.inOut" }, 58.6)
        .to(ctl.kGlass, { y: 1.73, duration: 2.4, ease: "power1.inOut" }, 64.4)
        .to(cam, { x: 0.66, y: 1.95, z: 4.7, tx: 1.2, ty: 1.72, tz: -0.04, duration: 9, ease: "sine.inOut" }, 55.4)
        .to(scene3CopyRef.current, { opacity: 0, y: -16, duration: 3.2, ease: "power2.in" }, 65.2)
        .to(cam, { x: 0.56, y: 2.16, z: 4.55, tx: 1.18, ty: 1.84, tz: -0.08, duration: 5.8, ease: "sine.inOut" }, 64.4)
        .to(ctl.kGlass, { tilt: -1.02, duration: 2.8, ease: "power2.inOut" }, 66.6)
        .to(cam, { x: 0.44, y: 2.04, z: 4.3, tx: 1.2, ty: 1.78, tz: -0.08, fov: 32, duration: 6, ease: "sine.inOut" }, 70.2)
        .to(ctl, { pour: 1, duration: 1.2, ease: "power2.out" }, 69.0)
        .to(ctl, { kFill: 0.06, duration: 5.0, ease: "power1.inOut" }, 69.8)
        .to(ctl.kGlass, { tilt: 0, duration: 2.4, ease: "power2.inOut" }, 75.3)
        .to(ctl, { pour: 0, duration: 1.2, ease: "power1.in" }, 74.7)
        .to(cam, { x: 0.16, y: 1.55, z: 4.6, tx: 0.86, ty: 1.16, tz: 0.0, fov: 33, duration: 4.4, ease: "power2.inOut" }, 76.2)
        .to(ctl.kGlass, { x: 0.62, y: 0, z: 0.1, duration: 3.6, ease: "power2.inOut" }, 76.6)

        /* ===== 4 · STUDIO REVEAL (cut hidden by a soft veil) ===== */
        .set(veilRef.current, { backgroundColor: "#eaf6f9" }, 79.6)
        .to(veilRef.current, { opacity: 1, duration: 1.2, ease: "power1.inOut" }, 80.0)
        .to(cam, { x: 40.04, y: 1.62, z: 8.2, tx: 40.16, ty: 1.38, tz: 0.3, fov: 32, duration: 1.4, ease: "none" }, 80.8)
        .to(veilRef.current, { opacity: 0, duration: 2.4, ease: "power1.inOut" }, 82.0)
        // Side view of the purifier dispensing into the glass: stream and glass in profile.
        .to(cam, { x: 36.05, y: 1.38, z: 3.65, tx: 40.0, ty: 1.06, tz: 0.62, duration: 2.8, ease: "sine.inOut" }, 81.4)
        .to(ctl, { disp: 1, duration: 0.9, ease: "power2.out" }, 83.6)
        .to(ctl, { sFill: 0.62, duration: 7.2, ease: "sine.inOut" }, 84.4)
        .to(cam, { x: 36.5, y: 1.42, z: 3.3, tx: 40.0, ty: 1.05, tz: 0.66, duration: 6.2, ease: "sine.inOut" }, 84.4)
        .to(cam, { x: 40.12, y: 1.49, z: 7.05, tx: 40.2, ty: 1.42, tz: 0.36, duration: 3.6, ease: "sine.inOut" }, 91.2)
        .to(ctl, { disp: 0, duration: 1.2, ease: "power1.in" }, 91.2)
        .to(ctl.sGlass, { x: 40.82, z: 1.62, scale: 1.16, duration: 5.4, ease: "power3.inOut" }, 92.0)
        .to(ctl.sGlass, { tilt: -0.04, duration: 4.4, ease: "sine.inOut" }, 92.4)
        .to(finalKickerRef.current, { opacity: 1, y: 0, duration: 2.4, ease: "power2.out" }, 84.4)
        .to(finalChars, { yPercent: 0, opacity: 1, duration: 2.8, ease: "power4.out", stagger: 0.22 }, 85.2)
        .to(finalTaglineRef.current, { opacity: 1, y: 0, duration: 3, ease: "power2.out" }, 91.0)
        .to(finalBtnWrapRef.current, { opacity: 1, y: 0, duration: 2.4, ease: "power2.out" }, 92.8)
        .to({}, { duration: 0.2 }, 99.8);

      // Debug hook used by the screenshot checks; stripped from production builds.
      if (import.meta.env.DEV) pin.__tl = tl;

      return () => {
        delete pin.__tl;
        pin.dataset.scene = "1";
        document.querySelector(".site-nav")?.classList.remove("nav--light");
      };
    }, heroRef);

    return () => ctx.revert();
  }, [ctl, setFinalLive]);

  return (
    <section ref={heroRef} id="top" className="hero hero--3d" aria-label="CRYSTAL — Purity, perfected">
      <div ref={pinRef} className="hero-pin" data-scene="1">
        <div className="hero-canvas" aria-hidden="true">
          <SceneBoundary onFail={onFail}>
            <Suspense fallback={null}>
              <Hero3D ctl={ctl} quality={quality} active={inView} onContextLost={onFail} />
            </Suspense>
          </SceneBoundary>
        </div>

        <div ref={scrimRef} className="micro-scrim" aria-hidden="true" />
        <div ref={veilRef} className="hero-veil" aria-hidden="true" />

        {/* Scene 1 copy */}
        <div ref={scene1CopyRef} className="s1-copy">
          <p className="eyebrow eyebrow--ink">A CRYSTAL FILM&nbsp;&nbsp;·&nbsp;&nbsp;01</p>
          <h2 className="s1-title">
            It looks clear.
            <br />
            <em>Look deeper.</em>
          </h2>
          <p className="s1-body">The story of pure water begins with what you cannot see.</p>
          <span className="s1-line" aria-hidden="true" />
        </div>

        {/* Scene 2 copy */}
        <div ref={microCopyRef} className="micro-copy" aria-hidden="true">
          <p ref={microKickerRef} className="micro-kicker">
            <span className="micro-pulse" />
            WHAT YOUR TAP DOESN&apos;T SHOW YOU
          </p>
          <h2 ref={microTitleRef} className="micro-title" aria-label="Stop! You're drinking that.">
            <span className="stop-row" aria-hidden="true">
              {"STOP!".split("").map((c, i) => (
                <span className="stop-mask" key={i}>
                  <span className={`stop-char ${c === "!" ? "stop-char--bang" : ""}`}>{c}</span>
                </span>
              ))}
            </span>
            <span className="micro-sub-mask" aria-hidden="true">
              <span ref={microSubRef} className="micro-sub">
                YOU&apos;RE DRINKING THAT.
              </span>
            </span>
          </h2>
          <p ref={microBodyRef} className="micro-body">
            Some contaminants are far too small to see. Not every microorganism is harmful — but clear water
            deserves a closer look.
          </p>
        </div>

        {/* Scene 3 copy */}
        <div ref={scene3CopyRef} className="s3-copy">
          <p className="eyebrow eyebrow--ink">03 — THE TRANSFORMATION</p>
          <h2>
            From glass
            <br />
            to <em>CRYSTAL.</em>
          </h2>
          <p>No hands. No fuss. Just water moving towards something better.</p>
        </div>

        {/* Final copy */}
        <div ref={finalCopyRef} className="final-copy">
          <p ref={finalKickerRef} className="final-kicker">
            THE CRYSTAL COUNTERTOP PURIFIER
          </p>
          <h1 ref={finalTitleRef} className="final-title" aria-label="CRYSTAL">
            {"CRYSTAL".split("").map((c, i) => (
              <span className="final-mask" key={i} aria-hidden="true">
                <span className="final-char">{c}</span>
              </span>
            ))}
          </h1>
          <p ref={finalTaglineRef} className="final-tagline">
            Purity, perfected.
          </p>
          <div ref={finalBtnWrapRef} className="final-btn-wrap">
            <a
              ref={finalBtnRef}
              className={`btn btn--primary ${finalLive ? "" : "is-dormant"}`}
              href={finalLive ? "#difference" : undefined}
              aria-disabled={!finalLive}
              onClick={(e) => {
                if (!finalLive) e.preventDefault();
              }}
            >
              <span>Discover CRYSTAL</span>
              <ArrowUpRight />
            </a>
          </div>
        </div>

        {/* HUD */}
        <div className="hero-hud" aria-hidden="true">
          <div className="hud-current">
            {SCENES.map((s, i) => (
              <div key={s.label} className={`hud-scene hud-scene--${i + 1}`}>
                <span className="hud-num">0{i + 1}</span>
                <span className="hud-label">{s.label}</span>
              </div>
            ))}
          </div>
          <div className="hud-meter">
            <span className="hud-meter-line">
              <span className="hud-meter-fill" />
            </span>
            <span className="hud-cue">
              Scroll to discover <ArrowDown />
            </span>
          </div>
          <div className="hud-steps">
            {SCENES.map((s, i) => (
              <span key={s.label} className={`hud-step hud-step--${i + 1}`}>
                {s.short}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Hero() {
  const [state, setState] = useState(() => {
    const d = detect3D();
    return { mode: d.ok ? "3d" : "fallback", quality: d.quality };
  });

  if (state.mode === "fallback") return <HeroFallback />;
  if (state.mode === "checking") {
    return (
      <section id="top" className="hero hero--3d" aria-label="CRYSTAL — Purity, perfected">
        <div className="hero-pin" />
      </section>
    );
  }
  return <HeroInteractive quality={state.quality} onFail={() => setState((s) => ({ ...s, mode: "fallback" }))} />;
}
