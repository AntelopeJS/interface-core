---
name: core-interface
description: Provides the AntelopeJS core interface primitives - AsyncProxy/EventProxy/RegisteringProxy, InterfaceFunction, ImplementInterface, GetMetadata, decorator factories, module lifecycle events, structured Logging, and defineConfig. Use when importing from "@antelopejs/interface-core" (or its /decorators, /modules, /proxies, /runtime, /config, /logging subpaths), when declaring or implementing an AntelopeJS interface, wiring cross-module calls or events, building custom decorators, subscribing to ModuleStarted/ModuleDestroyed or ModulesStarted/ModulesStopping, writing logs via Logging.Info/Error, or authoring antelope.config with defineConfig.
category: antelopejs-interface
tags: [antelopejs, interface, proxy, decorators, logging]
---

# @antelopejs/interface-core

Foundational primitives of the AntelopeJS interface system. An interface is a plain module of proxy
objects (the declaration); a provider attaches concrete behavior with `ImplementInterface`; consumers
call the declaration directly. All proxy calls cross module boundaries: they queue while no
implementation is attached and auto-detach when the providing module is unloaded. Decorator
factories, `GetMetadata`, and config types are ordinary consumer-side helpers (no proxy crossing).

## Import paths

```ts
import {
  InterfaceFunction,
  ImplementInterface,
  GetMetadata,
  GetInterfaceInstances,
  GetInterfaceInstance,
  AsyncProxy,
  EventProxy,
  RegisteringProxy,
  GetResponsibleModule,
  type InterfaceToImpl,
} from "@antelopejs/interface-core";
import {
  MakeClassDecorator,
  MakeMethodDecorator,
  MakePropertyDecorator,
  MakeParameterDecorator,
} from "@antelopejs/interface-core/decorators"; // + many combined variants
import {
  Events,
  ListModules,
  GetModuleInfo,
  LoadModule,
  StartModule,
  StopModule,
  DestroyModule,
  ReloadModule,
} from "@antelopejs/interface-core/modules";
import {
  AsyncProxy,
  EventProxy,
  RegisteringProxy,
} from "@antelopejs/interface-core/proxies"; // same classes the root entry re-exports; pick one import site
import {
  GetRuntimeInfo,
  RegisterDevServer,
  DEV_REGISTRY_PATH,
} from "@antelopejs/interface-core/runtime";
import {
  defineConfig,
  type AntelopeConfig,
  type AntelopeModuleConfig,
} from "@antelopejs/interface-core/config";
import { Logging } from "@antelopejs/interface-core/logging";
```

## Declaring and implementing an interface

```ts
// declaration.ts - the interface contract
import { InterfaceFunction, EventProxy } from "@antelopejs/interface-core";

export const GetUser = InterfaceFunction<(id: string) => { name: string }>();
export const OnUserCreated = new EventProxy<(userId: string) => void>();
```

```ts
// provider module - attach the implementation
import { ImplementInterface } from "@antelopejs/interface-core";
import * as UserInterface from "./declaration";

ImplementInterface(UserInterface, {
  GetUser(id) {
    return { name: "Alice" };
  },
});
```

```ts
// consumer - call the declaration; always returns a Promise
import { Logging } from "@antelopejs/interface-core/logging";
import { GetUser, OnUserCreated } from "./declaration";

const user = await GetUser("42");
OnUserCreated.register((userId) => Logging.Info("created", userId));
```

For a `RegisteringProxy` field, the implementation entry is an object:
`{ register: (id, ...args) => void, unregister: (id) => void }`. `EventProxy` fields are never
implemented; providers `emit` on them, consumers `register`/`unregister` handlers.
`emitTo(accepts, ...args)` emits only to handlers whose registration context `accepts` takes.

The declaration is any object (`T extends object`), so a declaration typed by a TypeScript
`interface`, which has no index signature, is accepted. `InterfaceToImpl<T>`, exported from
`@antelopejs/interface-core`, types an implementation by its declaration: every member is optional
in the type, an `AsyncProxy<F>` takes an `F`, a `RegisteringProxy` takes `{ register, unregister }`,
an `EventProxy` takes nothing (`never`), and a nested object takes its own `InterfaceToImpl`.

```ts
import {
  AsyncProxy,
  ImplementInterface,
  type InterfaceToImpl,
} from "@antelopejs/interface-core";

interface ClockInterface {
  now: AsyncProxy<() => number>;
}

const clock: ClockInterface = { now: new AsyncProxy<() => number>() };
const implementation: InterfaceToImpl<ClockInterface> = {
  now: () => Date.now(),
};

ImplementInterface(clock, implementation);
```

## Lifecycle events

`Events` from `@antelopejs/interface-core/modules` holds `EventProxy` instances the core emits. Register a handler with `.register(...)`.

- `Events.ModuleStarted`: after one module's `start` completed; the handler receives the module ID.
- `Events.ModuleDestroyed`: after one module instance was destroyed; the handler receives the module ID.
- `Events.ModulesStarted`: once every requested module has started (not when one fails to start); no argument.
- `Events.ModulesStopping`: once per start, before the project's modules stop; no argument. Single-module stops do not fire it.

```ts
import { Events } from "@antelopejs/interface-core/modules";
import { Logging } from "@antelopejs/interface-core/logging";

Events.ModuleStarted.register((moduleId: string) => {
  Logging.Info(`started ${moduleId}`);
});
Events.ModulesStarted.register(() => Logging.Info("project ready"));
```

## Logging

```ts
import { Logging } from "@antelopejs/interface-core/logging";

Logging.Info("hello"); // main channel; also Error/Warn/Debug/Trace
const ch = new Logging.Channel("database"); // named channel
ch.Debug("query", { ms: 12 });
```

## Gotchas

- `InterfaceFunction` calls always return a `Promise`, even for sync implementations. Unimplemented
  calls queue indefinitely (no timeout); an `await` before any provider attaches simply waits. In
  `ajs module test` stub mode they reject instead with "Interface function called without
  implementation in test environment. Ensure the required module is loaded in your test config.".
- Detect the package's errors and channels with their guards, never `instanceof`, which is false
  for a value built by another copy of the package: `isMissingProviderError`,
  `isAmbiguousProviderError`, `isProviderQueueFullError`, `isModuleContextInvalidatedError` (root
  export, matching on `code`) and `Logging.isChannel`.
- Prefer the synchronous `ImplementInterface(decl, impl)`; the Promise-accepting overload is
  deprecated. `InterfaceToImpl` marks every key optional, but handlers are still validated at run
  time: every declared async proxy needs a function and every registering proxy needs both
  `register` and `unregister`, or the call throws `TypeError` before attaching anything. The
  implementation can be a class instance: each handler runs with the object that holds it as `this`.
- Module attribution (`GetResponsibleModule`) reads the async module context the core enters for
  each module. Provider callbacks run in the provider's context and event handlers in their
  registrant's; a function passed as an argument runs in whichever context invokes it.
- An error thrown by an event handler, a replayed registration, or a module's cleanup reaches no
  caller: it is logged at level `ERROR` on the `interface-core` channel, and the rest still runs.
- `RegisteringProxy` replays existing registrations to a newly attached provider (hot reload safe).
  A `register` whose provider callback throws passes the error to the caller and is not replayed.
  `EventProxy.register` deduplicates by function identity and module, and an emission calls a
  function once however many modules registered it; both auto-clean handlers of destroyed modules
  via `Events.ModuleDestroyed`, so a module never receives its own `ModuleDestroyed`: clean up in
  its `destroy` callback.
- `AsyncProxy<F>` and `InterfaceFunction<F>` take one type argument; the result type is
  `Awaited<ReturnType<F>>`.
- A `RegisteringProxy` without a type argument types the id and arguments as `unknown`; pass the
  register signature (`RegisteringProxy<(id: string, path: string) => void>`) to type them.
- `GetMetadata` needs a metadata class with a static `key: symbol` and a constructor that takes a
  `DecoratorTarget` (or `object`), since it is also built for each prototype up the chain; it
  inherits from the prototype chain by default (pass `inherit = false` to disable). `reflect-metadata` is loaded by the main
  entry point.
- `ModuleDefinition.source` is a `ModuleDefinitionSource`: a `type` string (`local`, `git`,
  `package`, `local-folder` are built in) plus the optional fields of those kinds; unknown fields
  are type errors. `ConfigVarProvider<Config = unknown>` takes the module's configuration type.
- `ModuleDefinition.importOverrides` is a `Record<string, string[]>`, unlike the project file's
  `importOverrides`: do not copy one into the other. `ModuleDefinition.connections` takes the
  project file's list form (`ImportOverride[]`, with connection `id`s and optional `source`); when
  given, it is complete and `importOverrides` is ignored. To load a module again the same way, pass
  `connections` from `GetModuleInfo` to `LoadModule`.
- `ModuleDefinition.exportPriority` means what `AntelopeModuleConfig.exportPriority` does.
  `@antelopejs/core` 1.26.3 and older neither read nor return `connections` and `exportPriority`:
  pass `importOverrides` too.
- `ReloadModule` reloads a module's code with the definition it was loaded with; it does not
  read `SaveModuleDeclaration`'s write. Pass a new definition to `LoadModule` to run it.
- `HoldReloads` queues the watcher's reloads until `ReleaseReloads(holdId)`; the last release resolves
  once the queued reloads finished. Outside watch mode a hold holds nothing.
- Decorator factory callbacks split their arguments: decorator targets first (class / target+key /
  target+key+descriptor), then the factory's own parameters.

## Deeper reference

See the shipped `.d.ts` files under `dist/` for exact signatures, and this package's `docs/`
chapters — Introduction, Proxies, Decorators, Metadata, Modules, Logging, Configuration,
Runtime — for the prose guides. Do not duplicate them here.
