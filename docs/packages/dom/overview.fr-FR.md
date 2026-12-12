# @zealakit/datagrid-dom

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.de-DE.md)

Runtime DOM interne privé partagé entre les adaptateurs de framework (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte` et `@zealakit/datagrid-vanilla`).

Ce paquet est marqué `private: true` et n'est **pas** publié sur npm. Lors de l'empaquetage ou de la publication d'un adaptateur de framework, `packages/dom/dist` est automatiquement intégré (vendored) dans le répertoire `dist/vendor/dom/` de cet adaptateur, tandis que `@zealakit/datagrid` reste une peer dependency externe.
