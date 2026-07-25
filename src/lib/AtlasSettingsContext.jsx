import React, { createContext, useContext, useState, useCallback } from 'react';

const AtlasSettingsContext = createContext(null);

const DEFAULT_SETTINGS = {
  voiceType: 'female',           // 'female' | 'male'
  language: 'english',           // 'english' | 'yoruba' | 'hausa' | 'pidgin'
  responseSpeed: 'normal',       // 'slow' | 'normal' | 'fast'
  visualIntensity: 'medium',     // 'low' | 'medium' | 'high'
  showEvolutionStage: true,      // boolean
};

export function AtlasSettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  const updateSetting = useCallback((key, value) => {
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