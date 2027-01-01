import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import PartArt from "./ExplodedParts.jsx";

gsap.registerPlugin(ScrollTrigger);

const LAYERS = [
  {
    id: "intake",
    no: "01",
    name: "Intake basin",
    desc: "A recessed top basin, ringed in chrome. Untreated water enters here.",
    top: 3,
    width: "32%",
    tag: "INTAKE",
  },
  {
    id: "sediment",
    no: "02",
    name: "Sediment layer",
    desc: "The first stage in this illustrated flow path. A pleated barrier for larger suspended particles.",
    top: 16.2,
    width: "44%",
    tag: "SEDIMENT",
  },
  {
    id: "carbon",
    no: "03",
    name: "Carbon layer",
    desc: "A carbon polishing stage, shown here as the second filtration layer.",
    top: 29.4,
    width: "44%",
    tag: "CARBON",
  },
  {
    id: "ro",
    no: "04",
    name: "RO membrane",
    desc: "The heart of the concept: a fine separation stage, represented as a wound membrane cartridge.",
    top: 42.6,
    width: "44%",
    tag: "RO MEMBRANE",
  },
  {
    id: "mineral",
    no: "05",
    name: "Mineral polish",
    desc: "A finishing stage for taste, shown as a translucent mineral cartridge.",
    top: 55.8,
    width: "44%",
    tag: "MINERAL",
  },
  {
    id: "uv",
    no: "06",
    name: "UV clarity ring",
    desc: "A light-based clarity stage, shown here as a glowing ring around the flow path.",
    top: 69,
    width: "38%",
    tag: "UV RING",
  },
  {
    id: "shell",
    no: "07",
    name: "Outer shell",
    desc: "Pearl-white body with an ocean-glass front. Designed to sit in plain sight.",
    top: 82,
    width: "52%",
    tag: "SHELL",
  },
];

const STEP_LENGTH = 1.05;

export default function Inside() {
  const trackRef = useRef(null);
  const pinRef = useRef(null);
  const stageRef = useRef(null);
  const listRef = useRef(null);

  useLayoutEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const list = listRef.current;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const layers = Array.from(stage.querySelectorAll(".ex-layer"));
        const items = Array.from(list.querySelectorAll(".inside-item"));
        const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });

        tl.to({}, { duration: 0.3 });
        layers.forEach((el, i) => {
          const top = parseFloat(el.dataset.top);
          tl.fromTo(
            el,
            {
              y: () => el.parentElement.clientHeight * (0.5 - top / 100) - el.offsetHeight / 2,
              scale: 0.9,
              opacity: 0,
            },
            { y: 0, scale: 1, opacity: 1, duration: 1.1 },
            0.3 + i * STEP_LENGTH
          ).fromTo(
            el.querySelector(".ex-tag"),
            { opacity: 0, x: -10 },
            { opacity: 1, x: 0, duration: 0.45, ease: "power1.out" },
            0.75 + i * STEP_LENGTH
          );
        });
        tl.to({}, { duration: 1.1 });
        const total = tl.duration();

        let active = -1;
        const setActive = (idx) => {
          if (idx === active) return;
          active = idx;
          items.forEach((it, i) => it.classList.toggle("is-active", i === idx));
          layers.forEach((l, i) => l.classList.toggle("is-active", i === idx));
          stage.dataset.active = String(idx + 1);
          const num = stage.querySelector(".stage-active-num");
          if (num) num.textContent = String(idx + 1).padStart(2, "0");
        };
        setActive(0);

        const st = ScrollTrigger.create({
          trigger: track,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.5,
          animation: tl,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = self.progress;
            stage.style.setProperty("--ex-progress", p.toFixed(4));
            const idx = Math.min(LAYERS.length - 1, Math.max(0, Math.floor((p * total - 0.55) / STEP_LENGTH)));
            setActive(idx);
          },
        });

        return () => {
          st.kill();
        };
      });

      // Reduced motion: show every layer, fully separated.
      mm.add("(prefers-reduced-motion: reduce)", () => {
        const layers = Array.from(stage.querySelectorAll(".ex-layer"));
        const items = Array.from(list.querySelectorAll(".inside-item"));
        layers.forEach((el) => {
          el.classList.add("is-active");
          el.querySelector(".ex-tag")?.style.setProperty("opacity", "1");
        });
        items.forEach((it) => it.classList.add("is-active"));
        stage.style.setProperty("--ex-progress", "1");
      });
    }, trackRef);

    return () => ctx.revert();
  }, []);

  const goToLayer = (index) => {
    const track = trackRef.current;
    if (!track) return;
    const total = track.offsetHeight - window.innerHeight;
    const tlTotal = 0.3 + (LAYERS.length - 1) * STEP_LENGTH + 1.1 + 1.1;
    const time = 0.3 + index * STEP_LENGTH + 0.75;
    const frac = Math.min(0.9, Math.max(0.04, time / tlTotal));
    const top = track.getBoundingClientRect().top + window.scrollY + total * frac;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  };

  return (
    <section id="inside" className="inside" aria-labelledby="inside-title">
      <div ref={trackRef} className="inside-track">
        <div ref={pinRef} className="inside-pin">
          <div className="inside-glow inside-glow--a" aria-hidden="true" />
          <div className="inside-glow inside-glow--b" aria-hidden="true" />
          <div className="inside-grid" aria-hidden="true" />

          <div className="inside-head">
            <p className="section-tag section-tag--light">02 — Inside CRYSTAL</p>
            <h2 id="inside-title" className="inside-title">
              Pure, <em>by design.</em>
            </h2>
            <p className="inside-lead">
              Seven layers. One calm, considered flow. Scroll to separate the purifier and see what sits beneath the
              pearl-white shell.
            </p>
            <p className="inside-note">
              Illustrative architecture. Layer names, order and specifications are placeholders until final product
              details are confirmed.
            </p>
          </div>

          <div ref={stageRef} className="inside-stage" data-active="1">
            <div className="stage-glow" aria-hidden="true" />
            <div className="stage-ring" aria-hidden="true" />
            <div className="stage-ray" aria-hidden="true" />
            <div className="stage-corners" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="stage-meta stage-meta--top" aria-hidden="true">
              <span>FIG. 02 — EXPLODED ARCHITECTURE</span>
              <span>CRYSTAL / COUNTERTOP</span>
            </div>
            <div className="stage-floor" aria-hidden="true" />
            <div className="exploded">
              {LAYERS.map((layer) => (
                <div
                  key={layer.id}
                  className="ex-layer"
                  data-top={layer.top}
                  style={{
                    top: `${layer.top}%`,
                    left: `calc(50% - ${layer.width} / 2)`,
                    width: layer.width,
                  }}
                >
                  <PartArt type={layer.id} />
                  <span className="ex-tag">
                    <i>{layer.no}</i>
                    {layer.tag}
                  </span>
                </div>
              ))}
            </div>
            <div className="stage-meta stage-meta--bottom" aria-hidden="true">
              <span>CONCEPT RENDER</span>
              <span>
                <b className="stage-active-num">01</b> / 07
              </span>
            </div>
          </div>

          <ol ref={listRef} className="inside-list">
            {LAYERS.map((layer, i) => (
              <li key={layer.id}>
                <button type="button" className="inside-item" onClick={() => goToLayer(i)} aria-label={`Show ${layer.name} in the exploded view`}>
                  <span className="inside-num">{layer.no}</span>
                  <span className="inside-item-body">
                    <span className="inside-name">{layer.name}</span>
                    <span className="inside-desc">{layer.desc}</span>
                  </span>
                  <span className="inside-item-mark" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
