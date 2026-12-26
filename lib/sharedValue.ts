import type { SharedValue } from 'react-native-reanimated';

/**
 * Writes a new value into a Reanimated shared value.
 *
 * Shared values are mutable by design, but `react/immutability` treats values
 * captured from the render scope as immutable inside nested closures (event
 * handlers, effects). Routing the write through this module-scope helper keeps
 * the mutation explicit and lint-clean without disable comments.
 */
export function writeShared<T>(shared: SharedValue<T>, compute: () => T): void {
  shared.value = compute();
}
