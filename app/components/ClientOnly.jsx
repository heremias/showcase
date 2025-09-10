import { useState, useEffect } from "react";

/**
 * A component that only renders its children on the client-side.
 * This is useful for wrapping components that use browser-specific APIs.
 * @param {{ children: React.ReactNode, fallback?: React.ReactNode }} props
 */
export function ClientOnly({ children, fallback = null }) {
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  if (!hasMounted) {
    return fallback;
  }

  return <>{children}</>;
}
