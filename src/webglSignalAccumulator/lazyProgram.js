// Shared descriptor: copying it to a sibling never compiles an unused shader.
export function createLazyProgram(gl, compile) {
  let compiled = null;
  let disposed = false;
  const ensure = () => {
    if (disposed) throw new Error('GPU program belongs to a retired context generation.');
    if (!compiled) compiled = compile();
    return compiled;
  };
  const program = {
    dispose(contextLost = false) {
      if (disposed) return;
      disposed = true;
      if (compiled && !contextLost) gl.deleteProgram(compiled.handle);
      compiled = null;
    },
  };
  // Prop diagnostics must not trigger GPU work by enumerating this descriptor.
  Object.defineProperties(program, {
    handle: { get: () => ensure().handle },
    locs: { get: () => ensure().locs },
  });
  return program;
}
