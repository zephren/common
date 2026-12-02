import { describe, it, expect, mock } from "bun:test";
import { downloadJsonFile } from "../src/lib/download";

describe("downloadJsonFile utility", () => {
  it("safely handles non-browser environments without throwing", () => {
    // Should not throw even if DOM or createObjectURL is not present
    expect(() => downloadJsonFile("test.json", { foo: "bar" })).not.toThrow();
  });

  it("creates blob and clicks anchor element when DOM is available", () => {
    // Set up minimal mocks for DOM download behavior
    const originalDocument = globalThis.document;
    const originalUrl = globalThis.URL;

    const mockAnchor = {
      href: "",
      download: "",
      click: mock(() => {}),
    };

    const appendedChildren: any[] = [];
    const removedChildren: any[] = [];

    globalThis.document = {
      createElement: mock((tag: string) => {
        if (tag === "a") return mockAnchor;
        return {} as any;
      }),
      body: {
        appendChild: mock((el: any) => {
          appendedChildren.push(el);
          return el;
        }),
        removeChild: mock((el: any) => {
          removedChildren.push(el);
          return el;
        }),
      },
    } as any;

    const revokedUrls: string[] = [];
    globalThis.URL = {
      createObjectURL: mock(() => "blob:http://localhost/mock-uuid"),
      revokeObjectURL: mock((url: string) => {
        revokedUrls.push(url);
      }),
    } as any;

    try {
      downloadJsonFile("backup.json", { items: [1, 2, 3] });

      expect(mockAnchor.download).toBe("backup.json");
      expect(mockAnchor.href).toBe("blob:http://localhost/mock-uuid");
      expect(mockAnchor.click).toHaveBeenCalled();
      expect(appendedChildren).toContain(mockAnchor);
      expect(removedChildren).toContain(mockAnchor);
      expect(revokedUrls).toContain("blob:http://localhost/mock-uuid");
    } finally {
      // Restore globals
      globalThis.document = originalDocument;
      globalThis.URL = originalUrl;
    }
  });
});

