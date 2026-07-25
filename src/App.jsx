import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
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

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[hsl(230,25%,6%)]">
        <div className="w-8 h-8 border-4 border-cyan-900 border-t-cyan-400 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <CreatorModeProvider>
      <AtlasSettingsProvider>
        <ParticleBackground />
        <div className="jarvis-scanline" />
        <CursorGlow />
        <NavBar />
        <CreatorBadge />
        <AnimatedRoutes />
      </AtlasSettingsProvider>
    </CreatorModeProvider>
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
        <Route path="/capabilities" element={<PageTransition><CapabilityManager /></PageTransition>} />
        <Route path="/performance" element={<PageTransition><PerformanceMonitor /></PageTransition>} />
        <Route path="/knowledge" element={<PageTransition><KnowledgeGraph /></PageTransition>} />
        <Route path="/research" element={<PageTransition><ResearchLab /></PageTransition>} />
        <Route path="*" element={<PageTransition><PageNotFound /></PageTransition>} />
      </Routes>
    </AnimatePresence>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
              <Route path="/*" element={<AuthenticatedApp />} />
            </Route>
          </Routes>
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App