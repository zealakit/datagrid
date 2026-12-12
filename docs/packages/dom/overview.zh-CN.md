# @zealakit/datagrid-dom

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.de-DE.md)

在各个框架适配器（`@zealakit/datagrid-react`、`@zealakit/datagrid-vue`、`@zealakit/datagrid-svelte` 和 `@zealakit/datagrid-vanilla`）之间共享的私有内部 DOM 运行时。

此包设置了 `private: true`，**不会**发布到 npm。在打包或发布任何框架适配器时，`packages/dom/dist` 会自动内嵌（vendor）到该适配器的 `dist/vendor/dom/` 目录中，而 `@zealakit/datagrid` 仍然作为外部 peer dependency。
