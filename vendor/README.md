# vendor

`dicra-0.1.0.tgz` is the package dicra's `bun run package` writes, packed
with `npm pack` from https://github.com/daiyanze/dicra at 0a8c987
(ADR 0046). dicra is not on npm yet. Once it is, `packages/ui/package.json`
names that version and this folder goes.

To renew it: `bun run package && cd dist/npm && npm pack` in dicra, copy the
file here, then `bun install` here and commit `bun.lock` with it.
