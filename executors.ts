import type { Capability, Note } from "./contract.ts";

export function executor(capabilities: readonly Capability[], notes: Note[], signal: AbortSignal) {
  return async ({ src, contents }: { src: string; contents: string }, note?: Note) => {
    const renders = capabilities.filter(c => src.endsWith(c.matches));
    if (renders.length !== 1) throw Error(`${src}: expected one renderer, found ${renders.length}`);
    signal.throwIfAborted();
    return renders[0].execute(contents, { src, signal, notes, note });
  };
}
