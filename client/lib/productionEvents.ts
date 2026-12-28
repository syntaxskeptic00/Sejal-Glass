// Single shared SSE connection for the whole app.
// Previously Index, ReportsView and other views each opened their own
// EventSource("/api/production/events"), multiplying proxy/ngrok connections
// and per-event work. All subscribers now share one connection that closes
// automatically when the last subscriber unsubscribes.

const EVENT_NAMES = [
  "system_notification",
  "notifications_updated",
  "stage_advanced",
  "item_rejected",
  "item_reworked",
  "excel_uploaded",
  "sticker_batch_uploaded",
  "pi_released",
  "pi_deleted",
  "item_deleted",
  "database_cleared",
  "session_revoked",
  "user_deleted",
] as const;

export type ProductionEventName = (typeof EVENT_NAMES)[number] | "message";

type Listener = (event: ProductionEventName, rawData: string) => void;

let eventSource: EventSource | null = null;
const listeners = new Set<Listener>();

function ensureConnected(): void {
  if (eventSource || typeof window === "undefined" || typeof EventSource === "undefined") return;
  const es = new EventSource("/api/production/events");
  eventSource = es;

  for (const name of EVENT_NAMES) {
    es.addEventListener(name, (event) => {
      const raw = (event as MessageEvent).data;
      for (const listener of Array.from(listeners)) {
        try {
          listener(name, raw);
        } catch (err) {
          console.error(`Error in production event listener for ${name}:`, err);
        }
      }
    });
  }

  es.onmessage = (event) => {
    for (const listener of Array.from(listeners)) {
      try {
        listener("message", event.data);
      } catch (err) {
        console.error("Error in production event listener:", err);
      }
    }
  };
}

export function subscribeProductionEvents(listener: Listener): () => void {
  listeners.add(listener);
  ensureConnected();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && eventSource) {
      eventSource.close();
      eventSource = null;
    }
  };
}
