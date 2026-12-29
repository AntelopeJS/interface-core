import { types } from "node:util";
import "reflect-metadata";

import type { ConfigVarProvider } from "./config";
import type { Class, DecoratorTarget, Func } from "./decorators";
import { type InterfaceConnection, internal } from "./internal";
import {
  type AsyncProxy,
  type AttachmentLease,
  type EventProxy,
  GetResponsibleModule,
  IsInterfaceProxy,
  type RegisteringProxy,
} from "./proxies";

export * from "./errors";
export type { InterfaceConnection } from "./internal";
export {
  AsyncProxy,
  EventProxy,
  GetInterfaceProxyIdentity,
  GetResponsibleModule,
  InterfaceFunction,
  IsInterfaceProxy,
  RegisteringProxy,
  RunWithResponsibleModule,
} from "./proxies";

function hasInherit<T extends object>(
  data: T,
): data is T & { inherit(parent: T): void } {
  return "inherit" in data && typeof data.inherit === "function";
}

function copyMissingProperties<T extends Record<string, any>>(
  data: T,
  parent: T,
) {
  const target: Record<string, T[keyof T]> = data;
  const source: Record<string, T[keyof T]> = parent;
  for (const key of Object.getOwnPropertyNames(source)) {
    if (!Object.hasOwn(target, key)) {
      target[key] = source[key];
    }
  }
}

/**
 * Gets metadata for a target object using the specified metadata class.
 *
 * Retrieves or creates metadata associated with a target object, with optional inheritance support.
 * This is used for reflection-based operations throughout the framework.
 *
 * The metadata class is constructed for the target, and, when `inherit` is
 * `true`, for each object up its prototype chain, normally ending at `Object.prototype`,
 * so its constructor takes any `DecoratorTarget`, not only the target's own type.
 *
 * @param target The target object to get metadata for
 * @param meta The metadata class with a symbol key
 * @param inherit Whether to inherit metadata from the prototype chain
 * @returns The metadata instance
 */
export function GetMetadata<T extends Record<string, any>>(
  target: DecoratorTarget & object,
  meta: Class<T, [DecoratorTarget]> & { key: symbol },
  inherit = true,
): T {
  const stored: unknown = Reflect.getOwnMetadata(meta.key, target);
  if (stored) {
    // SAFETY: a metadata class read through GetMetadata is written only by GetMetadata, which stores `new meta(target)`; loaded copies that share its `Symbol.for` key share its shape, and `instanceof` cannot recognise their instances.
    return stored as T;
  }
  const data = new meta(target);
  const proto: DecoratorTarget | null = Reflect.getPrototypeOf(target);
  if (inherit && proto) {
    const parent = GetMetadata(proto, meta, true);
    if (hasInherit(data)) {
      data.inherit(parent);
    } else {
      copyMissingProperties(data, parent);
    }
  }
  Reflect.defineMetadata(meta.key, data, target);
  return data;
}

type RID<T> = T extends (id: infer P, ...args: any[]) => void ? P : never;

type InterfaceImplType<T> =
  T extends RegisteringProxy<infer P>
    ? { register: P; unregister: (id: RID<P>) => void }
    : T extends AsyncProxy<infer P>
      ? P
      : T extends EventProxy
        ? never
        : T extends (...args: infer A) => infer R
          ? (...args: A) => Awaited<R> | R
          : T extends object
            ? InterfaceToImpl<T>
            : never;

/**
 * The implementation an interface declaration `T` accepts: each member optional,
 * an async proxy implemented by its function, a registering proxy by its
 * `register` and `unregister` callbacks, and an event proxy by nothing.
 */
export type InterfaceToImpl<T> = T extends infer P
  ? {
      [K in keyof P]?: InterfaceImplType<P[K]>;
    }
  : never;

interface AttachableProxy {
  detach(lease?: AttachmentLease): void;
  holdProvider?(): () => void;
}

interface AsyncProxyTarget extends AttachableProxy {
  onCall(callback: Func): AttachmentLease;
}

interface RegisteringProxyTarget extends AttachableProxy {
  onHandlers(register: Func, unregister: Func): AttachmentLease;
}

type AttachmentPlan = (rollbacks: Array<() => void>) => void;

type Unparsed = Parameters<ConfigVarProvider>[0];

type UnparsedRecord = Record<string, Unparsed>;

function isRecord(value: Unparsed): value is UnparsedRecord {
  return typeof value === "object" && value !== null;
}

function isAsyncProxy(value: Unparsed): value is AsyncProxyTarget {
  return IsInterfaceProxy(value, "async");
}

function isRegisteringProxy(value: Unparsed): value is RegisteringProxyTarget {
  return IsInterfaceProxy(value, "registering");
}

function bindHandler(handler: Func, receiver: UnparsedRecord): Func {
  return Function.prototype.bind.call<Func, [UnparsedRecord], Func>(
    handler,
    receiver,
  );
}

function attachLeased(
  proxy: AttachableProxy,
  attach: () => AttachmentLease,
): AttachmentPlan {
  return (rollbacks) => {
    if (proxy.holdProvider) {
      rollbacks.push(proxy.holdProvider());
    }
    const lease = attach();
    rollbacks.push(() => proxy.detach(lease));
  };
}

function carriesProxy(value: Unparsed): value is Func & { proxy: unknown } {
  return typeof value === "function" && "proxy" in value;
}

function assertFunction(value: Unparsed, path: string): asserts value is Func {
  if (typeof value !== "function") {
    throw new TypeError(`Missing or malformed interface handler at ${path}.`);
  }
}

function planProxyAttachment(
  proxy: Unparsed,
  implementation: Unparsed,
  receiver: UnparsedRecord,
  path: string,
): AttachmentPlan | undefined {
  if (isAsyncProxy(proxy)) {
    assertFunction(implementation, path);
    const callback = bindHandler(implementation, receiver);
    return attachLeased(proxy, () => proxy.onCall(callback));
  }
  if (!isRegisteringProxy(proxy)) {
    return;
  }
  if (!isRecord(implementation)) {
    throw new TypeError(`Missing or malformed interface handler at ${path}.`);
  }
  const register = implementation.register;
  assertFunction(register, `${path}.register`);
  const unregister = implementation.unregister;
  assertFunction(unregister, `${path}.unregister`);
  const boundRegister = bindHandler(register, implementation);
  const boundUnregister = bindHandler(unregister, implementation);
  return attachLeased(proxy, () =>
    proxy.onHandlers(boundRegister, boundUnregister),
  );
}

/**
 * The value an implementation answers under a key, read as `implementation[key]`
 * so getters and Proxy traps see the implementation as their receiver. A key
 * that is an `Object.prototype` name, is not the implementation's own, and
 * resolves to that root's own value is treated as not implemented.
 */
function implementedAt(implementation: UnparsedRecord, key: string): Unparsed {
  const answeredByRoot =
    Object.hasOwn(Object.prototype, key) &&
    !Object.hasOwn(implementation, key) &&
    implementation[key] ===
      Object.getOwnPropertyDescriptor(Object.prototype, key)?.value;
  return answeredByRoot ? undefined : implementation[key];
}

/**
 * The namespace a native `import()` builds for a CommonJS module carries the
 * whole exports object as `default` and `module.exports`, so that object is the
 * declaration. An ES module's own `default` export has no such pair.
 */
function declaredBy(declaration: UnparsedRecord): UnparsedRecord {
  const exported = declaration["module.exports"];
  return types.isModuleNamespaceObject(declaration) &&
    isRecord(exported) &&
    declaration.default === exported
    ? exported
    : declaration;
}

function createAttachmentPlan(
  declaration: UnparsedRecord,
  implementation: UnparsedRecord,
  path = "implementation",
  ancestors = new Set<object>(),
): AttachmentPlan[] {
  ancestors.add(declaration);
  const plans: AttachmentPlan[] = [];
  for (const [key, declared] of Object.entries(declaredBy(declaration))) {
    const implemented = implementedAt(implementation, key);
    const proxy = carriesProxy(declared) ? declared.proxy : declared;
    const proxyPlan = planProxyAttachment(
      proxy,
      implemented,
      implementation,
      `${path}.${key}`,
    );
    if (proxyPlan) {
      plans.push(proxyPlan);
      continue;
    }
    if (isRecord(declared) && !IsInterfaceProxy(declared)) {
      if (ancestors.has(declared)) {
        throw new TypeError(
          `declaration contains a cycle at ${path.replace(/^implementation/, "declaration")}.${key}.`,
        );
      }
      const nestedImplementation = isRecord(implemented) ? implemented : {};
      plans.push(
        ...createAttachmentPlan(
          declared,
          nestedImplementation,
          `${path}.${key}`,
          ancestors,
        ),
      );
    }
  }
  ancestors.delete(declaration);
  return plans;
}

function attachImplementation(declaration: Unparsed, implementation: Unparsed) {
  if (!isRecord(declaration) || !isRecord(implementation)) {
    throw new TypeError(
      "Interface declaration and implementation must be objects.",
    );
  }
  const plans = createAttachmentPlan(declaration, implementation);
  const rollbacks: Array<() => void> = [];
  try {
    for (const plan of plans) {
      plan(rollbacks);
    }
  } catch (error) {
    for (const rollback of rollbacks.reverse()) {
      rollback();
    }
    throw error;
  }
}

interface MaybeThenable {
  readonly then?: unknown;
}

function isThenable(value: Unparsed): value is PromiseLike<unknown> {
  if ((typeof value !== "object" && typeof value !== "function") || !value) {
    return false;
  }
  const holder: MaybeThenable = value;
  return typeof holder.then === "function";
}

/**
 * Implements an interface with the provided implementation.
 *
 * Links a declared interface with its implementation, setting up the necessary proxies
 * for cross-module communication. EventProxy declarations need no implementation.
 * Validates all required handlers before attaching: async proxies need a function,
 * and registering proxies need both register and unregister callbacks.
 * Each handler is called with the object that holds it as `this`.
 * When attaching a handler throws, every handler this call attached is detached
 * by its own lease, and the provider it replaced is attached again, before the
 * error propagates.
 *
 * @param declaration The interface declaration to implement
 * @param implementation The implementation of the interface
 * @returns An object containing the declaration and implementation
 * @throws {TypeError} For malformed arguments, a cycle in the declaration, or missing handlers.
 */
export function ImplementInterface<
  T extends object,
  T2 extends InterfaceToImpl<T>,
>(declaration: T, implementation: T2): { declaration: T; implementation: T2 };

/**
 * @deprecated Please use the non-async version of this function.
 */
export function ImplementInterface<
  T extends object,
  T2 extends InterfaceToImpl<T>,
>(
  declaration: T | PromiseLike<T>,
  implementation: T2 | PromiseLike<T2>,
): Promise<{ declaration: Awaited<T>; implementation: T2 }>;

export function ImplementInterface<
  T extends Record<string, any>,
  T2 extends Record<string, any>,
>(
  declaration: T | PromiseLike<T>,
  implementation: T2 | PromiseLike<T2>,
):
  | { declaration: T; implementation: T2 }
  | Promise<{ declaration: T; implementation: T2 }> {
  if (isThenable(declaration) || isThenable(implementation)) {
    return Promise.all([declaration, implementation]).then(([decl, impl]) => {
      attachImplementation(decl, impl);
      return { declaration: decl, implementation: impl };
    });
  }
  attachImplementation(declaration, implementation);
  return { declaration, implementation };
}

/**
 * Gets the connections to the implementations of an interface, as seen by the
 * module whose work is running.
 *
 * @param interfaceID The ID of the interface to get instances for
 * @returns Array of interface connections; empty outside a module context
 */
export function GetInterfaceInstances(
  interfaceID: string,
): InterfaceConnection[] {
  const module = GetResponsibleModule();
  if (!module || !Object.hasOwn(internal.interfaceConnections, module))
    return [];
  const connections = internal.interfaceConnections[module];
  return Object.hasOwn(connections, interfaceID)
    ? connections[interfaceID]
    : [];
}

/**
 * Gets one connection to an implementation of an interface, as seen by the
 * module whose work is running.
 *
 * @param interfaceID The ID of the interface to get an instance for
 * @param connectionID The ID of the specific connection to retrieve
 * @returns The interface connection, or undefined if not found or outside a module context
 */
export function GetInterfaceInstance(
  interfaceID: string,
  connectionID: string,
): InterfaceConnection | undefined {
  return GetInterfaceInstances(interfaceID).find(
    (connection) => connection.id === connectionID,
  );
}

export * from "./modules";
export * from "./runtime";
