import {
  internal,
  type ProxyBrand,
  RUNTIME_PROTOCOL_VERSION,
} from "./internal";

type ProxyKind = ProxyBrand["kind"];

export const PROXY_BRAND = Symbol.for("@antelopejs/interface-core/proxy");

function createIdentity(kind: ProxyKind, identity?: string) {
  if (identity) {
    return `${kind}:${identity}`;
  }
  const nextIdentity = internal.nextProxyIdentity++;
  return `${kind}:anonymous:${nextIdentity}`;
}

export function createBrand(kind: ProxyKind, identity?: string): ProxyBrand {
  return Object.freeze({
    protocol: RUNTIME_PROTOCOL_VERSION,
    kind,
    identity: createIdentity(kind, identity),
  });
}

interface MaybeBranded {
  readonly [PROXY_BRAND]?: ProxyBrand;
}

/** Any value a caller may probe for a proxy brand. */
type Probe = NonNullable<unknown> | null | undefined;

function isObjectLike(value: unknown): value is object {
  return (typeof value === "object" || typeof value === "function") && !!value;
}

function readBrand(value: MaybeBranded): ProxyBrand | undefined {
  const brand = value[PROXY_BRAND];
  if (!brand || brand.protocol !== RUNTIME_PROTOCOL_VERSION) {
    return;
  }
  return brand;
}

/** Returns whether a value implements this runtime's stable proxy protocol. */
export function IsInterfaceProxy(value: Probe, kind?: ProxyKind): boolean {
  if (!isObjectLike(value)) {
    return false;
  }
  const brand = readBrand(value);
  return Boolean(brand && (!kind || brand.kind === kind));
}

/** Returns the identity a proxy was declared with, for diagnostics. */
export function GetInterfaceProxyIdentity(value: Probe): string | undefined {
  return isObjectLike(value) ? readBrand(value)?.identity : undefined;
}
