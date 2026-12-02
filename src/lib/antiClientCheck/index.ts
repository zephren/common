export function antiClientCheck() {
  if (typeof process !== "undefined" && process?.env?.IS_BACKEND) {
    return true;
  }

  const error = new Error("This file can only be imported on the backend");

  throw error;
}
