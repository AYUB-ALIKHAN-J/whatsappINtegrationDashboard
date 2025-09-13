// Authenticated API utilities for JWT-based requests

const API_BASE_URL = 'http://localhost:3000';

// Get JWT token from localStorage
const getToken = (): string | null => {
  return localStorage.getItem('token');
};

// Make authenticated API calls
export const authenticatedFetch = async (url: string, options: RequestInit = {}) => {
  const token = getToken();
  
  const defaultHeaders = {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` }),
  };

  const response = await fetch(`${API_BASE_URL}${url}`, {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  });

  // If token is expired or invalid, redirect to login
  if (response.status === 401 || response.status === 403) {
    localStorage.removeItem('token');
    localStorage.removeItem('userInfo');
    localStorage.removeItem('isLoggedIn');
    window.location.reload(); // This will show login form
  }

  return response;
};

// Specific authenticated API functions
export const authAPI = {
  // Validate current token
  validateToken: () => authenticatedFetch('/auth/validate', { method: 'POST' }),
  
  // Logout
  logout: () => authenticatedFetch('/auth/logout', { method: 'POST' }),
  
  // Admin endpoints
  admin: {
    getDepartments: () => authenticatedFetch('/admin/departments'),
    createDepartment: (data: any) => authenticatedFetch('/admin/departments', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
    updateDepartment: (id: string, data: any) => authenticatedFetch(`/admin/departments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
    deleteDepartment: (id: string) => authenticatedFetch(`/admin/departments/${id}`, {
      method: 'DELETE',
    }),
    getStaff: () => authenticatedFetch('/admin/staff'),
    createStaff: (data: any) => authenticatedFetch('/admin/staff', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
    updateStaff: (id: string, data: any) => authenticatedFetch(`/admin/staff/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
    deleteStaff: (id: string) => authenticatedFetch(`/admin/staff/${id}`, {
      method: 'DELETE',
    }),
    getCustomers: () => authenticatedFetch('/admin/customers'),
  },
  
  // Customer endpoints
  customers: {
    getByDepartment: (department: string) => authenticatedFetch(`/customers?department=${department}`),
    updateStatus: (id: string, status: string) => authenticatedFetch(`/customers/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
    updateCustomerDepartment: (customerId: string, departmentName: string) => 
      authenticatedFetch(`/customers/${customerId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: departmentName }),
      }),
  },
  
  // Chat endpoints
  chat: {
    getMessages: (customerId: string, department?: string) => {
      const url = department 
        ? `/chat/messages/${customerId}?department=${department}`
        : `/chat/messages/${customerId}`;
      return authenticatedFetch(url);
    },
    sendMessage: (customerPhone: string, staffId: string, staffName: string, content: string, department: string = 'General') => 
      authenticatedFetch('/send-message', {
        method: 'POST',
        body: JSON.stringify({ 
          phone: customerPhone, // sendMessage.js expects phone number
          staffId, 
          staffName, 
          text: content,
          type: 'text',
          department
        }),
      }),
  },
};
