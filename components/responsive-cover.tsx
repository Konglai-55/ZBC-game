"use client";

import { useState } from "react";

type ResponsiveCoverProps = {
  src: string;
  alt: string;
  compact: boolean;
  featured: boolean;
};

export function ResponsiveCover({ src, alt, compact, featured }: ResponsiveCoverProps) {
  const [failedSource, setFailedSource] = useState<string>();
  const thumbnail = failedSource !== src;
  const small = compact ? 160 : 320;
  const large = compact ? 320 : 640;
  const sizes = compact ? "80px" : featured ? "(max-width: 620px) 95vw, 480px" : "(max-width: 620px) 50vw, 280px";

  return <img alt={alt}
    loading={featured ? "eager" : "lazy"}
    fetchPriority={featured ? "high" : undefined}
    referrerPolicy="strict-origin"
    sizes={thumbnail ? sizes : undefined}
    srcSet={thumbnail ? `${src}?w=${small} ${small}w, ${src}?w=${large} ${large}w` : undefined}
    src={thumbnail ? `${src}?w=${featured ? large : small}` : src}
    onError={thumbnail ? () => setFailedSource(src) : undefined}
  />;
}
