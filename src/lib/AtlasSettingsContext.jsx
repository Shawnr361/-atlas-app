import React, { createContext, useContext, useState, useCallback } from 'react';

const AtlasSettingsContext = createContext(null);

const DEFAULT_SETTINGS = {
  voiceType: 'female',           // 'female' | 'male'
  language: 'mixed',             // 'mixed' | 'english' | 'yoruba' | 'hausa' | 'pidgin'
  responseSpeed: 'normal',       // 'slow' | 'normal' | 'fast'
  visualIntensity: 'medium',     // 'low' | 'medium' | 'high'
  showEvolutionStage: true,      // boolean
};

function initialSettings() {
  // Load the saved language so the prompt builders (which read localStorage)
  // and the UI stay in step across reloads.
  try {
    if (typeof localStorage !== 'undefined') {
      const lang = localStorage.getItem('atlas_language');
      if (lang) return { ...DEFAULT_SETTINGS, language: lang };
    }
  } catch { /* no localStorage */ }
  return DEFAULT_SETTINGS;
}

export function AtlasSettingsProvider({ children }) {
  const [settings, setSettings] = useState(initialSettings);

  const updateSetting = useCallback((key, value) => {
    // Language is persisted so localFallback's prompt builders can read it.
    if (key === 'language') {
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem('atlas_language', value);
      } catch { /* ignore */ }
    }
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  return (
    <AtlasSettingsContext.Provider value={{ settings, updateSetting }}>
      {children}
    </AtlasSettingsContext.Provider>
  );
}

export function useAtlasSettings() {
  const ctx = useContext(AtlasSettingsContext);
  if (!ctx) return { settings: DEFAULT_SETTINGS, updateSetting: () => {} };
  return ctx;
}