import {
  type ActiveModuleExecutionContext,
  captureModuleContext,
  enterModuleContext,
  getModuleContext,
  internal,
  type InterfaceRuntime,
  isModuleContextActive,
  type RuntimeCleanup,
} from "./internal";

const DEFAULT_OWNER = "@antelopejs/interface-core/default-provider";
const INTERFACE_CONTEXT_KIND = "interface";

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

export function getAttachmentOwner(): string {
  const context = getModuleContext();
  return context?.owner ?? context?.module ?? DEFAULT_OWNER;
}

export function createLease(owner: string): AttachmentLease {
  return { owner, generation: internal.nextLeaseGeneration++ };
}

export function captureProviderContext():
  | ActiveModuleExecutionContext
  | undefined {
  const context = captureModuleContext();
  return context?.kind === INTERFACE_CONTEXT_KIND ? undefined : context;
}

export function runAttachment<T, R>(
  attachment: Attachment<T>,
  invoke: (callback: T) => R,
): R {
  return enterModuleContext(attachment.context, () =>
    invoke(attachment.callback),
  );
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
