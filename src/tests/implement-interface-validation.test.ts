import { expect } from "chai";
import { runInNewContext } from "node:vm";

import { internal } from "../internal";
import { isError, rejectionOf } from "./rejection";
import {
  AsyncProxy,
  ImplementInterface,
  InterfaceFunction,
  isMissingProviderError,
  isModuleContextInvalidatedError,
  RegisteringProxy,
  ReleaseOwner,
  RunWithModuleContext,
} from "..";

type SelfReferencing = { self?: unknown };

describe("ImplementInterface validation", () => {
  afterEach(() => {
    internal.testStubMode = false;
  });

  it("validates every handler before attaching any of them", async () => {
    const first = new AsyncProxy<() => string>("test.atomic.first");
    const second = new AsyncProxy<() => string>("test.atomic.second");

    expect(() =>
      ImplementInterface(
        { first, second },
        {
          first: () => "attached",
        },
      ),
    ).to.throw("implementation.second");

    internal.testStubMode = true;
    const error = await rejectionOf(first.call(), isError);
    expect(isMissingProviderError(error)).to.equal(true);
  });

  it("keeps the current provider when a released owner fails to implement", async () => {
    const declaration = {
      greet: InterfaceFunction<() => string>("test.stale-owner.greet"),
    };
    RunWithModuleContext({ module: "provider", owner: "provider#2" }, () =>
      ImplementInterface(declaration, { greet: () => "healthy" }),
    );

    RunWithModuleContext({ module: "provider", owner: "provider#1" }, () => {
      ReleaseOwner("provider#1");
      expect(() => ImplementInterface(declaration, { greet: () => "stale" }))
        .to.throw()
        .that.satisfies(isModuleContextInvalidatedError);
    });

    internal.testStubMode = true;
    expect(await declaration.greet()).to.equal("healthy");
    ReleaseOwner("provider#2");
  });

  it("rejects malformed registering handlers atomically", () => {
    const proxy = new RegisteringProxy<(id: string) => void>(
      "test.malformed-registering",
    );
    const implementation = {
      proxy: { register: () => undefined, unregister: () => undefined },
    };
    Reflect.deleteProperty(implementation.proxy, "unregister");
    expect(() => ImplementInterface({ proxy }, implementation)).to.throw(
      "implementation.proxy.unregister",
    );
  });

  it("rejects cycles in declarations", () => {
    const declaration: SelfReferencing = {};
    declaration.self = declaration;
    expect(() => ImplementInterface(declaration, {})).to.throw(
      "declaration contains a cycle",
    );
  });

  it("attaches to a proxy whose queued call has an argument that refers to itself", async () => {
    const proxy = new AsyncProxy<(value: SelfReferencing) => string>(
      "test.queued-cycle",
    );
    const argument: SelfReferencing = {};
    argument.self = argument;
    const pending = proxy.call(argument);

    ImplementInterface({ proxy }, { proxy: () => "served" });

    expect(await pending).to.equal("served");
  });

  it("attaches the methods a class instance implements through its prototype", async () => {
    class Provider {
      greet() {
        return "from the prototype";
      }
    }
    const greet = new AsyncProxy<() => string>("test.class-instance.greet");

    ImplementInterface({ greet }, new Provider());

    expect(await greet.call()).to.equal("from the prototype");
  });

  it("does not take a handler from Object.prototype", () => {
    const toString = new AsyncProxy<() => string>(
      "test.object-prototype.toString",
    );

    expect(() => ImplementInterface({ toString }, {})).to.throw(
      "implementation.toString",
    );
  });

  it("attaches an Object.prototype name that a class implements itself", async () => {
    class Provider {
      toString() {
        return "from the class";
      }
    }
    const toString = new AsyncProxy<() => string>(
      "test.class-instance.toString",
    );

    ImplementInterface({ toString }, new Provider());

    expect(await toString.call()).to.equal("from the class");
  });

  it("awaits thenables and promises created in another realm", async () => {
    const proxy = new AsyncProxy<() => string>("test.cross-realm-promise");
    await runInNewContext(
      `ImplementInterface(
        Promise.resolve(declaration),
        { then(resolve) { resolve(implementation); } },
      )`,
      {
        ImplementInterface,
        declaration: { proxy },
        implementation: { proxy: () => "resolved" },
      },
    );
    expect(await proxy.call()).to.equal("resolved");
  });
});

describe("ImplementInterface with an implementation that holds more than handlers", () => {
  it("reads only the declared members of an implementation, which can refer to itself", async () => {
    const provider = {
      greet: () => "served",
      get undeclared(): string {
        throw new Error("read an undeclared member");
      },
      holder: { provider: {} },
    };
    provider.holder.provider = provider;
    const greet = new AsyncProxy<() => string>("test.undeclared-members");

    ImplementInterface({ greet }, provider);

    expect(await greet.call()).to.equal("served");
  });
});
