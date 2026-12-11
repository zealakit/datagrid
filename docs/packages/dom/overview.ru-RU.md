# @zealakit/datagrid-dom

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.de-DE.md)

Приватная внутренняя среда выполнения DOM, общая для всех фреймворк-адаптеров (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte` и `@zealakit/datagrid-vanilla`).

Этот пакет имеет флаг `private: true` и **не** публикуется в npm. При упаковке или публикации любого фреймворк-адаптера каталог `packages/dom/dist` автоматически включается (vendored) в директорию `dist/vendor/dom/` этого адаптера, тогда как `@zealakit/datagrid` остается внешней peer-зависимостью.
