export const SERVER = import.meta.env.VITE_EDITOR_MODE === 'hosted-studio'
    ? ''
    : (import.meta.env.VITE_API_URL || 'http://127.0.0.1:3001').replace(/\/+$/, '');
