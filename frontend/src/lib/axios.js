import axios from 'axios';
import { store } from '../app/store.js';
import { clearAuth, updateAccessToken } from '../features/auth/authSlice.js';

const DEFAULT_API_BASE_URL = 'http://localhost:5000/api/v1';

export const DEFAULT_REQUEST_TIMEOUT_MS = 15000;
export const AI_REQUEST_TIMEOUT_MS = 60000;
export const aiRequestConfig = Object.freeze({ timeout: AI_REQUEST_TIMEOUT_MS });

/**
 * Creates a configured Axios instance for NextOfSkill API Gateway calls.
 */
export function createApiClient(
  baseURL = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
) {
  return axios.create({
    baseURL,
    timeout: DEFAULT_REQUEST_TIMEOUT_MS,
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
  });
}

/**
 * Attaches Bearer access-token injection and single-flight silent refresh rotation on 401.
 * Prevents concurrent 401 stampedes by sharing one active refresh promise across queued requests.
 */
export function attachAuthInterceptors(
  client,
  { getAccessToken, refreshAuth, onRefreshSuccess, onRefreshFailure }
) {
  let activeRefreshPromise = null;

  const requestInterceptorId = client.interceptors.request.use((config) => {
    const token = getAccessToken?.();
    if (token && !config.headers?.Authorization) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  const responseInterceptorId = client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error?.config;
      const status = error?.response?.status;
      const url = originalRequest?.url || '';

      const isAuthBypassRoute =
        url.includes('/auth/login') ||
        url.includes('/auth/register') ||
        url.includes('/auth/refresh');

      if (status !== 401 || !originalRequest || originalRequest._retry || isAuthBypassRoute) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        if (!activeRefreshPromise) {
          activeRefreshPromise = (async () => {
            const nextToken = await refreshAuth();
            if (!nextToken) {
              throw new Error('Refresh endpoint returned no accessToken');
            }
            onRefreshSuccess?.(nextToken);
            return nextToken;
          })().finally(() => {
            activeRefreshPromise = null;
          });
        }

        const freshToken = await activeRefreshPromise;
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${freshToken}`;
        return client(originalRequest);
      } catch (refreshError) {
        onRefreshFailure?.(refreshError);
        return Promise.reject(refreshError);
      }
    }
  );

  return () => {
    client.interceptors.request.eject(requestInterceptorId);
    client.interceptors.response.eject(responseInterceptorId);
  };
}

export const apiClient = createApiClient();

export function configureStoreAuthInterceptors(targetStore = store, onForceLogout) {
  return attachAuthInterceptors(apiClient, {
    getAccessToken: () => targetStore.getState().auth.accessToken,
    refreshAuth: async () => {
      const response = await apiClient.post('/auth/refresh');
      return response.data?.data?.accessToken || response.data?.accessToken || null;
    },
    onRefreshSuccess: (newToken) => {
      targetStore.dispatch(updateAccessToken(newToken));
    },
    onRefreshFailure: () => {
      targetStore.dispatch(clearAuth());
      onForceLogout?.();
    },
  });
}
