import { expect } from "chai";

import { internal } from "../internal";
import { Events, RunWithModuleContext } from "../modules";
import {
  AsyncProxy,
  EventProxy,
  GetResponsibleModule,
  RegisteringProxy,
} from "..";

describe("generation-owned cleanup", () => {
  afterEach(() => {
    internal.testStubMode = false;
  });

  it("keeps a same-module and provider replacement after stale cleanup", async () => {
    const proxy = new AsyncProxy<() => string>("generation.async");
    let oldLease: ReturnType<typeof proxy.onCall> | undefined;
    RunWithModuleContext(
      { module: "shared", owner: "shared#old", provider: "shared" },
      () => {
        oldLease = proxy.onCall(() => "old");
      },
    );
    RunWithModuleContext(
      { module: "shared", owner: "shared#new", provider: "shared" },
      () => proxy.onCall(() => "new"),
    );

    proxy.detach(oldLease);
    RunWithModuleContext(
      { module: "shared", owner: "shared#old", provider: "shared" },
      () => {
        Events.ModuleDestroyed.emit("shared");
        Events.ModuleDestroyed.emit("shared");
      },
    );

    expect(internal.knownAsync.has("shared#old")).to.equal(false);
    expect(internal.knownAsync.has("shared#new")).to.equal(true);
    expect(
      await RunWithModuleContext(
        {
          module: "consumer",
          owner: "consumer#1",
        },
        () => proxy.call(),
      ),
    ).to.equal("new");
  });

  it("keeps registering replacements after old automatic cleanup", () => {
    const proxy = new RegisteringProxy<(id: string) => void>(
      "generation.registering",
    );
    const calls: string[] = [];
    RunWithModuleContext(
      { module: "shared", owner: "shared-register#old", provider: "shared" },
      () =>
        proxy.onHandlers(
          (id) => calls.push(`old:${id}`),
          () => undefined,
        ),
    );
    RunWithModuleContext(
      { module: "shared", owner: "shared-register#new", provider: "shared" },
      () =>
        proxy.onHandlers(
          (id) => calls.push(`new:${id}`),
          () => undefined,
        ),
    );
    RunWithModuleContext(
      { module: "shared", owner: "shared-register#old", provider: "shared" },
      () => Events.ModuleDestroyed.emit("shared"),
    );

    expect(internal.knownRegisters.has("shared-register#old")).to.equal(false);
    expect(internal.knownRegisters.has("shared-register#new")).to.equal(true);
    proxy.register("item");

    expect(calls).to.deep.equal(["new:item"]);
  });

  it("keeps split handlers owned by their replacement generation", () => {
    const proxy = new RegisteringProxy<(id: string) => void>(
      "generation.split-registering",
    );
    const calls: string[] = [];
    RunWithModuleContext(
      { module: "shared", owner: "split#old", provider: "shared" },
      () => proxy.onRegister((id) => calls.push(`old-register:${id}`)),
    );
    RunWithModuleContext(
      { module: "shared", owner: "split#new", provider: "shared" },
      () => proxy.onUnregister((id) => calls.push(`new-unregister:${id}`)),
    );
    proxy.register("item");

    expect(calls).to.deep.equal(["old-register:item"]);

    RunWithModuleContext(
      { module: "shared", owner: "split#old", provider: "shared" },
      () => {
        Events.ModuleDestroyed.emit("shared");
        Events.ModuleDestroyed.emit("shared");
      },
    );
    proxy.unregister("item");

    expect(calls).to.deep.equal(["old-register:item", "new-unregister:item"]);
    expect(internal.knownRegisters.has("split#old")).to.equal(false);
    expect(internal.knownRegisters.has("split#new")).to.equal(true);

    RunWithModuleContext(
      { module: "shared", owner: "split#new", provider: "shared" },
      () => {
        Events.ModuleDestroyed.emit("shared");
        Events.ModuleDestroyed.emit("shared");
      },
    );
    internal.testStubMode = true;

    expect(() => proxy.register("detached")).to.throw();
    expect(internal.knownRegisters.has("split#new")).to.equal(false);
  });
});

describe("generation-owned cleanup of reverse split handlers", () => {
  afterEach(() => {
    internal.testStubMode = false;
  });

  it("keeps reverse split handlers until their owner is destroyed", () => {
    const proxy = new RegisteringProxy<(id: string) => void>(
      "generation.reverse-split-registering",
    );
    const calls: string[] = [];
    RunWithModuleContext(
      { module: "shared", owner: "reverse#old", provider: "shared" },
      () => proxy.onUnregister((id) => calls.push(`old-unregister:${id}`)),
    );
    RunWithModuleContext(
      { module: "shared", owner: "reverse#new", provider: "shared" },
      () => proxy.onRegister((id) => calls.push(`new-register:${id}`)),
    );
    proxy.register("active");
    proxy.unregister("active");
    proxy.register("survivor");

    expect(calls).to.deep.equal([
      "new-register:active",
      "old-unregister:active",
      "new-register:survivor",
    ]);

    RunWithModuleContext(
      { module: "shared", owner: "reverse#old", provider: "shared" },
      () => {
        Events.ModuleDestroyed.emit("shared");
        Events.ModuleDestroyed.emit("shared");
      },
    );
    proxy.unregister("survivor");
    proxy.register("replacement");

    expect(calls.at(-1)).to.equal("new-register:replacement");
    expect(internal.knownRegisters.has("reverse#old")).to.equal(false);
    expect(internal.knownRegisters.has("reverse#new")).to.equal(true);

    RunWithModuleContext(
      { module: "shared", owner: "reverse#new", provider: "shared" },
      () => {
        Events.ModuleDestroyed.emit("shared");
        Events.ModuleDestroyed.emit("shared");
      },
    );
    internal.testStubMode = true;

    expect(() => proxy.register("detached")).to.throw();
    expect(internal.knownRegisters.has("reverse#new")).to.equal(false);
  });

  it("cleans only registrations and events from the destroyed owner", () => {
    const registrations = new RegisteringProxy<(id: string) => void>(
      "generation.consumer-registering",
    );
    const event = new EventProxy<() => void>("generation.consumer-event");
    const calls: string[] = [];
    registrations.onHandlers(
      () => undefined,
      (id) => calls.push(`remove:${id}`),
      true,
    );
    RunWithModuleContext({ module: "consumer", owner: "consumer#old" }, () => {
      registrations.register("old");
      event.register(() => calls.push("old-event"));
    });
    RunWithModuleContext({ module: "consumer", owner: "consumer#new" }, () => {
      registrations.register("new");
      event.register(() => calls.push("new-event"));
    });
    RunWithModuleContext({ module: "consumer", owner: "consumer#old" }, () => {
      Events.ModuleDestroyed.emit("consumer");
    });

    event.emit();

    expect(calls).to.deep.equal(["remove:old", "new-event"]);
  });
});

describe("generation-owned cleanup of event handlers", () => {
  const destroy = (module: string, owner: string) =>
    RunWithModuleContext({ module, owner }, () =>
      Events.ModuleDestroyed.emit(module),
    );

  it("keeps a handler two modules registered until both are destroyed, and calls it once", () => {
    const event = new EventProxy<() => void>("generation.shared-handler");
    const callers: Array<string | undefined> = [];
    const shared = () => callers.push(GetResponsibleModule());
    for (const module of ["first", "second"]) {
      RunWithModuleContext({ module, owner: `${module}#shared` }, () =>
        event.register(shared),
      );
    }

    event.emit();
    destroy("first", "first#shared");
    event.emit();
    destroy("second", "second#shared");
    event.emit();

    expect(callers).to.deep.equal(["first", "second"]);
  });

  it("removes a handler every module registered when it is unregistered", () => {
    const event = new EventProxy<() => void>("generation.unregistered-handler");
    let calls = 0;
    const shared = () => {
      calls += 1;
    };
    for (const module of ["first", "second"]) {
      RunWithModuleContext({ module }, () => event.register(shared));
    }

    event.unregister(shared);
    event.emit();

    expect(calls).to.equal(0);
  });

  it("does not call a destroyed module's own ModuleDestroyed handler, and calls the others", () => {
    const called: string[] = [];
    const own = () => called.push("own");
    const other = () => called.push("other");
    RunWithModuleContext({ module: "gone", owner: "gone#own" }, () =>
      Events.ModuleDestroyed.register(own),
    );
    RunWithModuleContext({ module: "observer", owner: "observer#1" }, () =>
      Events.ModuleDestroyed.register(other),
    );

    destroy("gone", "gone#own");
    Events.ModuleDestroyed.unregister(other);

    expect(called).to.deep.equal(["other"]);
  });
});

describe("proxies the runtime keeps for module releases", () => {
  it("keeps an event proxy only while it has a handler", () => {
    const event = new EventProxy<() => void>("generation.kept-event");
    const handler = () => undefined;
    expect(internal.knownEvents.has(event)).to.equal(false);

    event.register(handler);
    expect(internal.knownEvents.has(event)).to.equal(true);

    event.unregister(handler);
    expect(internal.knownEvents.has(event)).to.equal(false);
  });

  it("keeps a registering proxy only while it has an entry", () => {
    const proxy = new RegisteringProxy<(id: string) => void>(
      "generation.kept-registering",
    );
    expect(internal.registeringProxies.has(proxy)).to.equal(false);

    proxy.register("entry");
    expect(internal.registeringProxies.has(proxy)).to.equal(true);

    proxy.unregister("entry");
    expect(internal.registeringProxies.has(proxy)).to.equal(false);
  });

  it("ends the release of a module whose entries two proxies hand to each other", () => {
    const enabled = new RegisteringProxy<(id: string) => void>();
    const disabled = new RegisteringProxy<(id: string) => void>();
    const moves: string[] = [];
    const move = (name: string, target: typeof enabled) => (id: string) => {
      moves.push(name);
      if (moves.length < 10) {
        target.register(id);
      }
    };
    enabled.onHandlers(() => undefined, move("disable", disabled), true);
    disabled.onHandlers(() => undefined, move("enable", enabled), true);
    const owner = "toggled#1";
    RunWithModuleContext({ module: "toggled", owner }, () =>
      enabled.register("page"),
    );

    RunWithModuleContext({ module: "toggled", owner }, () =>
      Events.ModuleDestroyed.emit("toggled"),
    );

    expect(moves.slice(0, 2)).to.deep.equal(["disable", "enable"]);
    expect(moves).to.have.length.below(10);
  });
});
