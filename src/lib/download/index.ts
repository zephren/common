/**
 * Triggers a client-side download of a JSON data payload as a file in the browser.
 * Uses a temporary Blob and anchor element to prompt the browser save dialog.
 *
 * @param filename - Target name of the file to download (e.g. workspace-backup.json)
 * @param data - The data object to serialize into formatted JSON
 */
export function downloadJsonFile(filename: string, data: unknown): void {
  // Guard against non-browser or SSR execution contexts where DOM is absent
  if (
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return;
  }

  // Serialize the data into a readable formatted JSON string
  const jsonString =
    typeof data === "string" ? data : JSON.stringify(data, null, 2);

  // Create blob and temporary download link to prompt the browser file download
  const blob = new Blob([jsonString], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();

  // Clean up the DOM element and release the object URL
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
