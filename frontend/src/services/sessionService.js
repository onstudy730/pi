import api from './api';

export const sessionService = {
  create: (data) => api.post('/sessions', data),

  getActive: (classId) => api.get(`/sessions/active/${classId}`),

  endSession: (sessionId) => api.post(`/sessions/${sessionId}/end`),

  studentCheckIn: (data) => api.post('/sessions/check-in', data),

  compareLocation: (sessionId, lat, lng) =>
    api.post(`/sessions/${sessionId}/compare-location`, null, {
      params: { lat, lng },
    }),
};
