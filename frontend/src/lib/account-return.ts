const localOrigin = "https://geo-kurdistan.invalid";

export function accountReturnTo(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 4096 || !value.startsWith("/") ||
      value.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(value)) return null;

  const path = value.split(/[?#]/, 1)[0];
  if (/%(?:2f|5c|2e|25)/i.test(path)) return null;
  const target = new URL(value, localOrigin);
  if (target.origin !== localOrigin || target.pathname !== path) return null;
  if (!/^\/(?:dashboard(?:\/[\w-]+)*|explore(?:\/[\w.%~-]+){0,2}|research\/submit|account\/saved)$/.test(path)) return null;
  return `${target.pathname}${target.search}${target.hash}`;
}

export function accountSignInHref(destination?: string | null) {
  const returnTo = accountReturnTo(destination);
  return returnTo ? `/account?${new URLSearchParams({ returnTo })}` : "/account";
}
