const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefix a root-relative site path with Astro's configured base. */
export const withBase = (path: string) => `${base}${path.startsWith('/') ? path : `/${path}`}`;
