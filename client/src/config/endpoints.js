const ep = (key, fallback) => import.meta.env[key] || fallback;

export const ENDPOINTS = {
  auth: {
    login: ep('VITE_EP_AUTH_LOGIN', '/api/auth/login'),
    register: ep('VITE_EP_AUTH_REGISTER', '/api/auth/register'),
    logout: ep('VITE_EP_AUTH_LOGOUT', '/api/auth/logout'),
    me: ep('VITE_EP_AUTH_ME', '/api/auth/me'),
    forgotPassword: ep('VITE_EP_AUTH_FORGOT', '/api/auth/forgot-password'),
    changePassword: ep('VITE_EP_AUTH_CHANGE_PASSWORD', '/api/auth/change-password'),
    updateProfile: ep('VITE_EP_AUTH_PROFILE', '/api/auth/profile'),
  },
  chat: {
    conversations: ep('VITE_EP_CHAT_CONVERSATIONS', '/api/chat/conversations'),
    conversation: (id) => `${ep('VITE_EP_CHAT_CONVERSATIONS', '/api/chat/conversations')}/${id}`,
    sendMessage: ep('VITE_EP_CHAT_SEND', '/api/chat/messages'),
    regenerate: ep('VITE_EP_CHAT_REGENERATE', '/api/chat/regenerate'),
    specification: (id) => `${ep('VITE_EP_CHAT_CONVERSATIONS', '/api/chat/conversations')}/${id}/specification`,
  },
  projects: {
    list: ep('VITE_EP_PROJECTS', '/api/projects'),
    detail: (id) => `${ep('VITE_EP_PROJECTS', '/api/projects')}/${id}`,
    download: (id) => `${ep('VITE_EP_PROJECTS', '/api/projects')}/${id}/download`,
    regenerate: (id) => `${ep('VITE_EP_PROJECTS', '/api/projects')}/${id}/regenerate`,
  },
  generation: {
    start: ep('VITE_EP_GENERATION_START', '/api/generation/jobs'),
    status: (jobId) => `${ep('VITE_EP_GENERATION_START', '/api/generation/jobs')}/${jobId}`,
  },
  gallery: {
    list: ep('VITE_EP_GALLERY', '/api/gallery'),
  },
};
