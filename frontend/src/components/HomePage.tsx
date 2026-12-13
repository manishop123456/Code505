import React from 'react';
import { HeroSection } from './HeroSection';
import { ProjectScrollShowcase } from './ProjectScrollShowcase';
import type { DashboardSection } from '../dashboard/types';

interface Props {
  onEnterApp: (section?: DashboardSection) => void;
}

const HomePage: React.FC<Props> = ({ onEnterApp }) => (
  <div id="top" className="bg-black min-h-screen">
    <HeroSection
      onStartChat={() => onEnterApp('overview')}
      onExploreNow={() =>
        document.getElementById('story')?.scrollIntoView({ behavior: 'smooth' })
      }
    />
    <ProjectScrollShowcase onOpenDashboard={(s) => onEnterApp(s ?? 'overview')} />
  </div>
);

export default HomePage;
