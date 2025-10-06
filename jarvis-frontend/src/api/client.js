import axios from 'axios';

const API_BASE = 'http://localhost:8000';

export const api = {
  chat: async (message, context = []) => {
    const response = await axios.post(`${API_BASE}/api/chat`, {
      message,
      context,
      model: 'fast'
    });
    return response.data;
  },

  analyzeImage: async (file, prompt) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('prompt', prompt);
    const response = await axios.post(`${API_BASE}/api/analyze-image`, formData);
    return response.data;
  },

  processPDF: async (file, query = null) => {
    const formData = new FormData();
    formData.append('file', file);
    if (query) formData.append('query', query);
    const response = await axios.post(`${API_BASE}/api/process-pdf`, formData);
    return response.data;
  },

  transcribeAudio: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await axios.post(`${API_BASE}/api/transcribe-audio`, formData);
    return response.data;
  },

  captureScreen: async () => {
    const response = await axios.post(`${API_BASE}/api/capture-screen`, {
      monitor: 1
    });
    return response.data;
  }
};