import { internal, type InterfaceRuntime } from "./internal";

type RuntimeErrorReporter = NonNullable<
  InterfaceRuntime["runtimeErrorReporter"]
>;

let logRuntimeError: RuntimeErrorReporter | undefined;

/** Sets where runtime errors go when the runtime has no `runtimeErrorReporter`. */
export function setRuntimeErrorLogger(logger: RuntimeErrorReporter) {
  logRuntimeError = logger;
}

/** Hands an error the runtime caught to its reporter, or logs it when none is set. */
export const handleRuntimeError: RuntimeErrorReporter = (error, details) => {
  const report = internal.runtimeErrorReporter ?? logRuntimeError;
  report?.(error, details);
};
