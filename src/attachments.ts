import {
  type ActiveModuleExecutionContext,
  type InterfaceRuntime,
  isModuleContextActive,
  type RuntimeCleanup,
} from "./internal";

/** The handle of one provider attachment, used to detach exactly that attachment. */
export interface AttachmentLease {
  generation: number;
  owner: string;
}

/** A provider callback and what its proxy needs to run, detach and release it. */
export interface Attachment<T> extends AttachmentLease {
  callback: T;
  context?: ActiveModuleExecutionContext;
  /** What the owner's release runs; absent for a manually detached attachment. */
  cleanup?: RuntimeCleanup;
}

/** Forgets the cleanup of an attachment its proxy no longer holds. */
export function untrackCleanup<T>(
  cleanups: InterfaceRuntime["knownAsync"],
  { owner, cleanup }: Attachment<T>,
) {
  const owned = cleanups.get(owner);
  if (!owned || !cleanup) {
    return;
  }
  owned.delete(cleanup);
  if (owned.size === 0) {
    cleanups.delete(owner);
  }
}

/** The attachment, unless the module that made it was destroyed since. */
export function unlessReleased<T>(
  attachment: Attachment<T> | undefined,
): Attachment<T> | undefined {
  const context = attachment?.context;
  return context && !isModuleContextActive(context) ? undefined : attachment;
}
