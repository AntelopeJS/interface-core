import { expect } from "chai";

import { AsyncProxy, ImplementInterface, RegisteringProxy } from "..";

describe("ImplementInterface receivers", () => {
  it("calls the methods of class instances on the instance that holds them", async () => {
    class Registry {
      readonly ids = new Set<string>();
      register(id: string) {
        this.ids.add(id);
      }
      unregister(id: string) {
        this.ids.delete(id);
      }
    }
    class Provider {
      readonly source = "the instance";
      readonly registry = new Registry();
      greet() {
        return `from ${this.source}`;
      }
    }
    const greet = new AsyncProxy<() => string>("test.method-this.greet");
    const registry = new RegisteringProxy<(id: string) => void>(
      "test.method-this.registry",
    );
    const provider = new Provider();

    ImplementInterface({ greet, registry }, provider);
    registry.register("kept");
    registry.register("removed");
    registry.unregister("removed");

    expect(await greet.call()).to.equal("from the instance");
    expect([...provider.registry.ids]).to.deep.equal(["kept"]);
  });

  it("calls a handler that is a Proxy answering no key", async () => {
    const greet = new AsyncProxy<() => string>("test.proxied-handler.greet");
    const handler = new Proxy(() => "from the handler", {
      get: () => undefined,
    });

    ImplementInterface({ greet }, { greet: handler });

    expect(await greet.call()).to.equal("from the handler");
  });

  it("reads a class getter with the instance as its receiver", async () => {
    class Provider {
      readonly handler = () => "from the instance";
      get greet() {
        return this.handler;
      }
    }
    const greet = new AsyncProxy<() => string>("test.class-getter.greet");

    ImplementInterface({ greet }, new Provider());

    expect(await greet.call()).to.equal("from the instance");
  });

  it("reads a getter backed by a private field", async () => {
    class Provider {
      readonly #handler = () => "from the private field";
      get greet() {
        return this.#handler;
      }
    }
    const greet = new AsyncProxy<() => string>("test.private-getter.greet");

    ImplementInterface({ greet }, new Provider());

    expect(await greet.call()).to.equal("from the private field");
  });

  it("reads a base-class getter with the subclass instance as its receiver", async () => {
    class Base {
      readonly who: string = "base";
      get greet() {
        return () => this.who;
      }
    }
    class Derived extends Base {
      override readonly who = "derived";
    }
    const greet = new AsyncProxy<() => string>("test.base-getter.greet");

    ImplementInterface({ greet }, new Derived());

    expect(await greet.call()).to.equal("derived");
  });

  it("answers from a Proxy's get trap rather than its target's prototype", async () => {
    class Target {
      greet() {
        return "from the target";
      }
    }
    const greet = new AsyncProxy<() => string>("test.proxy.greet");
    const provider = new Proxy(new Target(), {
      get: (_target, key) =>
        key === "greet" ? () => "from the trap" : undefined,
    });

    ImplementInterface({ greet }, provider);

    expect(await greet.call()).to.equal("from the trap");
  });
});
