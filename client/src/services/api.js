import axios from 'axios';
import { supabase } from './supabase';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45_000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach the current Supabase access token (refreshed automatically by supabase-js).
api.interceptors.request.use(async (config) => {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/** Error with a user-facing message and the HTTP status (if any). */
export class ApiRequestError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function toApiError(error) {
  if (axios.isCancel(error)) return new ApiRequestError('Request cancelled', { code: 'cancelled' });
  if (error.response) {
    const { status, data } = error.response;
    return new ApiRequestError(data?.message || `Request failed (${status})`, {
      status,
      code: data?.error,
      details: data?.details,
    });
  }
  if (error.code === 'ECONNABORTED') {
    return new ApiRequestError('The server took too long to respond. Please try again.', { code: 'timeout' });
  }
  return new ApiRequestError('Cannot reach the server. Check that the API is running and try again.', { code: 'network' });
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    // On 401, refresh the session once and retry; if that fails, sign out.
    if (error.response?.status === 401 && supabase && original && !original._retried) {
      original._retried = true;
      const { data, error: refreshError } = await supabase.auth.refreshSession();
      if (!refreshError && data.session) {
        original.headers.Authorization = `Bearer ${data.session.access_token}`;
        return api(original);
      }
      await supabase.auth.signOut();
    }
    return Promise.reject(toApiError(error));
  },
);

/** Unwraps { success, data, meta } responses. */
export async function request(config) {
  const res = await api.request(config);
  return { data: res.data.data, meta: res.data.meta, message: res.data.message };
}
