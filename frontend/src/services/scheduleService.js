import api from './api';

export const scheduleService = {
  get: (userId) => api.get(`/users/${userId}/schedule`),
  update: (userId, data) => api.put(`/users/${userId}/schedule`, data),
};
