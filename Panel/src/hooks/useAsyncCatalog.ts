import { useEffect, useState } from 'react';
import type { StickerData } from '../data/stickers';
import type { CollectibleData } from '../data/collectibles';

let stickersCache: StickerData[] | null = null;
let stickersPromise: Promise<StickerData[]> | null = null;

let collectiblesCache: CollectibleData[] | null = null;
let collectiblesPromise: Promise<CollectibleData[]> | null = null;

export function getStickerImageUrl(image: string): string {
  if (!image) return '';
  if (image.startsWith('http')) return image;
  return `https://cdn.steamstatic.com/apps/730/icons/${image}.png`;
}

export function useStickersCatalog(enabled = true) {
  const [stickers, setStickers] = useState<StickerData[]>(stickersCache ?? []);
  const [loading, setLoading] = useState<boolean>(enabled && stickersCache === null);

  useEffect(() => {
    if (!enabled) return;
    if (stickersCache) {
      setStickers(stickersCache);
      setLoading(false);
      return;
    }
    setLoading(true);
    if (!stickersPromise) {
      stickersPromise = import('../data/stickers').then((m) => {
        stickersCache = m.allStickers;
        return m.allStickers;
      });
    }
    let cancelled = false;
    stickersPromise
      .then((data) => {
        if (!cancelled) {
          setStickers(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { stickers, loading };
}

export function useCollectiblesCatalog(enabled = true) {
  const [collectibles, setCollectibles] = useState<CollectibleData[]>(collectiblesCache ?? []);
  const [loading, setLoading] = useState<boolean>(enabled && collectiblesCache === null);

  useEffect(() => {
    if (!enabled) return;
    if (collectiblesCache) {
      setCollectibles(collectiblesCache);
      setLoading(false);
      return;
    }
    setLoading(true);
    if (!collectiblesPromise) {
      collectiblesPromise = import('../data/collectibles').then((m) => {
        collectiblesCache = m.allCollectibles;
        return m.allCollectibles;
      });
    }
    let cancelled = false;
    collectiblesPromise
      .then((data) => {
        if (!cancelled) {
          setCollectibles(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { collectibles, loading };
}
