import { expect } from "chai";

import { internal } from "../internal";
import { rejectionOf } from "./rejection";
import {
  ImplementInterface,
  InterfaceFunction,
  isMissingProviderError,
  RegisteringProxy,
  ReleaseOwner,
  RunWithModuleContext,
} from "..";

const HEALTHY = { module: "healthy", owner: "healthy#replacement" };
const BROKEN = { module: "broken", owner: "broken#replacement" };

function declare() {
  return {
    greet: InterfaceFunction<() => string>("test.replacement.greet"),
    pages: new RegisteringProxy<(id: string) => void>("test.replacement.pages"),
  };
}

function implementation(name: string, calls: string[]) {
  return {
    greet: () => name,
    pages: {
      register: (id: string) => {
        calls.push(`${name}:register:${id}`);
      },
      unregister: (id: string) => {
        calls.push(`${name}:unregister:${id}`);
      },
    },
  };
}

describe("a provider that fails to replace another one", () => {
  let savedReporter: typeof internal.runtimeErrorReporter;

  beforeEach(() => {
    savedReporter = internal.runtimeErrorReporter;
    internal.testStubMode = true;
    internal.runtimeErrorReporter = (error) => {
      throw error;
    };
  });

  afterEach(() => {
    internal.runtimeErrorReporter = savedReporter;
    internal.testStubMode = false;
    ReleaseOwner(HEALTHY.owner);
    ReleaseOwner(BROKEN.owner);
  });

  function failToReplace(
    declaration: ReturnType<typeof declare>,
    onReplay = () => {},
  ) {
    const broken = implementation("broken", []);
    broken.pages.register = () => {
      onReplay();
      throw new Error("replay failed");
    };
    RunWithModuleContext(BROKEN, () =>
      expect(() => ImplementInterface(declaration, broken)).to.throw(
        "replay failed",
      ),
    );
  }

  it("leaves every handler of the current provider attached", async () => {
    const declaration = declare();
    const calls: string[] = [];
    RunWithModuleContext(HEALTHY, () =>
      ImplementInterface(declaration, implementation("healthy", calls)),
    );
    declaration.pages.register("home");

    failToReplace(declaration);
    declaration.pages.register("about");
    declaration.pages.unregister("home");

    expect(await declaration.greet()).to.equal("healthy");
    expect(calls).to.deep.equal([
      "healthy:register:home",
      "healthy:register:about",
      "healthy:unregister:home",
    ]);
  });

  it("still releases the current provider with its owner afterwards", async () => {
    const declaration = declare();
    RunWithModuleContext(HEALTHY, () =>
      ImplementInterface(declaration, implementation("healthy", [])),
    );
    declaration.pages.register("home");

    failToReplace(declaration);
    ReleaseOwner(HEALTHY.owner);

    expect(
      isMissingProviderError(
        await rejectionOf(declaration.greet(), isMissingProviderError),
      ),
    ).to.equal(true);
    expect(() => declaration.pages.register("about")).to.throw(
      "without implementation",
    );
  });

  it("does not bring back a provider released while its replacement attached", async () => {
    const declaration = declare();
    RunWithModuleContext(HEALTHY, () =>
      ImplementInterface(declaration, implementation("healthy", [])),
    );
    declaration.pages.register("home");

    failToReplace(declaration, () => ReleaseOwner(HEALTHY.owner));

    expect(
      isMissingProviderError(
        await rejectionOf(declaration.greet(), isMissingProviderError),
      ),
    ).to.equal(true);
  });
});
