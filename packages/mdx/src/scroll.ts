import type { Mdx } from './mdx';

/** Without the slash a static host adds to a folder. */
export const trim = (path: string) => path.replace(/(.)\/$/, '$1');

/** Names an entry of the browser's history, where it has the Navigation API. */
const entry = () =>
  (window as { navigation?: { currentEntry?: { key: string } } }).navigation
    ?.currentEntry?.key;

/** While going Back to a page `scrolls` will place: undoes the browser's own scroll, made with the last page still on screen. */
export const RETURNS = new WeakMap<Mdx, () => void>();

/**
 * Scroll each page shown to its hash or the top, and on Back to where it was left.
 *
 * The browser does on load, on a plain `#` link, and on Back to a page not left from here.
 */
export function scrolls(mdx: Mdx) {
  const { router } = mdx;
  const left = new Map<string | undefined, number>();
  let shown: string | undefined;
  let at = '';
  let traveled = '';
  let waiting = false;
  let last = 0;
  /** Where the page returned to was left. */
  let back: number | undefined;

  const pin = () => {
    const { scrollHeight } = document.documentElement;
    const theirs = Math.min(back!, scrollHeight - innerHeight);

    if (Math.abs(scrollY - theirs) < 2) scrollTo(0, last);
    else last = scrollY;
  };

  const keep = () => {
    const key = entry();

    if (router.is.navigating) {
      RETURNS.get(mdx.is)?.();
      return;
    }

    last = scrollY;
    if (key) left.set(key, last);
  };

  const scroll = () => {
    const id = decodeURIComponent(router.hash.slice(1));
    const target = id && document.getElementById(id);

    if (target) target.scrollIntoView();
    else if (!waiting) scrollTo(0, 0);

    waiting = !!id && !target;
  };

  mdx.get(() => {
    const travel = () => {
      const { hash, pathname } = location;
      const page = trim(pathname);
      const here =
        page != shown && `${page}/`.startsWith(router.anchor(mdx.is));

      traveled = pathname + hash;
      back = here ? left.get(entry()) : undefined;

      if (back === undefined) RETURNS.delete(mdx.is);
      else RETURNS.set(mdx.is, pin);
    };

    addEventListener('popstate', travel);
    addEventListener('scroll', keep, { passive: true });
    return () => {
      removeEventListener('popstate', travel);
      removeEventListener('scroll', keep);
    };
  });

  mdx.get(() =>
    router.get(({ hash, path, navigating }) => {
      const page = trim(path);

      if (navigating || (page == shown && hash == at)) return;

      const moved = shown !== undefined && (page != shown || !!hash);
      const native = traveled == path + hash;

      shown = page;
      at = hash;
      traveled = '';
      waiting = false;

      if (native && back !== undefined) scrollTo(0, back);
      else if (moved && !native) scroll();

      RETURNS.delete(mdx.is);
      keep();
    })
  );

  /** The heading a hash names may come with a page still loading. */
  mdx.get(({ toc: _page }) => {
    if (waiting) requestAnimationFrame(scroll);
  });
}
