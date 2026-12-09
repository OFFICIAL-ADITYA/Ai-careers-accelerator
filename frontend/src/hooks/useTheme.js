import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { THEME_STORAGE_KEY, selectTheme, setTheme, toggleTheme } from '../features/ui/uiSlice.js';

/**
 * Syncs Redux theme state with `<html class="dark">` and `localStorage`.
 */
export function useTheme() {
  const dispatch = useDispatch();
  const theme = useSelector(selectTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors.
    }
  }, [theme]);

  return {
    theme,
    isDark: theme === 'dark',
    setTheme: (nextTheme) => dispatch(setTheme(nextTheme)),
    toggleTheme: () => dispatch(toggleTheme()),
  };
}
