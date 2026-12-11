import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { queryClient } from './app/queryClient.js';
import { AppRoutes } from './app/router.jsx';
import { store } from './app/store.js';
import { ToastProvider } from './components/common/ToastContext.jsx';
import { clearAuth, setCredentials } from './features/auth/authSlice.js';
import { apiClient, configureStoreAuthInterceptors } from './lib/axios.js';

function hasSessionHint() {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem('cp_session_hint') === '1';
  } catch {
    return false;
  }
}

let bootstrapRefreshPromise = null;

function hydrateSessionOnce() {
  if (!bootstrapRefreshPromise) {
    bootstrapRefreshPromise = apiClient
      .post('/auth/refresh')
      .then((res) => {
        const data = res.data?.data;
        if (data?.accessToken && data?.user) {
          store.dispatch(setCredentials({ accessToken: data.accessToken, user: data.user }));
        }
      })
      .catch(() => {
        store.dispatch(clearAuth());
      });
  }
  return bootstrapRefreshPromise;
}

export function App() {
  const [isHydratingSession, setIsHydratingSession] = useState(
    () =>
      import.meta.env.MODE !== 'test' && !store.getState().auth.isAuthenticated && hasSessionHint()
  );

  useEffect(() => {
    const eject = configureStoreAuthInterceptors(store);

    if (
      import.meta.env.MODE !== 'test' &&
      !store.getState().auth.isAuthenticated &&
      hasSessionHint()
    ) {
      let active = true;
      hydrateSessionOnce().finally(() => {
        if (active) {
          setIsHydratingSession(false);
        }
      });
      return () => {
        active = false;
        eject();
      };
    }

    return () => eject();
  }, []);

  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ToastProvider>
            {isHydratingSession ? (
              <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-secondary)]">
                Loading workspace...
              </div>
            ) : (
              <AppRoutes />
            )}
          </ToastProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  );
}

export default App;
