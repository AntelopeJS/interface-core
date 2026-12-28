import "reflect-metadata";

import type { ConfigVarProvider } from "./config";
import type { Class, DecoratorTarget } from "./decorators";
import { type InterfaceConnection, internal } from "./internal";
import {
  type AsyncProxy,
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

type Func<A extends any[] = any[], R = any> = (...args: A) => R;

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

interface AttachmentPlan {
  /** Attaches the handlers, and adds what undoes it to `rollbacks` as it goes. */
  attach(rollbacks: Array<() => void>): void;
}

function assertProxyMethod(
  value: Unparsed,
  name: string,
): asserts value is Func {
  if (typeof value !== "function") {
    throw new TypeError(`Interface proxy has no ${name} method.`);
  }
}

/** False for a proxy built by an older copy of this package. */
function canHoldProvider(
  proxy: UnparsedRecord,
): proxy is UnparsedRecord & { holdProvider(): () => void } {
  return typeof proxy.holdProvider === "function";
}

function leasedPlan(
  proxy: UnparsedRecord,
  name: "onCall" | "onHandlers",
  receiver: UnparsedRecord,
  handlers: Func[],
): AttachmentPlan {
  const callbacks = handlers.map((handler) =>
    Function.prototype.bind.call<Func, [UnparsedRecord], Func>(
      handler,
      receiver,
    ),
  );
  return {
    attach: (rollbacks) => {
      if (canHoldProvider(proxy)) {
        rollbacks.push(proxy.holdProvider());
      }
      const attach = name === "onCall" ? proxy.onCall : proxy.onHandlers;
      assertProxyMethod(attach, name);
      const lease: unknown = attach.call(proxy, ...callbacks);
      rollbacks.push(() => {
        const detach = proxy.detach;
        assertProxyMethod(detach, "detach");
        detach.call(proxy, lease);
      });
    },
  };
}

type Unparsed = Parameters<ConfigVarProvider>[0];

type UnparsedRecord = Record<string, Unparsed>;

function isRecord(value: Unparsed): value is UnparsedRecord {
  return typeof value === "object" && value !== null;
}

function assertAcyclic(declaration: UnparsedRecord) {
  const visited = new WeakSet<object>();
  const active = new WeakSet<object>();

  const visit = (current: Unparsed, path: string) => {
    if (
      !isRecord(current) ||
      visited.has(current) ||
      IsInterfaceProxy(current)
    ) {
      return;
    }
    if (active.has(current)) {
      throw new TypeError(`declaration contains a cycle at ${path}.`);
    }
    active.add(current);
    for (const [key, child] of Object.entries(current)) {
      visit(child, `${path}.${key}`);
    }
    active.delete(current);
    visited.add(current);
  };

  visit(declaration, "declaration");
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
  if (IsInterfaceProxy(proxy, "event")) {
    return;
  }
  if (!isRecord(proxy)) {
    return;
  }
  if (IsInterfaceProxy(proxy, "async")) {
    assertFunction(implementation, path);
    return leasedPlan(proxy, "onCall", receiver, [implementation]);
  }
  if (!IsInterfaceProxy(proxy, "registering")) {
    return;
  }
  if (!isRecord(implementation)) {
    throw new TypeError(`Missing or malformed interface handler at ${path}.`);
  }
  const register = implementation.register;
  assertFunction(register, `${path}.register`);
  const unregister = implementation.unregister;
  assertFunction(unregister, `${path}.unregister`);
  return leasedPlan(proxy, "onHandlers", implementation, [
    register,
    unregister,
  ]);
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

function createAttachmentPlan(
  declaration: UnparsedRecord,
  implementation: UnparsedRecord,
  path = "implementation",
): AttachmentPlan[] {
  const plans: AttachmentPlan[] = [];
  for (const [key, declared] of Object.entries(declaration)) {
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
      const nestedImplementation = isRecord(implemented) ? implemented : {};
      plans.push(
        ...createAttachmentPlan(
          declared,
          nestedImplementation,
          `${path}.${key}`,
        ),
      );
    }
  }
  return plans;
}

function attachImplementation(declaration: Unparsed, implementation: Unparsed) {
  if (!isRecord(declaration) || !isRecord(implementation)) {
    throw new TypeError(
      "Interface declaration and implementation must be objects.",
    );
  }
  assertAcyclic(declaration);
  const plans = createAttachmentPlan(declaration, implementation);
  const rollbacks: Array<() => void> = [];
  try {
    for (const plan of plans) {
      plan.attach(rollbacks);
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
  const decl = declaration;
  attachImplementation(decl, implementation);
  return { declaration: decl, implementation };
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
  const module = GetResponsibleModule();
  if (!module || !Object.hasOwn(internal.interfaceConnections, module)) return;
  const connections = internal.interfaceConnections[module];
  if (!Object.hasOwn(connections, interfaceID)) return;
  return connections[interfaceID].find(
    (connection) => connection.id === connectionID,
  );
}

export * from "./modules";
export * from "./runtime";
