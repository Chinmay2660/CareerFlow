import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
type Theme = 'light' | 'dark';
interface ThemeContextType {
    /** what is actually showing */
    theme: Theme;
    /** what the user chose (system follows the device) */
    preference: ThemePreference;
    setPreference: (p: ThemePreference) => void;
    toggleTheme: () => void;
}
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);
const KEY = 'theme';
const systemTheme = (): Theme => (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

export function ThemeProvider({ children }: { children: ReactNode }) {
    const [preference, setPreferenceState] = useState<ThemePreference>(() => {
        try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' || v === 'system' ? v : 'system'; } catch { return 'system'; }
    });
    const [system, setSystem] = useState<Theme>(systemTheme);
    const theme: Theme = preference === 'system' ? system : preference;

    useEffect(() => {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const on = () => setSystem(mq.matches ? 'dark' : 'light');
        mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, []);
    useEffect(() => {
        const root = window.document.documentElement;
        root.classList.toggle('dark', theme === 'dark');
        root.style.backgroundColor = theme === 'dark' ? '#0B0F17' : '#ffffff';
    }, [theme]);

    const setPreference = useCallback((p: ThemePreference) => {
        setPreferenceState(p);
        try { localStorage.setItem(KEY, p); } catch { /* storage blocked */ }
    }, []);
    const value = useMemo(() => ({ theme, preference, setPreference, toggleTheme: () => setPreference(theme === 'dark' ? 'light' : 'dark') }), [theme, preference, setPreference]);
    return (<ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>);
}
export function useTheme() {
    const context = useContext(ThemeContext);
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}
