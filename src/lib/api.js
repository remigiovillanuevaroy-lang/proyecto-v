export const API_URL = 'http://127.0.0.1:8000/api';

export async function apiFetch(path, options = {}) {
  const { headers, ...requestOptions } = options;
  const token = typeof sessionStorage === 'undefined'
    ? null
    : sessionStorage.getItem('mpp_auth_token');
  const url = /^https?:\/\//i.test(path) ? path : `${API_URL}${path}`;
  const response = await fetch(url, {
    ...requestOptions,
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
  });

  if (response.status === 401 && token && path !== '/auth/login') {
    sessionStorage.removeItem('mpp_auth_token');
    window.dispatchEvent(new Event('mpp:auth-expired'));
  }
  if (response.status === 403 && token && path !== '/auth/me') {
    window.dispatchEvent(new Event('mpp:auth-refresh'));
  }

  return response;
}

export async function apiRequest(path, options = {}) {
  const response = await apiFetch(path, options);
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const validationMessage = data?.errors
      ? Object.values(data.errors).flat()[0]
      : null;
    const error = new Error(validationMessage || data?.message || `Error HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }

  return data;
}
