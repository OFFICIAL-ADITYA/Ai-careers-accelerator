import { createSlice } from '@reduxjs/toolkit';

export const THEME_STORAGE_KEY = 'careerpilot-theme';

function getInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'light';
}

const initialState = {
  theme: getInitialTheme(),
  sidebarCollapsed: false,
  mobileSidebarOpen: false,
  aiDrawerOpen: false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setTheme(state, action) {
      state.theme = action.payload === 'dark' ? 'dark' : 'light';
    },
    toggleTheme(state) {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
    },
    toggleSidebarCollapsed(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setMobileSidebarOpen(state, action) {
      state.mobileSidebarOpen = Boolean(action.payload);
    },
    setAiDrawerOpen(state, action) {
      state.aiDrawerOpen = Boolean(action.payload);
    },
  },
});

export const {
  setTheme,
  toggleTheme,
  toggleSidebarCollapsed,
  setMobileSidebarOpen,
  setAiDrawerOpen,
} = uiSlice.actions;

export const selectTheme = (state) => state.ui.theme;
export const selectSidebarCollapsed = (state) => state.ui.sidebarCollapsed;
export const selectMobileSidebarOpen = (state) => state.ui.mobileSidebarOpen;
export const selectAiDrawerOpen = (state) => state.ui.aiDrawerOpen;

export default uiSlice.reducer;
