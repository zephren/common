import {
  createEventSource,
  type EventSourceClient,
  type EventSourceMessage,
  type FetchLike,
} from "eventsource-client";
import { useEffect } from "react";

/**
 * Configuration for exponential backoff on SSE connection failures.
 */
export interface SseBackoffOptions {
  /**
   * Initial delay in milliseconds before the first reconnect attempt. Defaults to 1000ms.
   */
  initialDelayMs?: number;
  /**
   * Maximum delay in milliseconds between reconnect attempts. Defaults to 30000ms.
   */
  maxDelayMs?: number;
  /**
   * Exponential growth factor applied per consecutive failure. Defaults to 2.
   */
  multiplier?: number;
  /**
   * Randomization factor in [0, 1] applied as +/- jitter around the calculated delay.
   * Defaults to 0.2 (+/- 20%). Set to 0 to disable jitter.
   */
  jitterFactor?: number;
  /**
   * Maximum number of consecutive reconnect attempts before giving up and closing.
   * Defaults to Infinity.
   */
  maxAttempts?: number;
}

const DEFAULT_BACKOFF_OPTIONS: Required<SseBackoffOptions> = {
  initialDelayMs: 1000,
  maxDelayMs: 30000,
  multiplier: 2,
  jitterFactor: 0.2,
  maxAttempts: Infinity,
};

/**
 * Computes the next reconnect delay in milliseconds using exponential backoff
 * with optional symmetric jitter, capped at `maxDelayMs`.
 */
export function calculateBackoffDelay(
  attempt: number,
  options: Required<SseBackoffOptions>,
): number {
  const exponentialDelay =
    options.initialDelayMs * Math.pow(options.multiplier, Math.max(0, attempt));
  const cappedDelay = Math.min(options.maxDelayMs, exponentialDelay);
  const clampedJitter = Math.max(0, Math.min(1, options.jitterFactor));

  if (clampedJitter === 0) {
    return Math.round(cappedDelay);
  }

  const jitterRange = cappedDelay * clampedJitter;
  const jitterOffset = (Math.random() * 2 - 1) * jitterRange;
  return Math.max(0, Math.round(cappedDelay + jitterOffset));
}

/**
 * Options for configuring the SSE client connection.
 */
export interface SseClientOptions {
  /**
   * Target SSE endpoint URL. Defaults to "/api/events" or window origin + "/api/events".
   */
  url?: string | URL;
  /**
   * Optional custom request headers to include during HTTP handshake.
   */
  headers?: Record<string, string>;
  /**
   * Credentials mode for cross-origin or cookie authentication.
   * Defaults to "include" so user session cookies are passed with the request.
   */
  credentials?: "include" | "omit" | "same-origin";
  /**
   * Optional initial Last-Event-ID if reconnecting or resuming an earlier stream.
   */
  initialLastEventId?: string;
  /**
   * Optional exponential backoff configuration for failed connection attempts.
   */
  backoff?: SseBackoffOptions;
  /**
   * Optional fetch implementation (useful for custom transport or testing).
   */
  fetch?: FetchLike;
}

/**
 * Event listener callback for incoming SSE messages.
 * Automatically receives the parsed JSON object (or raw string if not JSON).
 */
export type SseEventListener<T = any> = (
  data: T,
  message: EventSourceMessage,
) => void;

/**
 * Connection status states for the SSE client.
 */
export type SseStatus = "connecting" | "open" | "closed";

/**
 * Status listener callback for connection state changes.
 */
export type SseStatusListener = (status: SseStatus) => void;

/**
 * Helper to determine a reasonable default URL for the SSE endpoint.
 */
function getDefaultSseUrl(): string {
  if (typeof window !== "undefined") {
    const electronBackendUrl = (
      window as Window & { electronConfig?: { backendUrl?: string } }
    ).electronConfig?.backendUrl;

    if (electronBackendUrl) {
      return `${electronBackendUrl.replace(/\/+$/, "")}/api/events`;
    }

    if (window.location?.origin) {
      return `${window.location.origin}/api/events`;
    }
  }

  return `${import.meta.env.VITE_BACKEND_URL}/api/events`;
}

/**
 * Client service to connect to Server-Sent Events (SSE) endpoints and
 * receive real-time JSON events in the UI.
 *
 * Uses `eventsource-client` for Web Fetch streaming and SSE parsing, while
 * managing exponential backoff reconnection and HTTP status validation itself.
 */
export class SseClientService {
  private client: EventSourceClient | null = null;
  private status: SseStatus = "closed";
  private defaultOptions: SseClientOptions;

  // Reconnection and backoff state
  private activeOptions: SseClientOptions | null = null;
  private resolvedBackoff: Required<SseBackoffOptions> = {
    ...DEFAULT_BACKOFF_OPTIONS,
  };
  private lastEventId: string | undefined = undefined;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private isManualDisconnect = false;
  private connectionGeneration = 0;

  /**
   * Map of event names to registered listener callbacks.
   * Supports specific event names (e.g. "chat", "dataUpdate") and "*" for all events.
   */
  private listeners: Map<string, Set<SseEventListener<any>>> = new Map();

  /**
   * Set of listeners for connection status transitions.
   */
  private statusListeners: Set<SseStatusListener> = new Set();

  constructor(defaultOptions: SseClientOptions = {}) {
    this.defaultOptions = defaultOptions;
  }

  /**
   * Connects to the SSE endpoint. If a connection or pending reconnect exists,
   * it cleanly closes it before opening the new connection.
   *
   * @param optionsOrUrl - Optional configuration options or endpoint URL
   * @returns The active EventSourceClient instance
   */
  connect(optionsOrUrl?: SseClientOptions | string): EventSourceClient {
    // Clean up any existing client or scheduled backoff timer
    if (this.client || this.reconnectTimer) {
      this.disconnect();
    }

    const perCallOptions: SseClientOptions =
      typeof optionsOrUrl === "string"
        ? { url: optionsOrUrl }
        : (optionsOrUrl ?? {});

    const options: SseClientOptions = {
      ...this.defaultOptions,
      ...perCallOptions,
      backoff: {
        ...this.defaultOptions.backoff,
        ...perCallOptions.backoff,
      },
    };

    this.activeOptions = options;
    this.resolvedBackoff = {
      ...DEFAULT_BACKOFF_OPTIONS,
      ...options.backoff,
    };
    this.lastEventId = options.initialLastEventId;
    this.reconnectAttempts = 0;
    this.isManualDisconnect = false;
    this.connectionGeneration += 1;

    this.setStatus("connecting");
    return this.openConnection(this.connectionGeneration);
  }

  /**
   * Opens a single EventSourceClient attempt for the given connection generation
   * and wires up backoff-managed reconnection on failure or stream drop.
   */
  private openConnection(generation: number): EventSourceClient {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const options = this.activeOptions ?? this.defaultOptions;
    const resolvedUrl = options.url ?? getDefaultSseUrl();
    const resolvedCredentials = options.credentials ?? "include";
    const baseFetch = options.fetch ?? globalThis.fetch;

    let shouldStopReconnecting = false;
    let reconnectScheduled = false;

    // Wrap fetch so non-2xx responses (including 401/500/502/503) fail before
    // eventsource-client fires onConnect() and falsely marks the stream open.
    const wrappedFetch: FetchLike = async (url, init) => {
      const response = await baseFetch(url, init);
      if (
        response.status >= 200 &&
        response.status < 300 &&
        response.status !== 204
      ) {
        return response;
      }

      if (
        response.body &&
        "cancel" in response.body &&
        typeof response.body.cancel === "function"
      ) {
        await response.body.cancel().catch(() => {});
      }

      // Stop retrying on permanent server close (204) or auth failure (401/403)
      if (
        response.status === 204 ||
        response.status === 401 ||
        response.status === 403
      ) {
        shouldStopReconnecting = true;
      }

      throw new Error(
        `SSE connection failed with HTTP status ${response.status}`,
      );
    };

    const client = createEventSource({
      url: resolvedUrl,
      credentials: resolvedCredentials,
      headers: options.headers,
      initialLastEventId: this.lastEventId,
      fetch: wrappedFetch,
      onConnect: () => {
        if (
          generation !== this.connectionGeneration ||
          this.isManualDisconnect
        ) {
          return;
        }
        // Reset backoff counter once a valid 2xx SSE connection is established
        this.reconnectAttempts = 0;
        this.setStatus("open");
      },
      onScheduleReconnect: () => {
        // Abort this EventSourceClient instance so its built-in fixed 2s timer
        // is skipped in favor of SseClientService's exponential backoff timer.
        client.close();
        if (this.client === client) {
          this.client = null;
        }

        if (
          generation !== this.connectionGeneration ||
          this.isManualDisconnect
        ) {
          return;
        }

        if (
          shouldStopReconnecting ||
          this.reconnectAttempts >= this.resolvedBackoff.maxAttempts
        ) {
          this.setStatus("closed");
          return;
        }

        const delay = calculateBackoffDelay(
          this.reconnectAttempts,
          this.resolvedBackoff,
        );
        this.reconnectAttempts += 1;
        reconnectScheduled = true;
        this.setStatus("connecting");

        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = null;
          if (
            generation !== this.connectionGeneration ||
            this.isManualDisconnect
          ) {
            return;
          }
          this.openConnection(generation);
        }, delay);
      },
      onDisconnect: () => {
        if (
          generation !== this.connectionGeneration ||
          this.isManualDisconnect
        ) {
          return;
        }
        if (!reconnectScheduled) {
          if (this.client === client) {
            this.client = null;
          }
          this.setStatus("closed");
        }
      },
      onMessage: (message: EventSourceMessage) => {
        if (
          generation !== this.connectionGeneration ||
          this.isManualDisconnect
        ) {
          return;
        }
        // Track last event ID so subsequent backoff reconnects resume seamlessly
        if (typeof message.id === "string") {
          this.lastEventId = message.id;
        }
        this.handleMessage(message);
      },
    });

    this.client = client;
    return client;
  }

  /**
   * Handles an incoming raw EventSourceMessage, parses JSON data,
   * and notifies all matching listeners.
   */
  private handleMessage(message: EventSourceMessage): void {
    let data: any = message.data;

    // Attempt to parse JSON object payload
    if (typeof message.data === "string") {
      try {
        data = JSON.parse(message.data);
      } catch {
        // Retain raw string if payload is not JSON
        data = message.data;
      }
    }

    // Default event name in SSE is "message" if not specified
    const eventName = message.event || "message";

    // Dispatch to specific event listeners
    const specificListeners = this.listeners.get(eventName);
    if (specificListeners) {
      specificListeners.forEach((listener) => {
        try {
          listener(data, message);
        } catch (err) {
          console.error(
            `[SseClientService] Error in listener for event "${eventName}":`,
            err,
          );
        }
      });
    }

    // Dispatch to wildcard listeners ("*")
    const wildcardListeners = this.listeners.get("*");
    if (wildcardListeners) {
      wildcardListeners.forEach((listener) => {
        try {
          listener(data, message);
        } catch (err) {
          console.error(
            `[SseClientService] Error in wildcard event listener:`,
            err,
          );
        }
      });
    }
  }

  /**
   * Subscribes to events with the given event name.
   *
   * @param eventName - Name of the event to listen to (e.g. "message", "userData", or "*" for all)
   * @param listener - Callback receiving the parsed JSON object and message metadata
   * @returns Unsubscribe function
   */
  subscribe<T = any>(
    eventName: string,
    listener: SseEventListener<T>,
  ): () => void {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }
    this.listeners.get(eventName)!.add(listener);

    // Return cleanup function to easily unsubscribe
    return () => {
      this.unsubscribe(eventName, listener);
    };
  }

  /**
   * Unsubscribes a listener from an event name.
   */
  unsubscribe<T = any>(eventName: string, listener: SseEventListener<T>): void {
    const set = this.listeners.get(eventName);
    if (set) {
      set.delete(listener);
      if (set.size === 0) {
        this.listeners.delete(eventName);
      }
    }
  }

  /**
   * Subscribes to connection status changes ("connecting", "open", "closed").
   * Immediately invokes the callback with the current status upon subscription.
   *
   * @param listener - Status callback function
   * @returns Unsubscribe function
   */
  onStatusChange(listener: SseStatusListener): () => void {
    this.statusListeners.add(listener);
    try {
      listener(this.status);
    } catch (err) {
      console.error("[SseClientService] Error in status listener:", err);
    }

    return () => {
      this.statusListeners.delete(listener);
    };
  }

  /**
   * Disconnects the active SSE connection, cancels any pending backoff timer,
   * and resets status to "closed".
   */
  disconnect(): void {
    this.isManualDisconnect = true;
    this.connectionGeneration += 1;
    this.reconnectAttempts = 0;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.client) {
      this.client.close();
      this.client = null;
    }

    this.setStatus("closed");
  }

  /**
   * Returns the number of consecutive reconnect attempts since the last
   * successful connection (or initial connect).
   */
  getReconnectAttempts(): number {
    return this.reconnectAttempts;
  }

  /**
   * Checks whether the client is actively connected to the server.
   */
  isConnected(): boolean {
    return this.status === "open" && !!this.client;
  }

  /**
   * Returns current connection status ("connecting" | "open" | "closed").
   */
  getStatus(): SseStatus {
    return this.status;
  }

  /**
   * Returns the underlying EventSourceClient instance, or null if disconnected.
   */
  getClient(): EventSourceClient | null {
    return this.client;
  }

  /**
   * Clears all registered event and status listeners.
   */
  clearListeners(): void {
    this.listeners.clear();
    this.statusListeners.clear();
  }

  /**
   * Internal helper to update connection status and notify listeners.
   */
  private setStatus(nextStatus: SseStatus): void {
    if (this.status !== nextStatus) {
      this.status = nextStatus;
      this.statusListeners.forEach((listener) => {
        try {
          listener(nextStatus);
        } catch (err) {
          console.error(
            "[SseClientService] Error in status change listener:",
            err,
          );
        }
      });
    }
  }
}

/**
 * Shared singleton instance of SseClientService for UI packages.
 */
export const sseClientService = new SseClientService();

/**
 * React hook to subscribe to an SSE event type during the component lifecycle.
 *
 * @param eventName - The SSE event name to listen to (e.g. "message", "appUpdate", "*")
 * @param listener - Callback receiving the parsed JSON data and original EventSourceMessage
 * @param service - Optional SseClientService instance (defaults to shared sseClientService)
 */
export function useSseEvent<T = any>(
  eventName: string,
  listener: SseEventListener<T>,
  service: SseClientService = sseClientService,
): void {
  useEffect(() => {
    return service.subscribe<T>(eventName, listener);
  }, [eventName, listener, service]);
}
