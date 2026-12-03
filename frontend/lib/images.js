import { API_URL } from '@/lib/api';

// Menu images may be absolute URLs (Cloudinary/Unsplash), legacy relative
// upload paths, or legacy emoji placeholders. Emoji are treated as "no image".
export const resolveImage = (url) => {
  if (!url || typeof url !== 'string') return null;
  const value = url.trim();
  if (/^https?:\/\//i.test(value)) return value;
  if (value.length <= 4 && !value.includes('/') && !value.includes('.')) return null;
  const base = /^https?:\/\//i.test(API_URL) ? API_URL.replace(/\/api\/?$/, '') : '';
  return `${base}${value.startsWith('/') ? '' : '/'}${value}`;
};
