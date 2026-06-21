# Relay Switch Plugin Tools

CLI tools for packaging Relay Switch plugins.

## Pack a plugin

```bash
npx @relay-switch/plugin-tools pack
```

The `pack` command reads `relay-switch-plugin.json` and `package.json`, validates the runtime entry, builds the plugin, and writes:

```text
dist-package/{plugin_id}-{version}.relay-plugin
dist-package/{plugin_id}-{version}.relay-plugin.sha256
```

Options:

```bash
relay-switch-plugin-tools pack [pluginRoot]
relay-switch-plugin-tools pack --out dist-package
relay-switch-plugin-tools pack --no-build
relay-switch-plugin-tools pack --build "pnpm build"
relay-switch-plugin-tools pack --manifest relay-switch-plugin.json
```

The package includes only runtime artifacts and basic metadata. Source files, tests, lockfiles, `node_modules`, and development config are excluded.
