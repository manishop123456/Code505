/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { HeroSection } from './components/HeroSection';
import { ProjectScrollShowcase } from './components/ProjectScrollShowcase';
import { DashboardApp } from './dashboard/DashboardApp';
import { DashboardSection } from './dashboard/types';

type AppRoute =
  | { view: 'landing' }
  | { view: 'dashboard'; section: DashboardSection };

const VALID_DASHBOARD_SECTIONS: DashboardSection[] = [
  'overview',
  'scan',
  'assistant',
  'reports',
  'history',
  'guide',
  'account',
  'faq',
  'model',
];

function parsePathToRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/dashboard') {
    return { view: 'dashboard', section: 'overview' };
  }
  if (clean.startsWith('/dashboard/')) {
    const seg = clean.slice('/dashboard/'.length).split('/')[0] as DashboardSection;
    if (VALID_DASHBOARD_SECTIONS.includes(seg)) {
      return { view: 'dashboard', section: seg };
    }
    return { view: 'dashboard', section: 'overview' };
  }
  return { view: 'landing' };
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parsePathToRoute(window.location.pathname)
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(parsePathToRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToPath = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(parsePathToRoute(path));
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const navigateToDashboard = useCallback(
    (section: DashboardSection = 'overview') => {
      navigateToPath(`/dashboard/${section}`);
    },
    [navigateToPath]
  );

  const returnToLanding = useCallback(() => {
    navigateToPath('/');
  }, [navigateToPath]);

  const scrollToLandingSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      {route.view === 'dashboard' ? (
        <DashboardApp
          section={route.section}
          onNavigateSection={navigateToDashboard}
          onReturnToLanding={returnToLanding}
        />
      ) : (
        <div id="top" className="min-h-screen bg-black text-white font-sans">
          <HeroSection
            onStartChat={() => navigateToDashboard('assistant')}
            onExploreNow={() => scrollToLandingSection('story')}
          />
          <ProjectScrollShowcase onOpenDashboard={navigateToDashboard} />
        </div>
      )}
    </MotionConfig>
  );
}

export default App;
