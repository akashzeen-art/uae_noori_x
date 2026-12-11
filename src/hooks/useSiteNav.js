import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

export function scrollToSection(id) {
  if (!id || id === 'top') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Page navigation that keeps ?serviceid=&msisdn= (kept up to date outside the router by syncUrlParams). */
export default function useSiteNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const go = useCallback((path, state) => {
    navigate({ pathname: path, search: window.location.search }, { state });
    window.scrollTo(0, 0);
  }, [navigate]);

  const goToSection = useCallback((id) => {
    if (pathname === '/') scrollToSection(id);
    else go('/', { scrollTo: id });
  }, [pathname, go]);

  const goProfile = useCallback(() => go('/profile'), [go]);

  return { go, goToSection, goProfile, pathname };
}
