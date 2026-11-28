import React, { useEffect, useState } from "react";

// Profile picture with a safe fallback (coloured circle with initials) when there is no image
// or the image link can't be loaded.
export default function Avatar({ src, name = "", className = "w-14 h-14", textClass = "text-lg" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const initials =
    String(name || "?")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?";
  if (!src || failed) {
    return (
      <div className={`${className} rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold shrink-0 ${textClass}`} data-no-translate>
        {initials}
      </div>
    );
  }
  return <img src={src} alt="" onError={() => setFailed(true)} className={`${className} rounded-full object-cover shrink-0`} />;
}
