import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

/** Public media is signed only after the server confirms publication eligibility. */
export function useSignedMediaUrl(mediaId?: string): string {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    const client = supabase;
    if (!mediaId || !client) return;
    const refresh = async () => {
      const { data, error } = await client.functions.invoke("media-url", {
        body: { mediaId },
      });
      if (active) setUrl(!error && typeof data?.url === "string" ? data.url : "");
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 240_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [mediaId]);
  return url;
}
