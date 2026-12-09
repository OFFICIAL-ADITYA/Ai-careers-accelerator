import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  accessToken: null,
  user: null,
  isAuthenticated: false,
  isBootstrapping: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action) {
      const { accessToken, user } = action.payload;
      state.accessToken = accessToken ?? null;
      state.user = user ?? null;
      state.isAuthenticated = Boolean(accessToken && user);
      state.isBootstrapping = false;
      if (state.isAuthenticated && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('cp_session_hint', '1');
        } catch {
          // Ignore storage unavailability
        }
      }
    },
    updateAccessToken(state, action) {
      state.accessToken = action.payload ?? null;
      state.isAuthenticated = Boolean(state.accessToken && state.user);
    },
    setUser(state, action) {
      state.user = action.payload ?? null;
      state.isAuthenticated = Boolean(state.accessToken && state.user);
    },
    setBootstrapping(state, action) {
      state.isBootstrapping = Boolean(action.payload);
    },
    clearAuth(state) {
      state.accessToken = null;
      state.user = null;
      state.isAuthenticated = false;
      state.isBootstrapping = false;
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem('cp_session_hint');
        } catch {
          // Ignore storage unavailability
        }
      }
    },
  },
});

export const { setCredentials, updateAccessToken, setUser, setBootstrapping, clearAuth } =
  authSlice.actions;

export const selectAuth = (state) => state.auth;
export const selectCurrentUser = (state) => state.auth.user;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;

export default authSlice.reducer;
