// Central place for environment-driven settings.
// The frontend talks ONLY to the Node/Express API. Never point this at a Python/microservice URL.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

// When true, services return clearly-labelled SAMPLE data instead of calling Express.
// Generation is never simulated, even in mock mode.
export const USE_MOCK_DATA = import.meta.env.VITE_USE_MOCK_DATA === 'true';

export const JOB_POLL_INTERVAL_MS = Number(import.meta.env.VITE_JOB_POLL_INTERVAL_MS) || 3000;
