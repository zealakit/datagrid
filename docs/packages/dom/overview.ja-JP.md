# @zealakit/datagrid-dom

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.de-DE.md)

フレームワークアダプター（`@zealakit/datagrid-react`、`@zealakit/datagrid-vue`、`@zealakit/datagrid-svelte`、`@zealakit/datagrid-vanilla`）間で共有されるプライベートな内部 DOM ランタイムです。

このパッケージは `private: true` であり、npm には**公開されません**。フレームワークアダプターをパックまたは公開する際、`packages/dom/dist` はそのアダプターの `dist/vendor/dom/` ディレクトリに自動的にバンドル（vendor）され、`@zealakit/datagrid` は外部の peer dependency として維持されます。
