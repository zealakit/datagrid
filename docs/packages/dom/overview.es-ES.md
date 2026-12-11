# @zealakit/datagrid-dom

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.de-DE.md)

Entorno de ejecución DOM interno y privado compartido entre los adaptadores de framework (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte` y `@zealakit/datagrid-vanilla`).

Este paquete tiene `private: true` y **no** se publica en npm. Al empaquetar o publicar cualquier adaptador de framework, `packages/dom/dist` se incluye automáticamente (vendored) en el directorio `dist/vendor/dom/` de ese adaptador, mientras que `@zealakit/datagrid` sigue siendo una dependencia peer externa.
