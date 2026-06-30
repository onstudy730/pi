import api from './api';

export const classeService = {
  getMyClasses: () => api.get('/classes/me'),

  getEnrolledClasses: () => api.get('/classes/my-enrolled'),

  getAll: (params = {}) => api.get('/classes', { params }),

  getById: (id) => api.get(`/classes/${id}`),

  create: (data) => api.post('/classes', data),

  update: (id, data) => api.put(`/classes/${id}`, data),

  delete: (id) => api.delete(`/classes/${id}`),
};
