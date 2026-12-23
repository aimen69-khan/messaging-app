import { createContext, useContext, useEffect, useState } from 'react';

const SettingsContext = createContext(null);

const DEFAULTS = {
  soundEnabled: true,
  browserNotifications: false,
  toastNotifications: true,
  messagePreviewInToasts: true,
};

function loadSettings() {
  try {
    const raw = localStorage.getItem('pulsechat_settings');
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
  } catch (err) {
    return { ...DEFAULTS };
  }
}

/** Notification preferences (persisted locally per device). */
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings);

  useEffect(() => {
    localStorage.setItem('pulsechat_settings', JSON.stringify(settings));
  }, [settings]);

  const updateSetting = (key, value) => setSettings((prev) => ({ ...prev, [key]: value }));

  /** Asks the browser for notification permission; returns the result. */
  const requestBrowserPermission = async () => {
    if (!('Notification' in window)) return 'unsupported';
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    const granted = permission === 'granted';
    updateSetting('browserNotifications', granted);
    return permission;
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSetting, requestBrowserPermission }}>
      {children}
    </SettingsContext.Provider>
  );
}

export const useSettings = () => useContext(SettingsContext);
