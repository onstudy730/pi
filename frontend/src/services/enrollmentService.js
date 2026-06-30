import api from './api';

export const enrollmentService = {
  listByClass: (classId, params = {}) =>
    api.get(`/enrollments/class/${classId}`, { params }),

  create: (data) => api.post('/enrollments', data),

  delete: (id) => api.delete(`/enrollments/${id}`),

  importExcel: (classId, file, defaultPassword = 'password123') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('default_password', defaultPassword);
    return api.post(`/enrollments/import/${classId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};
