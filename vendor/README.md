# vendor

`dicra-0.1.0.tgz` is the package dicra's `bun run package` writes, packed
with `npm pack` from https://github.com/daiyanze/dicra at a7b1f20
(ADR 0046). dicra is not on npm yet. Once it is, `packages/ui/package.json`
names that version and this folder goes.

To renew it: `bun run package && cd dist/npm && npm pack` in dicra and copy
the file here. The version stays the same, so `bun install` does not see the
change: put the file's hash in dicra's line of `bun.lock`, delete
`node_modules/.bun/dicra@*`, then run `bun install --frozen-lockfile`.

```sh
echo "sha512-$(openssl dgst -sha512 -binary vendor/dicra-0.1.0.tgz | base64 -w0)"
```
