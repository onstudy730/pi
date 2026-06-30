import api from './api';

export const justificationService = {
  list: (status = null, userId = null) => {
    const params = {};
    if (status) params.status = status;
    if (userId) params.user_id = userId;
    return api.get('/justifications', { params });
  },

  submit: (formData) => api.post('/justifications', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),

  review: (id, status) => api.put(`/justifications/${id}/review`, { status }),
};
