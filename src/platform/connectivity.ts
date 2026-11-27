/** Native fallback: the native build does not watch the network. */
export function useIsOffline(): boolean {
  return false;
}
