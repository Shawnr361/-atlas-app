import { useState } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider, QueryClient } from '@tanstack/react-query'
import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion'
import PageNotFound from './lib/PageNotFound';
import { AuthProvider } from '@/lib/AuthContext';
import ScrollToTop from './components/ScrollToTop';
import NavBar from '@/components/atlas/NavBar';
import CreatorBadge from '@/components/atlas/CreatorBadge';
import CursorGlow from '@/components/atlas/CursorGlow';
import ParticleBackground from '@/components/atlas/ParticleBackground';
import PageTransition from '@/components/atlas/PageTransition';
import { CreatorModeProvider } from '@/lib/CreatorModeContext';
import { AtlasSettingsProvider } from '@/lib/AtlasSettingsContext';
import CommandCenter from '@/pages/CommandCenter';
import GoalEngine from '@/pages/GoalEngine';
import SkillLibrary from '@/pages/SkillLibrary';
import MemoryInsights from '@/pages/MemoryInsights';
import OptimizationDashboard from '@/pages/OptimizationDashboard';
import VoiceChat from '@/pages/VoiceChat';
import AgentDashboard from '@/pages/AgentDashboard';
import MemoryExplorer from '@/pages/MemoryExplorer';
import EvolutionCenter from '@/pages/EvolutionCenter';
import CapabilityManager from '@/pages/CapabilityManager';
import PerformanceMonitor from '@/pages/PerformanceMonitor';
import KnowledgeGraph from '@/pages/KnowledgeGraph';
import ResearchLab from '@/pages/ResearchLab';
import PasscodeGate from '@/components/atlas/PasscodeGate';
import { syncFromServer } from '@/api/base44Client';
import { seedCoreRecords } from '@/lib/seedCore';
import { loadBrainModel } from '@/lib/brainModel';
import PageErrorBoundary from '@/components/atlas/PageErrorBoundary';
import ToolsPage from '@/pages/ToolsPage';
import Connections from '@/pages/Connections';
import Changelog from '@/pages/Changelog';
import QuantumLab from '@/pages/QuantumLab';
import AttentionPopup from '@/components/atlas/AttentionPopup';

const queryClient = new QueryClient();

const AuthenticatedApp = () => {
  return (
    <CreatorModeProvider>
      <AtlasSettingsProvider>
        <ParticleBackground />
        <div className="jarvis-scanline" />
        <CursorGlow />
        <NavBar />
        <CreatorBadge />
        <RoutesWithBoundary />
        <AttentionPopup />
      </AtlasSettingsProvider>
    </CreatorModeProvider>
  );
};

const RoutesWithBoundary = () => {
  const location = useLocation();
  return (
    <PageErrorBoundary resetKey={location.pathname}>
      <AnimatedRoutes />
    </PageErrorBoundary>
  );
};

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><CommandCenter /></PageTransition>} />
        <Route path="/goals" element={<PageTransition><GoalEngine /></PageTransition>} />
        <Route path="/skills" element={<PageTransition><SkillLibrary /></PageTransition>} />
        <Route path="/memory" element={<PageTransition><MemoryInsights /></PageTransition>} />
        <Route path="/optimization" element={<PageTransition><OptimizationDashboard /></PageTransition>} />
        <Route path="/voice" element={<PageTransition><VoiceChat /></PageTransition>} />
        <Route path="/agents" element={<PageTransition><AgentDashboard /></PageTransition>} />
        <Route path="/cognitive-memory" element={<PageTransition><MemoryExplorer /></PageTransition>} />
        <Route path="/evolution" element={<PageTransition><EvolutionCenter /></PageTransition>} />
        <Route path="/changelog" element={<PageTransition><Changelog /></PageTransition>} />
        <Route path="/quantum" element={<PageTransition><QuantumLab /></PageTransition>} />
        <Route path="/capabilities" element={<PageTransition><CapabilityManager /></PageTransition>} />
        <Route path="/performance" element={<PageTransition><PerformanceMonitor /></PageTransition>} />
        <Route path="/knowledge" element={<PageTransition><KnowledgeGraph /></PageTransition>} />
        <Route path="/research" element={<PageTransition><ResearchLab /></PageTransition>} />
        <Route path="/tools" element={<PageTransition><ToolsPage /></PageTransition>} />
        <Route path="/connections" element={<PageTransition><Connections /></PageTransition>} />
        <Route path="*" element={<PageTransition><PageNotFound /></PageTransition>} />
      </Routes>
    </AnimatePresence>
  );
};

function App() {
  const [unlocked, setUnlocked] = useState(false);
  if (!unlocked) {
    return <PasscodeGate onUnlock={() => { syncFromServer().then(() => Promise.all([seedCoreRecords(), loadBrainModel(), import('@/lib/connections').then((m) => m.listConnections()).catch(() => {})])).finally(() => setUnlocked(true)); }} />;
  }
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <Router>
          <ScrollToTop />
          <Routes>
            <Route path="/*" element={<AuthenticatedApp />} />
          </Routes>
          <Toaster />
        </Router>
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App
