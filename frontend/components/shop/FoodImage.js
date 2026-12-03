'use client';

import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { resolveImage } from '@/lib/images';
import { cn } from '@/lib/utils';

// Image with a neutral placeholder for missing or broken URLs.
export default function FoodImage({ src, alt, className, iconClassName }) {
  const url = resolveImage(src);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!url || failed) {
    return (
      <div className={cn('flex items-center justify-center bg-muted', className)} role="img" aria-label={alt}>
        <UtensilsCrossed className={cn('h-6 w-6 text-muted-foreground/60', iconClassName)} aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className={cn('overflow-hidden bg-muted', className)}>
      <img
        ref={(el) => {
          // Cached images can finish loading before React attaches onLoad.
          if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true);
        }}
        src={url}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn('h-full w-full object-cover transition-opacity duration-300', loaded ? 'opacity-100' : 'opacity-0')}
      />
    </div>
  );
}
