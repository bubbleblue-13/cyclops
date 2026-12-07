import { createContext, useContext, useEffect, useState, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from 'react';

/** A tiny router: no extra package needed. Works with the SPA rewrite in vercel.json. */

const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p) || '/';

interface Ctx {
  path: string;
  go: (to: string) => void;
}
const RouterCtx = createContext<Ctx>({ path: '/', go: () => {} });

export function RouterProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(() => clean(window.location.pathname));

  useEffect(() => {
    const onPop = () => setPath(clean(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = (to: string) => {
    const next = clean(to);
    if (next === clean(window.location.pathname)) return;
    window.history.pushState({}, '', next);
    setPath(next);
  };

  return <RouterCtx.Provider value={{ path, go }}>{children}</RouterCtx.Provider>;
}

export const useRoute = () => useContext(RouterCtx);

/** Use instead of <a> for links inside the site. */
export function Link({ to, onClick, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const { path, go } = useRoute();
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(to);
  };
  return <a href={to} onClick={handle} aria-current={clean(to) === path ? 'page' : undefined} {...rest} />;
}