import { useEffect, useRef } from "react";

// Lock synchronously, before React commits the disabled button.
export function useSubmission() {
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  return async function submit(
    send: (signal: AbortSignal) => Promise<void>,
    onError: () => void,
  ) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const timer = setTimeout(() => controller.abort("timeout"), 20000);
    try {
      await send(controller.signal);
    } catch {
      if (!controller.signal.aborted || controller.signal.reason === "timeout") onError();
    } finally {
      clearTimeout(timer);
      pending.current = null;
    }
  };
}
