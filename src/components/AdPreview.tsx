import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { previewForPath } from "@/lib/adPreview";

// The split route bundle and the public listing query can both be pending.
// Reuse the server node through both stages without keeping a second visible copy.
export default function AdPreview() {
  const { pathname } = useLocation();
  const slot = useRef<HTMLDivElement>(null);
  const node = previewForPath(pathname);
  useLayoutEffect(() => {
    if (node && slot.current) slot.current.appendChild(node);
  }, [node]);
  return node ? <div ref={slot} /> : <div className="p-6 text-center" role="status">Loading…</div>;
}
