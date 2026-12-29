import { expect } from "chai";

import { RUNTIME_PROTOCOL_VERSION } from "../internal";
import { type AttachmentLease } from "../proxies";
import {
  GetInterfaceProxyIdentity,
  ImplementInterface,
  IsInterfaceProxy,
} from "..";

const BRAND = Symbol.for("@antelopejs/interface-core/proxy");

describe("proxy brand", () => {
  it("recognises a brand of this runtime's protocol on any object", () => {
    const branded = {
      [BRAND]: {
        protocol: RUNTIME_PROTOCOL_VERSION,
        kind: "async",
        identity: "async:brand.current",
      },
    };

    expect(IsInterfaceProxy(branded, "async")).to.equal(true);
    expect(GetInterfaceProxyIdentity(branded)).to.equal("async:brand.current");
  });

  it("ignores a brand written by another protocol version", () => {
    const foreign = {
      [BRAND]: {
        protocol: RUNTIME_PROTOCOL_VERSION + 1,
        kind: "async",
        identity: "async:brand.foreign",
      },
    };

    expect(IsInterfaceProxy(foreign)).to.equal(false);
    expect(GetInterfaceProxyIdentity(foreign)).to.equal(undefined);
  });

  it("attaches and rolls back foreign protocol-4 proxies by lease without holdProvider", () => {
    const detached: Array<AttachmentLease | undefined> = [];
    let attachedCallback: (() => string) | undefined;
    const lease: AttachmentLease = { owner: "foreign", generation: 1 };
    const asyncProxy = {
      [BRAND]: {
        protocol: RUNTIME_PROTOCOL_VERSION,
        kind: "async" as const,
        identity: "async:brand.foreign-v0",
      },
      onCall(callback: () => string) {
        attachedCallback = callback;
        return lease;
      },
      detach(givenLease?: AttachmentLease) {
        detached.push(givenLease);
      },
    };
    const failingRegistering = {
      [BRAND]: {
        protocol: RUNTIME_PROTOCOL_VERSION,
        kind: "registering" as const,
        identity: "registering:brand.foreign-fail",
      },
      onHandlers() {
        throw new Error("attach failed");
      },
      detach() {},
    };
    const implementation = {
      label: "bound",
      call() {
        return this.label;
      },
      reg: { register: () => undefined, unregister: () => undefined },
    };

    ImplementInterface<{}, {}>({ call: asyncProxy }, implementation);
    expect(attachedCallback?.()).to.equal("bound");

    expect(() =>
      ImplementInterface<{}, {}>(
        { call: asyncProxy, reg: failingRegistering },
        implementation,
      ),
    ).to.throw("attach failed");
    expect(detached).to.deep.equal([lease]);
  });
});
