import { expect } from "chai";
import { runInNewContext } from "node:vm";

import {
  AMBIGUOUS_PROVIDER_CODE,
  AmbiguousProviderError,
  isAmbiguousProviderError,
  isMissingProviderError,
  isModuleContextInvalidatedError,
  isProviderQueueFullError,
  MISSING_PROVIDER_CODE,
  MissingProviderError,
  MODULE_CONTEXT_INVALIDATED_CODE,
  ModuleContextInvalidatedError,
  PROVIDER_QUEUE_FULL_CODE,
  ProviderQueueFullError,
} from "..";

const GUARDS = [
  {
    name: "isMissingProviderError",
    guard: isMissingProviderError,
    code: MISSING_PROVIDER_CODE,
    create: () => new MissingProviderError(),
  },
  {
    name: "isAmbiguousProviderError",
    guard: isAmbiguousProviderError,
    code: AMBIGUOUS_PROVIDER_CODE,
    create: () => new AmbiguousProviderError("test.proxy", ["a", "b"]),
  },
  {
    name: "isProviderQueueFullError",
    guard: isProviderQueueFullError,
    code: PROVIDER_QUEUE_FULL_CODE,
    create: () => new ProviderQueueFullError("test.proxy", 2),
  },
  {
    name: "isModuleContextInvalidatedError",
    guard: isModuleContextInvalidatedError,
    code: MODULE_CONTEXT_INVALIDATED_CODE,
    create: () => new ModuleContextInvalidatedError("module"),
  },
];

describe("error guards", () => {
  for (const { name, guard, code } of GUARDS) {
    describe(`${name}`, () => {
      it("accepts an error and error subclass carrying its code from another realm", () => {
        const foreignRealmError: unknown = runInNewContext(
          "Object.assign(new Error('other realm'), { code })",
          { code },
        );
        const foreignRealmSubclass: unknown = runInNewContext(
          "class CopyError extends Error { constructor() { super('copy'); this.code = code; } } new CopyError()",
          { code },
        );
        expect(foreignRealmError instanceof Error).to.equal(false);
        expect(foreignRealmSubclass instanceof Error).to.equal(false);
        expect(guard(foreignRealmError)).to.equal(true);
        expect(guard(foreignRealmSubclass)).to.equal(true);
      });

      it("accepts its own error and rejects the other package errors", () => {
        const accepted = GUARDS.filter(({ create }) => guard(create()));
        expect(accepted.map((entry) => entry.name)).to.deep.equal([name]);
      });

      it("rejects an unrelated error, a non-error carrying its code, null and primitives", () => {
        expect(
          [new Error("boom"), { code }, null, undefined, code].map((value) =>
            guard(value),
          ),
        ).to.deep.equal([false, false, false, false, false]);
      });
    });
  }
});
