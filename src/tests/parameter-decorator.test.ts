import { expect } from "chai";

import { type DecoratorTarget, MakeParameterDecorator } from "../decorators";

describe("MakeParameterDecorator", () => {
  it("decorates method and constructor parameters", () => {
    const seen: Array<[DecoratorTarget, PropertyKey | undefined, number]> = [];
    const Mark = MakeParameterDecorator((target, key, index) => {
      seen.push([target, key, index]);
    });

    class Service {
      public constructor(@Mark() public readonly name: string) {}

      public rename(_reason: string, @Mark() name: string) {
        return new Service(name);
      }
    }

    expect(seen).to.deep.equal([
      [Service.prototype, "rename", 1],
      [Service, undefined, 0],
    ]);
  });
});
