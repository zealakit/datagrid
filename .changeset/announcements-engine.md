---
"@zealakit/datagrid-react": minor
---

Breaking (before the first publish): `useDataGridAnnouncements` announces through the engine's page-wide
live region. It returns only `{ announce }`: `regionProps`, `message`, the `clearDelayMs` option and the
`DataGridAnnouncementRegionProps` type are removed, so delete the element you rendered for them. The same
message announced twice is now read twice. The default pager no longer is its own `role="status"` region; it
announces page changes through the same region.
