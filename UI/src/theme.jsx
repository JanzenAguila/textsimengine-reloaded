import React, { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';

const storageKey = 'textsimengine.theme';
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const ThemeContext = createContext(null);

function normalizeTheme(value) {
    return value === 'light' || value === 'dark' ? value : 'system';
}

function readTheme() {
    try {
        return normalizeTheme(window.localStorage.getItem(storageKey));
    } catch {
        return 'system';
    }
}

export function ThemeProvider({ children }) {
    const [preference, setPreference] = useState(readTheme);
    const [systemDark, setSystemDark] = useState(() => systemTheme.matches);
    const theme = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

    useLayoutEffect(() => {
        document.documentElement.dataset.theme = theme;
    }, [theme]);

    useEffect(() => {
        function syncSystem(event) {
            setSystemDark(event.matches);
        }

        function syncStorage(event) {
            if (event.key === storageKey || event.key === null) setPreference(readTheme());
        }

        systemTheme.addEventListener('change', syncSystem);
        window.addEventListener('storage', syncStorage);
        setSystemDark(systemTheme.matches);
        return () => {
            systemTheme.removeEventListener('change', syncSystem);
            window.removeEventListener('storage', syncStorage);
        };
    }, []);

    function chooseTheme(value) {
        setPreference(value);
        try {
            window.localStorage.setItem(storageKey, value);
        } catch {
            // Keep the choice for this page when storage is unavailable.
        }
    }

    return <ThemeContext.Provider value={{ preference, chooseTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    return useContext(ThemeContext);
}

export function ThemeSelect() {
    const { preference, chooseTheme } = useTheme();

    return <label className="theme-select">
        Theme
        <select value={preference} onChange={event => chooseTheme(event.target.value)}>
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
        </select>
    </label>;
}
