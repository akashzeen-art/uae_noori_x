import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import MobileMenu from '../components/MobileMenu.jsx';
import Hero from '../components/Hero.jsx';
import ContentSections from '../components/ContentSections.jsx';
import ComingSoon from '../components/ComingSoon.jsx';
import { scrollToSection } from '../hooks/useSiteNav.js';

export default function HomePage() {
  const location = useLocation();
  const target = location.state?.scrollTo;

  useEffect(() => {
    if (!target) return;
    const timer = setTimeout(() => scrollToSection(target), 150);
    return () => clearTimeout(timer);
  }, [target]);

  return (
    <div className="page-wrap">
      <Navbar />
      <MobileMenu />
      <Hero onExplore={() => document.getElementById('premium-collection')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
      <div id="premium-collection">
        <ContentSections />
        <ComingSoon />
      </div>
    </div>
  );
}
