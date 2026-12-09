import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice.js';
import uiReducer from '../features/ui/uiSlice.js';

/**
 * Factory creating an isolated Redux Toolkit store for app runtime and tests.
 * Server-fetched entities belong in TanStack Query; Redux holds UI & auth session metadata only.
 * @param {object} [preloadedState]
 */
export function createAppStore(preloadedState) {
  return configureStore({
    reducer: {
      auth: authReducer,
      ui: uiReducer,
    },
    preloadedState,
  });
}

export const store = createAppStore();
