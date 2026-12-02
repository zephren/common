import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import http from "node:http";
import type { FetchLike } from "eventsource-client";
import {
  SseClientService,
  sseClientService,
  calculateBackoffDelay,
} from "../src/services/SseClientService";

/**
 * Helper to create a Response-compatible SSE stream from string chunks.
 * Keeps the stream open until `keepOpen` resolves (if provided) or aborts.
 */
function createSseStreamResponse(
  chunks: string[],
  options: { status?: number; holdOpenMs?: number } = {},
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      if (options.holdOpenMs !== undefined) {
        await new Promise((resolve) => setTimeout(resolve, options.holdOpenMs));
      }
      try {
        controller.close();
      } catch {
        // Ignore if stream was already cancelled/closed
      }
    },
  });

  return new Response(stream, {
    status: options.status ?? 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

describe("SseClientService", () => {
  let clientService: SseClientService;
  let testServer: http.Server | null = null;
  let serverPort = 0;

  beforeEach(() => {
    clientService = new SseClientService();
  });

  afterEach(() => {
    clientService.disconnect();
    clientService.clearListeners();
    if (testServer) {
      testServer.close();
      testServer = null;
    }
  });

  it("should have correct initial status", () => {
    expect(clientService.getStatus()).toBe("closed");
    expect(clientService.isConnected()).toBe(false);
    expect(clientService.getClient()).toBeNull();
  });

  it("should register and trigger event listeners for matching event types", () => {
    let receivedPayload: any = null;
    const unsubscribe = clientService.subscribe("custom-event", (data) => {
      receivedPayload = data;
    });

    // Simulate an incoming event with JSON data
    (clientService as any).handleMessage({
      event: "custom-event",
      data: JSON.stringify({ score: 100, user: "tester" }),
      id: "1",
    });

    expect(receivedPayload).toEqual({ score: 100, user: "tester" });

    // After unsubscribing, should not receive further updates
    receivedPayload = null;
    unsubscribe();

    (clientService as any).handleMessage({
      event: "custom-event",
      data: JSON.stringify({ score: 200 }),
      id: "2",
    });

    expect(receivedPayload).toBeNull();
  });

  it("should dispatch to wildcard '*' listeners for any event", () => {
    const received: any[] = [];
    clientService.subscribe("*", (data, msg) => {
      received.push({ event: msg.event, data });
    });

    (clientService as any).handleMessage({
      event: "eventA",
      data: JSON.stringify({ item: "gem" }),
    });

    (clientService as any).handleMessage({
      event: "eventB",
      data: JSON.stringify({ item: "ore" }),
    });

    expect(received).toHaveLength(2);
    expect(received[0]).toEqual({ event: "eventA", data: { item: "gem" } });
    expect(received[1]).toEqual({ event: "eventB", data: { item: "ore" } });
  });

  it("should retain raw string if payload is not valid JSON", () => {
    let received: any = null;
    clientService.subscribe("ping", (data) => {
      received = data;
    });

    (clientService as any).handleMessage({
      event: "ping",
      data: "plain text message",
    });

    expect(received).toBe("plain text message");
  });

  it("should notify status change listeners", () => {
    const statuses: string[] = [];
    clientService.onStatusChange((status) => {
      statuses.push(status);
    });

    expect(statuses).toEqual(["closed"]);

    // Disconnect when already closed should not duplicate status
    clientService.disconnect();
    expect(statuses).toEqual(["closed"]);
  });

  it("should export a shared sseClientService singleton instance", () => {
    expect(sseClientService).toBeInstanceOf(SseClientService);
  });

  describe("calculateBackoffDelay", () => {
    it("should compute exponential delays capped at maxDelayMs when jitter is 0", () => {
      const opts = {
        initialDelayMs: 1000,
        maxDelayMs: 10000,
        multiplier: 2,
        jitterFactor: 0,
        maxAttempts: Infinity,
      };

      expect(calculateBackoffDelay(0, opts)).toBe(1000);
      expect(calculateBackoffDelay(1, opts)).toBe(2000);
      expect(calculateBackoffDelay(2, opts)).toBe(4000);
      expect(calculateBackoffDelay(3, opts)).toBe(8000);
      expect(calculateBackoffDelay(4, opts)).toBe(10000);
      expect(calculateBackoffDelay(5, opts)).toBe(10000);
    });

    it("should keep jittered delays within [base*(1-jitter), base*(1+jitter)]", () => {
      const opts = {
        initialDelayMs: 1000,
        maxDelayMs: 30000,
        multiplier: 2,
        jitterFactor: 0.2,
        maxAttempts: Infinity,
      };

      for (let i = 0; i < 30; i++) {
        const delay = calculateBackoffDelay(2, opts); // base = 4000
        expect(delay).toBeGreaterThanOrEqual(3200);
        expect(delay).toBeLessThanOrEqual(4800);
      }
    });
  });

  describe("backoff reconnection behavior", () => {
    it("should back off exponentially on repeated network failures instead of using a fixed interval", async () => {
      const attemptTimes: number[] = [];

      const failingFetch: FetchLike = async () => {
        attemptTimes.push(Date.now());
        throw new Error("Network failure");
      };

      clientService.connect({
        url: "http://localhost/api/events",
        fetch: failingFetch,
        backoff: {
          initialDelayMs: 30,
          multiplier: 2,
          maxDelayMs: 150,
          jitterFactor: 0,
          maxAttempts: 3,
        },
      });

      // Wait long enough for initial attempt + 3 retries: ~0 + 30 + 60 + 120 = 210ms
      await new Promise((resolve) => setTimeout(resolve, 280));

      // Initial attempt + 3 retries = 4 fetch calls total, then stopped at closed
      expect(attemptTimes.length).toBe(4);
      expect(clientService.getStatus()).toBe("closed");

      const gap1 = attemptTimes[1] - attemptTimes[0];
      const gap2 = attemptTimes[2] - attemptTimes[1];
      const gap3 = attemptTimes[3] - attemptTimes[2];

      // Each consecutive gap should increase roughly exponentially (30ms -> 60ms -> 120ms)
      expect(gap1).toBeGreaterThanOrEqual(20);
      expect(gap2).toBeGreaterThan(gap1);
      expect(gap3).toBeGreaterThan(gap2);
    });

    it("should treat 5xx HTTP responses as connection failures without emitting open status", async () => {
      const statuses: string[] = [];
      let calls = 0;

      clientService.onStatusChange((status) => {
        statuses.push(status);
      });

      const serverErrorFetch: FetchLike = async () => {
        calls += 1;
        return new Response(JSON.stringify({ error: "Service Unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      };

      clientService.connect({
        url: "http://localhost/api/events",
        fetch: serverErrorFetch,
        backoff: {
          initialDelayMs: 20,
          multiplier: 2,
          maxDelayMs: 80,
          jitterFactor: 0,
          maxAttempts: 2,
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 120));

      expect(calls).toBe(3); // initial + 2 retries
      expect(statuses).not.toContain("open");
      expect(clientService.getStatus()).toBe("closed");
    });

    it("should stop reconnecting immediately on 401 unauthorized", async () => {
      let calls = 0;

      const unauthorizedFetch: FetchLike = async () => {
        calls += 1;
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      };

      clientService.connect({
        url: "http://localhost/api/events",
        fetch: unauthorizedFetch,
        backoff: {
          initialDelayMs: 15,
          jitterFactor: 0,
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 80));

      expect(calls).toBe(1);
      expect(clientService.getStatus()).toBe("closed");
    });

    it("should reset backoff attempts on a successful connection and preserve Last-Event-ID", async () => {
      const seenLastEventIds: Array<string | undefined> = [];
      const receivedEvents: unknown[] = [];
      let callIndex = 0;

      clientService.subscribe("update", (data) => {
        receivedEvents.push(data);
      });

      const flakyFetch: FetchLike = async (_url, init) => {
        callIndex += 1;
        seenLastEventIds.push(init?.headers?.["Last-Event-ID"]);

        // 1st call: network error -> triggers backoff attempt 1
        if (callIndex === 1) {
          throw new Error("Transient failure");
        }
        // 2nd call: 200 SSE stream with event id, then ends -> resets backoff to 0
        if (callIndex === 2) {
          return createSseStreamResponse(
            ['id: evt-42\nevent: update\ndata: {"ok":true}\n\n'],
            { holdOpenMs: 25 },
          );
        }
        // 3rd call: hold open briefly then let afterEach disconnect
        return createSseStreamResponse([], { holdOpenMs: 200 });
      };

      clientService.connect({
        url: "http://localhost/api/events",
        fetch: flakyFetch,
        backoff: {
          initialDelayMs: 20,
          multiplier: 4,
          maxDelayMs: 200,
          jitterFactor: 0,
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 140));

      expect(receivedEvents).toEqual([{ ok: true }]);
      // Reconnect attempts should have reset to 0 upon the 2nd (successful) connection,
      // and then incremented to 1 when that stream closed and scheduled the 3rd call,
      // then reset back to 0 when the 3rd call connected!
      expect(clientService.getReconnectAttempts()).toBe(0);
      expect(clientService.getStatus()).toBe("open");
      expect(seenLastEventIds[0]).toBeUndefined();
      expect(seenLastEventIds[1]).toBeUndefined();
      expect(seenLastEventIds[2]).toBe("evt-42");
    });

    it("should cancel pending backoff reconnect timer when disconnect() is called", async () => {
      let calls = 0;

      const failingFetch: FetchLike = async () => {
        calls += 1;
        throw new Error("Offline");
      };

      clientService.connect({
        url: "http://localhost/api/events",
        fetch: failingFetch,
        backoff: {
          initialDelayMs: 60,
          jitterFactor: 0,
        },
      });

      // Wait for first failure to schedule the 60ms backoff timer
      await new Promise((resolve) => setTimeout(resolve, 15));
      expect(calls).toBe(1);
      expect(clientService.getReconnectAttempts()).toBe(1);

      // Disconnect before the 60ms timer fires
      clientService.disconnect();
      expect(clientService.getStatus()).toBe("closed");
      expect(clientService.getReconnectAttempts()).toBe(0);

      await new Promise((resolve) => setTimeout(resolve, 90));
      expect(calls).toBe(1);
    });
  });
});
