# @zealakit/datagrid-dom

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.de-DE.md)

Runtime DOM nội bộ dùng chung giữa các framework adapter (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, và `@zealakit/datagrid-vanilla`).

Gói này có `private: true` và **không** được phát hành lên npm. Khi đóng gói hoặc phát hành bất kỳ framework adapter nào, `packages/dom/dist` sẽ tự động được nhúng (vendor) vào thư mục `dist/vendor/dom/` của adapter đó, trong khi `@zealakit/datagrid` vẫn là peer dependency bên ngoài.
