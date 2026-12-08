const ep = (key, fallback) => import.meta.env[key] || fallback;

export const ENDPOINTS = {
  auth: {
    login: ep('VITE_EP_AUTH_LOGIN', '/auth/login'),
    register: ep('VITE_EP_AUTH_REGISTER', '/auth/register'),
    logout: ep('VITE_EP_AUTH_LOGOUT', '/auth/logout'),
    me: ep('VITE_EP_AUTH_ME', '/auth/me'),
    forgotPassword: ep('VITE_EP_AUTH_FORGOT', '/auth/forgot-password'),
    changePassword: ep('VITE_EP_AUTH_CHANGE_PASSWORD', '/auth/change-password'),
    updateProfile: ep('VITE_EP_AUTH_PROFILE', '/auth/profile'),
  },
  chat: {
    conversations: ep('VITE_EP_CHAT_CONVERSATIONS', '/chat/conversations'),
    conversation: (id) => `${ep('VITE_EP_CHAT_CONVERSATIONS', '/chat/conversations')}/${id}`,
    sendMessage: ep('VITE_EP_CHAT_SEND', '/chat/messages'),
    regenerate: ep('VITE_EP_CHAT_REGENERATE', '/chat/regenerate'),
    specification: (id) => `${ep('VITE_EP_CHAT_CONVERSATIONS', '/chat/conversations')}/${id}/specification`,
  },
  projects: {
    list: ep('VITE_EP_PROJECTS', '/projects'),
    detail: (id) => `${ep('VITE_EP_PROJECTS', '/projects')}/${id}`,
    download: (id) => `${ep('VITE_EP_PROJECTS', '/projects')}/${id}/download`,
    regenerate: (id) => `${ep('VITE_EP_PROJECTS', '/projects')}/${id}/regenerate`,
  },
  generation: {
    start: ep('VITE_EP_GENERATION_START', '/generation/jobs'),
    status: (jobId) => `${ep('VITE_EP_GENERATION_START', '/generation/jobs')}/${jobId}`,
  },
  gallery: {
    list: ep('VITE_EP_GALLERY', '/gallery'),
  },
};
