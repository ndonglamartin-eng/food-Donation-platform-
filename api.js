// Change this if your backend runs on a different host/port
const API_BASE = 'http://localhost:5000/api';

const Auth = {
  getToken() {
    return localStorage.getItem('fd_token');
  },
  getUser() {
    const raw = localStorage.getItem('fd_user');
    return raw ? JSON.parse(raw) : null;
  },
  setSession(token, user) {
    localStorage.setItem('fd_token', token);
    localStorage.setItem('fd_user', JSON.stringify(user));
  },
  clearSession() {
    localStorage.removeItem('fd_token');
    localStorage.removeItem('fd_user');
  },
  isLoggedIn() {
    return !!this.getToken();
  },
};

async function apiRequest(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = Auth.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    throw new Error(
      'Could not reach the server. Make sure the backend is running on http://localhost:5000.'
    );
  }

  let data = {};
  try {
    data = await response.json();
  } catch (_) {
    // no JSON body
  }

  if (!response.ok) {
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }

  return data;
}

const Api = {
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: payload }),
  me: () => apiRequest('/auth/me', { auth: true }),

  getDonations: (query = '') => apiRequest(`/donations${query}`),
  getDonation: (id) => apiRequest(`/donations/${id}`),
  getStats: () => apiRequest('/donations/stats'),
  getMine: () => apiRequest('/donations/mine', { auth: true }),
  getClaimed: () => apiRequest('/donations/claimed', { auth: true }),

  createDonation: (payload) =>
    apiRequest('/donations', { method: 'POST', body: payload, auth: true }),
  updateDonation: (id, payload) =>
    apiRequest(`/donations/${id}`, { method: 'PUT', body: payload, auth: true }),
  cancelDonation: (id) => apiRequest(`/donations/${id}`, { method: 'DELETE', auth: true }),
  claimDonation: (id) => apiRequest(`/donations/${id}/claim`, { method: 'POST', auth: true }),
  unclaimDonation: (id) => apiRequest(`/donations/${id}/unclaim`, { method: 'POST', auth: true }),
  completeDonation: (id) =>
    apiRequest(`/donations/${id}/complete`, { method: 'POST', auth: true }),
};
