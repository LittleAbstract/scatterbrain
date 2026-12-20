import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'container'; id: string }
  | { name: 'item'; id: string }
  | { name: 'move'; kind: 'item' | 'container'; id: string }
  | { name: 'recent' }
  | { name: 'labels'; ids: string[] }
  | { name: 'scan' }
  | { name: 'settings' };

export function parseHash(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const params = new URLSearchParams(query);
  switch (parts[0]) {
    case 'c': if (parts[1]) return { name: 'container', id: parts[1] }; break;
    case 'i': if (parts[1]) return { name: 'item', id: parts[1] }; break;
    case 'move':
      if ((parts[1] === 'item' || parts[1] === 'container') && parts[2]) {
        return { name: 'move', kind: parts[1], id: parts[2] };
      }
      break;
    case 'recent': return { name: 'recent' };
    case 'labels': return { name: 'labels', ids: (params.get('ids') ?? '').split(',').filter(Boolean) };
    case 'scan': return { name: 'scan' };
    case 'settings': return { name: 'settings' };
  }
  return { name: 'home' };
}

export const href = {
  home: () => '#/',
  container: (id: string) => `#/c/${encodeURIComponent(id)}`,
  item: (id: string) => `#/i/${encodeURIComponent(id)}`,
  move: (kind: 'item' | 'container', id: string) => `#/move/${kind}/${encodeURIComponent(id)}`,
  recent: () => '#/recent',
  labels: (ids: string[] = []) => (ids.length ? `#/labels?ids=${ids.join(',')}` : '#/labels'),
  scan: () => '#/scan',
  settings: () => '#/settings',
};

export function go(to: string, opts: { replace?: boolean } = {}) {
  if (opts.replace) location.replace(to);
  else location.hash = to.replace(/^#/, '');
}

export function back(fallback = href.home()) {
  if (history.length > 1) history.back();
  else go(fallback, { replace: true });
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** The absolute URL a QR label should point to for a container. */
export function containerUrl(id: string): string {
  return location.origin + location.pathname + href.container(id);
}
