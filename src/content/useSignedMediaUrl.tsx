import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "../lib/supabase";

/** Public media is signed only after the server confirms publication eligibility. */
const privateResolver = createContext<((id: string) => Promise<string>) | null>(null);

/** Used only inside the owner-gated visual editor and its private preview. */
export function PrivateMediaProvider({
  resolve,
  children,
}: {
  resolve: (id: string) => Promise<string>;
  children: ReactNode;
}) {
  return <privateResolver.Provider value={resolve}>{children}</privateResolver.Provider>;
}

export function useSignedMediaUrl(mediaId?: string): string {
  const privateResolve = useContext(privateResolver);
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    const client = supabase;
    setUrl("");
    if (!mediaId || !client) return;
    const refresh = async () => {
      if (privateResolve) {
        try {
          const signed = await privateResolve(mediaId);
          if (active) setUrl(signed);
        } catch {
          if (active) setUrl("");
        }
      } else {
        const { data, error } = await client.functions.invoke("media-url", { body: { mediaId } });
        if (active) setUrl(!error && typeof data?.url === "string" ? data.url : "");
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 240_000);
    const refreshVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", refreshVisible);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshVisible);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [mediaId, privateResolve]);
  return url;
}
