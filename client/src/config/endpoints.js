// ENDPOINT PLACEHOLDERS
// ---------------------------------------------------------------------------
// None of these contracts are finalized. Every path can be overridden through
// a VITE_EP_* variable, and every service normalizes responses in one place so
// that adjusting to the real Express contract only touches src/services/*.
// All paths are relative to API_BASE_URL (the Express server).
// ---------------------------------------------------------------------------
const ep = (key, fallback) => import.meta.env[key] || fallback;

export const ENDPOINTS = {
  auth: {
    login: ep('VITE_EP_AUTH_LOGIN', '/auth/login'), // PLACEHOLDER
    register: ep('VITE_EP_AUTH_REGISTER', '/auth/register'), // PLACEHOLDER
    logout: ep('VITE_EP_AUTH_LOGOUT', '/auth/logout'), // PLACEHOLDER
    me: ep('VITE_EP_AUTH_ME', '/auth/me'), // PLACEHOLDER
    forgotPassword: ep('VITE_EP_AUTH_FORGOT', '/auth/forgot-password'), // PLACEHOLDER
    changePassword: ep('VITE_EP_AUTH_CHANGE_PASSWORD', '/auth/change-password'), // PLACEHOLDER
    updateProfile: ep('VITE_EP_AUTH_PROFILE', '/auth/profile'), // PLACEHOLDER
  },
  chat: {
    conversations: ep('VITE_EP_CHAT_CONVERSATIONS', '/chat/conversations'), // PLACEHOLDER
    conversation: (id) => `${ep('VITE_EP_CHAT_CONVERSATIONS', '/chat/conversations')}/${id}`, // PLACEHOLDER
    sendMessage: ep('VITE_EP_CHAT_SEND', '/chat/messages'), // PLACEHOLDER
    regenerate: ep('VITE_EP_CHAT_REGENERATE', '/chat/regenerate'), // PLACEHOLDER
    specification: (id) => `${ep('VITE_EP_CHAT_CONVERSATIONS', '/chat/conversations')}/${id}/specification`, // PLACEHOLDER
  },
  projects: {
    list: ep('VITE_EP_PROJECTS', '/projects'), // PLACEHOLDER
    detail: (id) => `${ep('VITE_EP_PROJECTS', '/projects')}/${id}`, // PLACEHOLDER
    download: (id) => `${ep('VITE_EP_PROJECTS', '/projects')}/${id}/download`, // PLACEHOLDER
    regenerate: (id) => `${ep('VITE_EP_PROJECTS', '/projects')}/${id}/regenerate`, // PLACEHOLDER
  },
  generation: {
    start: ep('VITE_EP_GENERATION_START', '/generation/jobs'), // PLACEHOLDER
    status: (jobId) => `${ep('VITE_EP_GENERATION_START', '/generation/jobs')}/${jobId}`, // PLACEHOLDER
  },
  gallery: {
    list: ep('VITE_EP_GALLERY', '/gallery'), // PLACEHOLDER
  },
};
