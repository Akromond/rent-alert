/**
 * Web shim for expo-task-manager. Background tasks are an OS feature and nothing
 * runs in a browser, so defineTask registers nothing and queries report "not defined".
 * metro.config.js resolves 'expo-task-manager' here for platform === 'web' only.
 */

export function defineTask<TData>(
  _name: string,
  _executor?: (taskData: { data?: TData; error?: unknown }) => void | Promise<void>,
): void {}

export async function isTaskDefinedAsync(_name: string): Promise<boolean> {
  return false;
}

export async function getTaskAsync(_name: string): Promise<null> {
  return null;
}

export async function unregisterAllTasksAsync(): Promise<void> {}