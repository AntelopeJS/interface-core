import { runAsCapturedCaller } from "../internal";
import { EventProxy } from "../proxies";
import { setRuntimeErrorLogger } from "../runtime-errors";

const RUNTIME_ERROR_CHANNEL = "interface-core";
const ERROR_LEVEL = 40;

/**
 * Represents a structured log entry in the Antelopejs logging system.
 *
 * Log entries contain all necessary metadata about a logging event, including
 * timestamp, severity level, channel, and the actual content being logged.
 */
export interface Log {
  /** Timestamp when the log was created (milliseconds since epoch) */
  time: number;

  /** The channel/category this log belongs to (e.g., 'main', 'database', 'network') */
  channel: string;

  /** Numeric severity level (higher values indicate higher severity, see Logging.Level enum) */
  levelId: number;

  /** The actual content of the log entry, can be any serializable values */
  args: unknown[];
}

/**
 * Event proxy for log entry listeners.
 *
 * This EventProxy allows parts of the application to subscribe to log events
 * and process them as needed (e.g., write to console, file, or send to a logging service).
 * Provides module-aware event handler management with automatic cleanup.
 */
const eventLog = new EventProxy<(log: Log) => void>();
export default eventLog;

let isLoggingRuntimeError = false;

setRuntimeErrorLogger((error, { operation, module, proxyIdentity }) => {
  if (isLoggingRuntimeError) {
    return;
  }
  const subject = proxyIdentity ? ` on ${proxyIdentity}` : "";
  const owner = module ? ` for module "${module}"` : "";
  isLoggingRuntimeError = true;
  try {
    runAsCapturedCaller(undefined, () =>
      eventLog.emit({
        time: Date.now(),
        channel: RUNTIME_ERROR_CHANNEL,
        levelId: ERROR_LEVEL,
        args: [`${operation} failed${subject}${owner}:`, error],
      }),
    );
  } finally {
    isLoggingRuntimeError = false;
  }
});
