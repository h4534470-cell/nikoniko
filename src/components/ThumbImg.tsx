import React, { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../utils/apiRoute';
import { AppSettings } from '../types';

const thumbBase64Cache = new Map<string, string>();
const thumbBase64Pending = new Map<string, Promise<string>>();
const TRANSPARENT_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export async function resolveThumbnailDataUrl(
  url: string,
  method: AppSettings['thumbMethod'] = 'server',
  routeMethod: AppSettings['apiRouteMethod'] = 'auto'
): Promise<string> {
  const raw = String(url || '').trim();
  if (!raw || method !== 'server' || !/^https?:\/\//i.test(raw)) {
    return raw;
  }
  const hit = thumbBase64Cache.get(raw);
  if (hit) return hit;

  const existing = thumbBase64Pending.get(raw);
  if (existing) return existing;

  const work = (async () => {
    try {
      const resp = await apiFetch(
        `/api/thumb-base64?url=${encodeURIComponent(raw)}`,
        undefined,
        routeMethod
      );
      if (resp.ok) {
        const json = await resp.json();
        if (json?.dataUrl && typeof json.dataUrl === 'string') {
          if (thumbBase64Cache.size > 400) thumbBase64Cache.clear();
          thumbBase64Cache.set(raw, json.dataUrl);
          return json.dataUrl;
        }
      }
    } catch {}
    return raw;
  })().finally(() => {
    thumbBase64Pending.delete(raw);
  });

  thumbBase64Pending.set(raw, work);
  return work;
}

interface ThumbImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  thumbMethod?: AppSettings['thumbMethod'];
  apiRouteMethod?: AppSettings['apiRouteMethod'];
}

export const ThumbImg: React.FC<ThumbImgProps> = ({
  src,
  thumbMethod = 'server',
  apiRouteMethod = 'auto',
  alt = '',
  loading = 'lazy',
  decoding = 'async',
  ...rest
}) => {
  const cleanSrc = String(src || '').trim();
  const imgRef = useRef<HTMLImageElement | null>(null);
  const shouldLazyGate = loading !== 'eager' && typeof IntersectionObserver === 'function';

  const [isVisible, setIsVisible] = useState<boolean>(() => {
    if (!shouldLazyGate) return true;
    if (cleanSrc && thumbBase64Cache.has(cleanSrc)) return true;
    return false;
  });

  const [resolvedSrc, setResolvedSrc] = useState<string>(() => {
    if (!cleanSrc) return '';
    if (thumbMethod === 'server' && thumbBase64Cache.has(cleanSrc)) {
      return thumbBase64Cache.get(cleanSrc)!;
    }
    return shouldLazyGate ? TRANSPARENT_PIXEL : cleanSrc;
  });

  useEffect(() => {
    if (!shouldLazyGate || isVisible) return;
    const node = imgRef.current;
    if (!node) {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px 0px', threshold: 0.01 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldLazyGate, isVisible, cleanSrc]);

  useEffect(() => {
    let active = true;
    if (!cleanSrc) {
      setResolvedSrc('');
      return;
    }
    if (thumbMethod === 'server' && thumbBase64Cache.has(cleanSrc)) {
      setResolvedSrc(thumbBase64Cache.get(cleanSrc)!);
      return;
    }
    if (!isVisible) {
      setResolvedSrc(TRANSPARENT_PIXEL);
      return;
    }
    if (thumbMethod !== 'server' || !/^https?:\/\//i.test(cleanSrc)) {
      setResolvedSrc(cleanSrc);
      return;
    }
    resolveThumbnailDataUrl(cleanSrc, thumbMethod, apiRouteMethod).then((out) => {
      if (active && out) setResolvedSrc(out);
    });
    return () => {
      active = false;
    };
  }, [cleanSrc, thumbMethod, apiRouteMethod, isVisible]);

  return (
    <img
      ref={imgRef}
      src={resolvedSrc || (isVisible ? cleanSrc : TRANSPARENT_PIXEL)}
      alt={alt}
      loading={loading}
      decoding={decoding}
      referrerPolicy="no-referrer"
      {...rest}
    />
  );
};

