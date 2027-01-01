import { useCallback, useState } from "react";
import Nav from "./components/Nav.jsx";
import Hero from "./components/Hero.jsx";
import Difference from "./components/Difference.jsx";
import Inside from "./components/Inside.jsx";
import Lifestyle from "./components/Lifestyle.jsx";
import FinalCta from "./components/FinalCta.jsx";
import Footer from "./components/Footer.jsx";
import ProductModal from "./components/ProductModal.jsx";
import "./styles/hero.css";
import "./styles/hero3d.css";
import "./styles/sections.css";
import "./styles/chrome.css";

export default function App() {
  const [modalOpen, setModalOpen] = useState(false);
  const openModal = useCallback(() => setModalOpen(true), []);
  const closeModal = useCallback(() => setModalOpen(false), []);

  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Difference />
        <Inside />
        <Lifestyle />
        <FinalCta onExplore={openModal} />
      </main>
      <Footer onExplore={openModal} />
      <ProductModal open={modalOpen} onClose={closeModal} />
    </>
  );
}
