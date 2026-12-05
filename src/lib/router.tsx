import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

export type AppRoute =
  | '/'
  | '/library'
  | '/quran'
  | '/bookmarks'
  | '/login'
  | '/admin-login'
  | '/admin';

export const KNOWN_ROUTES: AppRoute[] = [
  '/library',
  '/quran',
  '/bookmarks',
  '/login',
  '/admin-login',
  '/admin',
];

interface RouterContextValue {
  pathname: string;
  search: string;
  basePath: string;
  hrefFor: (to: string) => string;
  navigate: (to: string) => void;
  navigateToSection: (hashId: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function normalizePathname(raw: string): string {
  const withoutIndex = raw.replace(/\/index\.html$/i, '');
  return withoutIndex.replace(/\/+$/, '') || '/';
}

export function splitBaseAndRoute(
  rawPathname: string,
  fixedBasePath?: string
): { basePath: string; route: string } {
  const clean = normalizePathname(rawPathname);

  if (typeof fixedBasePath === 'string' && fixedBasePath.length > 0) {
    if (clean === fixedBasePath) {
      return { basePath: fixedBasePath, route: '/' };
    }
    if (clean.startsWith(`${fixedBasePath}/`)) {
      return {
        basePath: fixedBasePath,
        route: normalizePathname(clean.slice(fixedBasePath.length)),
      };
    }
  }

  if (clean === '/') {
    return { basePath: '', route: '/' };
  }

  for (const known of KNOWN_ROUTES) {
    if (clean === known) {
      return { basePath: '', route: known };
    }
    if (clean.endsWith(known)) {
      const base = clean.slice(0, clean.length - known.length).replace(/\/+$/, '');
      return { basePath: base, route: known };
    }
  }

  // Hosted under a repository subpath (e.g. https://user.github.io/repo-name/)
  return { basePath: clean, route: '/' };
}

export function buildRouteUrl(
  basePath: string,
  routePath: string,
  search = '',
  hash = ''
): string {
  const cleanRoute = normalizePathname(routePath);
  const prefix = basePath || '';
  const fullPath = cleanRoute === '/' ? `${prefix}/` : `${prefix}${cleanRoute}`;
  return `${fullPath}${search}${hash}`;
}

export function useOptionalBasePath(): string {
  const ctx = useContext(RouterContext);
  return ctx?.basePath ?? '';
}

function getInitialLocation(): {
  basePath: string;
  pathname: string;
  search: string;
  restoredUrl: string | null;
} {
  const params = new URLSearchParams(window.location.search);
  const redirectRoute = params.get('__route');

  if (redirectRoute !== null) {
    const cleanBase = normalizePathname(window.location.pathname);
    const basePath = cleanBase === '/' ? '' : cleanBase;
    const route = normalizePathname(redirectRoute);
    const rawRestSearch = params.get('__search') || '';
    params.delete('__route');
    params.delete('__search');
    const extraParams = params.toString();
    const search = rawRestSearch || (extraParams ? `?${extraParams}` : '');
    const prefix = basePath || '';
    const restoredPath = route === '/' ? `${prefix}/` : `${prefix}${route}`;
    const restoredUrl = `${restoredPath}${search}${window.location.hash}`;
    return { basePath, pathname: route, search, restoredUrl };
  }

  const { basePath, route } = splitBaseAndRoute(window.location.pathname);
  return {
    basePath,
    pathname: route,
    search: window.location.search,
    restoredUrl: null,
  };
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(getInitialLocation);
  const basePath = initial.basePath;

  const [locationState, setLocationState] = useState(() => ({
    pathname: initial.pathname,
    search: initial.search,
  }));

  useEffect(() => {
    if (initial.restoredUrl) {
      window.history.replaceState(null, '', initial.restoredUrl);
    }
  }, [initial.restoredUrl]);

  useEffect(() => {
    const onPopState = () => {
      const { route } = splitBaseAndRoute(window.location.pathname, basePath);
      setLocationState({
        pathname: route,
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [basePath]);

  const buildFullUrl = useCallback(
    (routePath: string, search = '', hash = '') => {
      const cleanRoute = normalizePathname(routePath);
      const prefix = basePath || '';
      const fullPath = cleanRoute === '/' ? `${prefix}/` : `${prefix}${cleanRoute}`;
      return `${fullPath}${search}${hash}`;
    },
    [basePath]
  );

  const hrefFor = useCallback(
    (to: string) => {
      const url = new URL(to, window.location.origin);
      return buildFullUrl(url.pathname, url.search, url.hash);
    },
    [buildFullUrl]
  );

  const navigate = useCallback(
    (to: string) => {
      const url = new URL(to, window.location.origin);
      const nextRoute = normalizePathname(url.pathname);
      const nextSearch = url.search;
      const nextFull = buildFullUrl(nextRoute, nextSearch, url.hash);

      window.history.pushState({}, '', nextFull);
      setLocationState({ pathname: nextRoute, search: nextSearch });

      if (url.hash) {
        const targetId = url.hash.slice(1);
        window.setTimeout(() => {
          const el = document.getElementById(targetId);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [buildFullUrl]
  );

  const navigateToSection = useCallback(
    (hashId: string) => {
      const { route: currentRoute } = splitBaseAndRoute(window.location.pathname, basePath);
      if (currentRoute !== '/') {
        window.history.pushState({}, '', buildFullUrl('/', '', `#${hashId}`));
        setLocationState({ pathname: '/', search: '' });
        window.setTimeout(() => {
          const el = document.getElementById(hashId);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      } else {
        const el = document.getElementById(hashId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [basePath, buildFullUrl]
  );

  return (
    <RouterContext.Provider
      value={{
        pathname: locationState.pathname,
        search: locationState.search,
        basePath,
        hrefFor,
        navigate,
        navigateToSection,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used inside RouterProvider');
  }
  return ctx;
}
