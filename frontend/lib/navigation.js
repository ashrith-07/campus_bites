// Only same-site paths are allowed as a post-login destination, so a crafted
// link like /auth/login?next=https://evil.example can't bounce users off-site.
export const safeNext = (value) => {
  if (typeof value !== 'string' || !value.startsWith('/')) return null;
  if (value.startsWith('//') || value.startsWith('/\\')) return null;
  if (value.startsWith('/auth')) return null;
  return value;
};

export const currentPath = () =>
  typeof window === 'undefined' ? '/' : `${window.location.pathname}${window.location.search}`;

// Login URL that returns the user to `next` (default: the current page).
export const loginUrl = (next = currentPath()) => {
  const target = safeNext(next);
  return target && target !== '/' ? `/auth/login?next=${encodeURIComponent(target)}` : '/auth/login';
};
