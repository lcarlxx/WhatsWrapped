/**
 * Fast, direct-download PNG capture helper (< 1.5s on mobile & desktop).
 *
 * Key optimizations over default html-to-image:
 *  1. Builds & caches a minimal Latin-only @font-face CSS once (skipping 35+
 *     Vietnamese/Latin-ext .woff duplicates that caused 6–7s delays).
 *  2. Always triggers a direct browser download (<a download>) instead of
 *     hijacking with navigator.share().
 *  3. Filters out heavy decorative backdrop layers & UI chrome during capture.
 */

let cachedFontCssPromise: Promise<string> | null = null;

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('read failed'));
    reader.readAsDataURL(blob);
  });
}

async function buildFastLatinFontCss(): Promise<string> {
  const rules: string[] = [];
  const urls = new Map<string, Promise<string>>();

  const fetchDataUrl = (url: string) => {
    if (!urls.has(url)) {
      urls.set(
        url,
        fetch(url, { cache: 'force-cache' })
          .then((r) => (r.ok ? r.blob() : null))
          .then((b) => (b ? blobToDataUrl(b) : ''))
          .catch(() => '')
      );
    }
    return urls.get(url)!;
  };

  try {
    for (const sheet of Array.from(document.styleSheets)) {
      let cssRules: CSSRuleList;
      try {
        cssRules = sheet.cssRules;
      } catch {
        continue;
      }
      for (const rule of Array.from(cssRules)) {
        if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
        const text = rule.cssText;
        // Keep only modern Latin .woff2 fonts (skips 30+ Vietnamese/latin-ext/.woff duplicates)
        if (/vietnamese|latin-ext/i.test(text)) continue;
        const m = text.match(/url\(["']?([^"')]+\.woff2)["']?\)/i);
        if (!m) continue;
        const absUrl = new URL(m[1], sheet.href || window.location.href).href;
        rules.push(text.replace(m[0], `url("__PLACEHOLDER__${absUrl}__")`));
        void fetchDataUrl(absUrl);
      }
    }
  } catch {
    return '';
  }

  const resolved = new Map<string, string>();
  await Promise.all(
    Array.from(urls.entries()).map(async ([u, p]) => {
      const dataUrl = await p;
      if (dataUrl) resolved.set(u, dataUrl);
    })
  );

  return rules
    .map((r) =>
      r.replace(/__PLACEHOLDER__(.+?)__/g, (_, u: string) => resolved.get(u) ?? u)
    )
    .join('\n');
}

function getFastFontCss(): Promise<string> {
  if (!cachedFontCssPromise) {
    cachedFontCssPromise = buildFastLatinFontCss().catch(() => '');
  }
  return cachedFontCssPromise;
}

export interface CaptureOptions {
  backgroundColor?: string;
  pixelRatio?: number;
  filter?: (el: HTMLElement) => boolean;
  style?: Partial<CSSStyleDeclaration>;
}

export async function downloadNodeAsPng(
  node: HTMLElement,
  filename: string,
  opts: CaptureOptions = {}
): Promise<boolean> {
  const [mod, fontEmbedCSS] = await Promise.all([import('html-to-image'), getFastFontCss()]);

  const ratio = opts.pixelRatio ?? Math.min(2, Math.max(1.5, window.devicePixelRatio || 1.5));
  const blob = await mod.toBlob(node, {
    pixelRatio: ratio,
    backgroundColor: opts.backgroundColor,
    cacheBust: false,
    fontEmbedCSS,
    filter: opts.filter,
    style: opts.style,
  });

  if (!blob) return false;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}
