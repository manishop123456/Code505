/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
const LandingPage = lazy(() => import('./landing/LandingPage'));
const HomePage = lazy(() => import('./components/HomePage'));
const DashboardApp = lazy(() =>
  import('./dashboard/DashboardApp').then((m) => ({ default: m.DashboardApp }))
);
import { DashboardSection } from './dashboard/types';

type AppRoute =
  | { view: 'landing' }
  | { view: 'protocol' }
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
  if (clean === '/protocol') return { view: 'protocol' };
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

  return (
    <MotionConfig reducedMotion="user">
      <Suspense fallback={<div className="min-h-screen bg-black" />}>
        {route.view === 'dashboard' ? (
          <DashboardApp
            section={route.section}
            onNavigateSection={navigateToDashboard}
            onReturnToLanding={returnToLanding}
          />
        ) : route.view === 'protocol' ? (
          <LandingPage onEnterApp={(section = 'overview') => navigateToDashboard(section)} />
        ) : (
          <HomePage onEnterApp={(section = 'overview') => navigateToDashboard(section)} />
        )}
      </Suspense>
    </MotionConfig>
  );
}

export default App;
