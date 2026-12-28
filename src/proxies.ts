import {
  type Attachment,
  type AttachmentLease,
  unlessReleased,
  untrackCleanup,
} from "./attachments";
import {
  MissingProviderError,
  ModuleContextInvalidatedError,
  ProviderQueueFullError,
} from "./errors";
import { handleRuntimeError } from "./runtime-errors";
import {
  type ActiveModuleExecutionContext,
  captureModuleContext,
  enterModuleContext,
  getModuleContext,
  internal,
  type InterfaceRuntime,
  invalidateModuleContext,
  isModuleContextActive,
  type ProxyBrand,
  runAsCapturedCaller,
  type RuntimeErrorDetails,
  runWithModuleContext,
} from "./internal";
import { createBrand, PROXY_BRAND } from "./proxy-brand";

export { GetInterfaceProxyIdentity, IsInterfaceProxy } from "./proxy-brand";

type Func<A extends any[] = any[], R = any> = (...args: A) => R;
type AsyncFunc = Func<any[], unknown>;
type Provider<T extends AsyncFunc> = (...args: Parameters<T>) => ReturnType<T>;
type RegisterSignature<Id, Args extends unknown[]> = (
  id: Id,
  ...args: Args
) => void;
type RegisterFunction = RegisterSignature<any, any[]>;
type RID<T> = T extends (id: infer P, ...args: any[]) => void ? P : never;
type RArgs<T> = T extends (id: any, ...args: infer P) => void ? P : never;

const DEFAULT_OWNER = "@antelopejs/interface-core/default-provider";
const INTERFACE_CONTEXT_KIND = "interface";

export type { AttachmentLease } from "./attachments";

interface PendingCall<T extends Func, R> {
  args: Parameters<T>;
  caller?: ActiveModuleExecutionContext;
  resolve: (value: R | PromiseLike<R>) => void;
  reject: (reason?: any) => void;
}

function rejectDestroyedCaller<T extends Func, R>({
  caller,
  reject,
}: PendingCall<T, R>): boolean {
  if (!caller || isModuleContextActive(caller)) {
    return false;
  }
  reject(new ModuleContextInvalidatedError(caller.module));
  return true;
}

interface RegisterHandlers<T extends RegisterFunction> {
  register?: Attachment<T>;
  unregister?: Attachment<(id: RID<T>) => void>;
}

interface AttachmentOptions {
  owner: string;
  manualDetach: boolean;
}

interface RegisteredEntry<T extends RegisterFunction> {
  args: RArgs<T>;
  context?: ActiveModuleExecutionContext;
}

interface EventEntry<T extends Func> {
  func: T;
  context?: ActiveModuleExecutionContext;
}

function getAttachmentOwner(): string {
  const context = getModuleContext();
  return context?.owner ?? context?.module ?? DEFAULT_OWNER;
}

function createLease(owner: string): AttachmentLease {
  return { owner, generation: internal.nextLeaseGeneration++ };
}

function captureProviderContext(): ActiveModuleExecutionContext | undefined {
  const context = captureModuleContext();
  return context?.kind === INTERFACE_CONTEXT_KIND ? undefined : context;
}

function runAttachment<T extends Func, R>(
  attachment: Attachment<T>,
  invoke: (callback: T) => R,
): R {
  return enterModuleContext(attachment.context, () =>
    invoke(attachment.callback),
  );
}

type RuntimeErrorReporter = NonNullable<
  InterfaceRuntime["runtimeErrorReporter"]
>;

function reportRuntimeError(
  error: Parameters<RuntimeErrorReporter>[0],
  operation: string,
  proxyIdentity: string,
  module?: string,
  registrationId?: RuntimeErrorDetails["registrationId"],
) {
  handleRuntimeError(error, {
    operation,
    module,
    proxyIdentity,
    registrationId,
  });
}

function matchesLease(
  attachment: AttachmentLease | undefined,
  lease: AttachmentLease,
) {
  return (
    attachment?.generation === lease.generation &&
    attachment.owner === lease.owner
  );
}

/** @internal */
export function InvalidateResponsibleModule(module: string): void {
  invalidateModuleContext(module);
}

/** Runs work with explicit module ownership across asynchronous boundaries. */
export function RunWithResponsibleModule<T>(
  module: string,
  callback: () => T,
): T {
  return runWithModuleContext({ module }, callback);
}

/** Proxy for an asynchronous interface function, served by a single provider. */
export class AsyncProxy<T extends AsyncFunc = Func> {
  public readonly [PROXY_BRAND]: ProxyBrand;
  private attachment?: Attachment<Provider<T>>;
  private queue: Array<PendingCall<T, Awaited<ReturnType<T>>>> = [];

  public constructor(identity?: string) {
    this[PROXY_BRAND] = createBrand("async", identity);
  }

  /**
   * Attaches the provider callback, replacing any previous one, and replays
   * queued calls. The callback runs in the context it was attached in.
   */
  public onCall(
    callback: Provider<T>,
    manualDetach?: boolean,
  ): AttachmentLease {
    const lease = createLease(getAttachmentOwner());
    const attachment: Attachment<Provider<T>> = {
      callback,
      context: captureProviderContext(),
      cleanup: manualDetach ? undefined : { cleanup: () => this.detach(lease) },
      ...lease,
    };
    this.replaceAttachment(attachment);
    this.replayQueue(attachment);
    return lease;
  }

  /** Detaches the leased attachment, or the current one when called without a lease. */
  public detach(lease?: AttachmentLease) {
    if (!lease || matchesLease(this.attachment, lease)) {
      this.replaceAttachment(undefined);
    }
  }

  private replaceAttachment(attachment?: Attachment<Provider<T>>) {
    if (this.attachment) {
      untrackCleanup(internal.knownAsync, this.attachment);
    }
    this.attachment = attachment;
    if (attachment?.cleanup) {
      internal.addAsyncProxy(attachment.owner, attachment.cleanup);
    }
  }

  /** Returns what puts the current provider back once its replacement is detached. */
  private holdProvider(): () => void {
    const held = this.attachment;
    return () => {
      if (!this.attachment) {
        this.replaceAttachment(unlessReleased(held));
      }
    };
  }

  /** Calls the provider, or queues the call until a provider attaches. */
  public call(...args: Parameters<T>): Promise<Awaited<ReturnType<T>>> {
    let caller: ActiveModuleExecutionContext | undefined;
    try {
      caller = captureModuleContext();
    } catch (error) {
      return Promise.reject(error);
    }
    if (this.attachment) {
      return this.invoke(this.attachment, args);
    }
    if (internal.testStubMode) {
      return Promise.reject(new MissingProviderError());
    }
    if (this.queue.length >= internal.maxPendingOperations) {
      this.queue = this.queue.filter((call) => !rejectDestroyedCaller(call));
    }
    if (this.queue.length >= internal.maxPendingOperations) {
      return Promise.reject(
        new ProviderQueueFullError(
          this[PROXY_BRAND].identity,
          internal.maxPendingOperations,
        ),
      );
    }
    return new Promise<Awaited<ReturnType<T>>>((resolve, reject) => {
      this.queue.push({ args, caller, resolve, reject });
    });
  }

  private invoke(
    attachment: Attachment<Provider<T>>,
    args: Parameters<T>,
  ): Promise<Awaited<ReturnType<T>>> {
    try {
      return Promise.resolve(
        runAttachment(attachment, (callback) => callback(...args)),
      );
    } catch (error) {
      return Promise.reject(error);
    }
  }

  private replayQueue(attachment: Attachment<Provider<T>>) {
    const pending = this.queue;
    this.queue = [];
    for (const call of pending) {
      if (rejectDestroyedCaller(call)) {
        continue;
      }
      runAsCapturedCaller(call.caller, () =>
        this.invoke(attachment, call.args),
      ).then(call.resolve, call.reject);
    }
  }
}

/**
 * Creates a callable interface function backed by an asynchronous proxy.
 * The typed contract always returns a Promise. Use ImplementInterface to attach
 * a provider; the runtime-only `.proxy` property is absent from the return type.
 * Construct AsyncProxy directly when typed attachment/lease control is needed.
 *
 * @param identity Optional diagnostic name for the underlying proxy.
 */
export function InterfaceFunction<T extends AsyncFunc = Func>(
  identity?: string,
): (...args: Parameters<T>) => Promise<Awaited<ReturnType<T>>> {
  const proxy = new AsyncProxy<T>(identity);
  const func = (...args: Parameters<T>) => proxy.call(...args);
  func.proxy = proxy;
  return func;
}

/** Proxy for register and unregister handlers, served by a single provider. */
export class RegisteringProxy<
  T extends RegisterFunction = RegisterSignature<unknown, unknown[]>,
> {
  public readonly [PROXY_BRAND]: ProxyBrand;
  private handlers: RegisterHandlers<T> = {};
  private readonly registered = new Map<RID<T>, RegisteredEntry<T>>();

  public constructor(identity?: string) {
    this[PROXY_BRAND] = createBrand("registering", identity);
  }

  /**
   * Attaches only the register callback, run in the context it was attached in,
   * then replays stored registrations. Returns a lease for this callback; an
   * existing unregister callback remains.
   */
  public onRegister(callback: T, manualDetach?: boolean): AttachmentLease {
    return this.attachRegister(callback, {
      owner: getAttachmentOwner(),
      manualDetach: Boolean(manualDetach),
    });
  }

  /** Attaches an unregister callback, sharing the register callback's owner when it is the caller's. */
  public onUnregister(callback: (id: RID<T>) => void): AttachmentLease {
    const context = getModuleContext();
    const contextOwner = context?.owner ?? context?.module;
    const attachments = [this.handlers.unregister, this.handlers.register];
    const sibling = contextOwner
      ? attachments.find((attachment) => attachment?.owner === contextOwner)
      : attachments.find((attachment) => Boolean(attachment));
    const options: AttachmentOptions = sibling
      ? { owner: sibling.owner, manualDetach: !sibling.cleanup }
      : { owner: getAttachmentOwner(), manualDetach: false };
    return this.attachUnregister(callback, options);
  }

  /**
   * Installs both callbacks under one lease before replaying registrations.
   * Replay reports synchronous failures and continues. When the runtime error
   * reporter rethrows, the callbacks this lease replaced are put back before the
   * error propagates; provider side effects are not rolled back. Pass the
   * returned lease to detach both callbacks safely.
   */
  public onHandlers(
    register: T,
    unregister: (id: RID<T>) => void,
    manualDetach?: boolean,
  ): AttachmentLease {
    const lease = createLease(getAttachmentOwner());
    const cleanup = this.createCleanup(lease, manualDetach);
    this.attachAndReplay(
      {
        register: this.createAttachment(register, lease, cleanup),
        unregister: this.createAttachment(unregister, lease, cleanup),
      },
      lease,
    );
    return lease;
  }

  /** Detaches the leased handlers, or both handlers when called without a lease. */
  public detach(lease?: AttachmentLease) {
    if (!lease) {
      this.replaceHandlers({});
      return;
    }
    const { register, unregister } = this.handlers;
    this.replaceHandlers({
      register: matchesLease(register, lease) ? undefined : register,
      unregister: matchesLease(unregister, lease) ? undefined : unregister,
    });
  }

  /** Registers an entry with the provider and keeps it for replay on (re)attach. */
  public register(id: RID<T>, ...args: RArgs<T>) {
    const attachment = this.handlers.register;
    if (!attachment && internal.testStubMode) {
      throw new MissingProviderError();
    }
    this.registered.set(id, { args, context: captureModuleContext() });
    internal.registeringProxies.add(this);
    if (attachment) {
      runAttachment(attachment, (callback) => callback(id, ...args));
    }
  }

  /** Unregisters an entry from the provider. */
  public unregister(id: RID<T>) {
    if (!this.registered.delete(id)) {
      return;
    }
    if (this.registered.size === 0) {
      internal.registeringProxies.delete(this);
    }
    const attachment = this.handlers.unregister;
    if (attachment) {
      runAttachment(attachment, (callback) => callback(id));
    }
  }

  /** Unregisters every entry owned by a destroyed module. */
  public unregisterModule(module: string) {
    this.unregisterMatching((entry) => entry.context?.module === module);
  }

  /** Unregisters every entry owned by a destroyed module generation. */
  public unregisterOwner(owner: string) {
    this.unregisterMatching((entry) => entry.context?.owner === owner);
  }

  private unregisterMatching(matches: (entry: RegisteredEntry<T>) => boolean) {
    for (const [id, entry] of this.registered) {
      if (!matches(entry)) {
        continue;
      }
      try {
        this.unregister(id);
      } catch (error) {
        reportRuntimeError(
          error,
          "unregister",
          this[PROXY_BRAND].identity,
          entry.context?.module,
          id,
        );
      } finally {
        const current = this.registered.get(id);
        if (current === entry) {
          this.registered.delete(id);
        } else if (current && matches(current)) {
          this.registered.set(id, { args: current.args });
        }
      }
    }
  }

  private attachRegister(
    callback: T,
    options: AttachmentOptions,
  ): AttachmentLease {
    const lease = createLease(options.owner);
    const cleanup = this.createCleanup(lease, options.manualDetach);
    const register = this.createAttachment(callback, lease, cleanup);
    this.attachAndReplay({ ...this.handlers, register }, lease);
    return lease;
  }

  private attachUnregister(
    callback: (id: RID<T>) => void,
    options: AttachmentOptions,
  ): AttachmentLease {
    const lease = createLease(options.owner);
    const cleanup = this.createCleanup(lease, options.manualDetach);
    const unregister = this.createAttachment(callback, lease, cleanup);
    this.replaceHandlers({ ...this.handlers, unregister });
    return lease;
  }

  private createCleanup(
    lease: AttachmentLease,
    manualDetach?: boolean,
  ): Attachment<T>["cleanup"] {
    return manualDetach
      ? undefined
      : {
          cleanup: () => this.detach(lease),
          unregisterModule: (module: string) => this.unregisterModule(module),
        };
  }

  private createAttachment<F extends Func>(
    callback: F,
    lease: AttachmentLease,
    cleanup?: Attachment<F>["cleanup"],
  ): Attachment<F> {
    return { callback, context: captureProviderContext(), cleanup, ...lease };
  }

  private replaceHandlers(handlers: RegisterHandlers<T>) {
    const { register, unregister } = this.handlers;
    const kept = [handlers.register?.cleanup, handlers.unregister?.cleanup];
    for (const attachment of [register, unregister]) {
      if (attachment && !kept.includes(attachment.cleanup)) {
        untrackCleanup(internal.knownRegisters, attachment);
      }
    }
    this.handlers = handlers;
    for (const attachment of [handlers.register, handlers.unregister]) {
      if (attachment?.cleanup) {
        internal.addRegisteringProxy(attachment.owner, attachment.cleanup);
      }
    }
  }

  /** Returns what puts the current callbacks back once their replacements are detached. */
  private holdProvider(): () => void {
    const { register, unregister } = this.handlers;
    return () => {
      this.replaceHandlers({
        register: this.handlers.register ?? unlessReleased(register),
        unregister: this.handlers.unregister ?? unlessReleased(unregister),
      });
    };
  }

  private attachAndReplay(
    handlers: RegisterHandlers<T> & { register: Attachment<T> },
    lease: AttachmentLease,
  ) {
    const restore = this.holdProvider();
    this.replaceHandlers(handlers);
    try {
      this.replayRegistrations(handlers.register);
    } catch (error) {
      this.detach(lease);
      restore();
      throw error;
    }
  }

  private replayRegistrations(attachment: Attachment<T>) {
    for (const [id, entry] of new Map(this.registered)) {
      if (this.registered.get(id) !== entry) {
        continue;
      }
      try {
        runAsCapturedCaller(entry.context, () =>
          runAttachment(attachment, (callback) => callback(id, ...entry.args)),
        );
      } catch (error) {
        reportRuntimeError(
          error,
          "register-replay",
          this[PROXY_BRAND].identity,
          entry.context?.module,
          id,
        );
      }
    }
  }
}

type EventFunction = (...args: any[]) => void;

/** Module-aware event handler collection; each handler runs in the context it was registered in. */
export class EventProxy<T extends EventFunction = EventFunction> {
  public readonly [PROXY_BRAND]: ProxyBrand;
  private registered: EventEntry<T>[] = [];

  public constructor(identity?: string) {
    this[PROXY_BRAND] = createBrand("event", identity);
  }

  /**
   * Emits to every handler, reporting failures without aborting later handlers.
   * A handler whose module is destroyed during the emission is not called.
   */
  public emit(...args: Parameters<T>) {
    const called = new Set<T>();
    for (const { func, context } of this.registered) {
      if (called.has(func) || (context && !isModuleContextActive(context))) {
        continue;
      }
      called.add(func);
      try {
        enterModuleContext(context, () => func(...args));
      } catch (error) {
        reportRuntimeError(
          error,
          "event-emit",
          this[PROXY_BRAND].identity,
          context?.module,
        );
      }
    }
  }

  /** Registers a handler once for each module, and calls it once per emission. */
  public register(func: T) {
    const context = captureModuleContext();
    const isRegistered = this.registered.some(
      (entry) =>
        entry.func === func &&
        entry.context?.ownershipToken === context?.ownershipToken,
    );
    if (isRegistered) {
      return;
    }
    this.registered = [...this.registered, { func, context }];
    internal.knownEvents.add(this);
  }

  /** Unregisters a handler, whichever modules registered it. */
  public unregister(fn: T) {
    this.keep(({ func }) => func !== fn);
  }

  /** Unregisters handlers owned by a destroyed module. */
  public unregisterModule(module: string) {
    this.keep(({ context }) => context?.module !== module);
  }

  /** Unregisters handlers owned by a destroyed module generation. */
  public unregisterOwner(owner: string) {
    this.keep(({ context }) => context?.owner !== owner);
  }

  private keep(isKept: (entry: EventEntry<T>) => boolean) {
    this.registered = this.registered.filter(isKept);
    if (this.registered.length === 0) {
      internal.knownEvents.delete(this);
    }
  }
}

/** Gets the module whose work is running, from the async module context. */
export function GetResponsibleModule(): string | undefined {
  return getModuleContext()?.module;
}
