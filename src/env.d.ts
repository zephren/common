/// <reference types="vite/client" />

declare module "markdown-it-task-lists" {
  const taskListPlugin: (md: any, options?: Record<string, unknown>) => void;
  export default taskListPlugin;
}
