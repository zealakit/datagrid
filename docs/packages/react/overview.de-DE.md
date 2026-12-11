# @zealakit/datagrid-react

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Der React-Adapter für Zealakit Data Grid (Zealagrid). Er bietet tabellenkalkulationsähnliches Interaktionsverhalten — Auswahl, Bereiche, Bearbeitung, Tastaturnavigation, Zwischenablage und Rückgängig/Wiederherstellen — und überlässt Daten, Markup, Editoren und visuelles Styling der Anwendung.

Die Core-Engine (`@zealakit/datagrid`) und `@zealakit/ui-engine` (ausschließlich für barrierefreie Live-Region-Ansagen und Overlay-/Escape-Stacking verwendet) sind neben React und React DOM als peer dependencies deklariert. Die gemeinsame DOM-Laufzeit (`@zealakit/datagrid-dom`) ist privat und wird automatisch in diesen Adapter gebündelt.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

Anforderungen:

- React und React DOM `^18.0.0 || ^19.0.0`
- `@zealakit/ui-engine` `^1.0.0-beta.2` (Barrierefreiheits-Ansagen & Overlay-Schicht)
- ESM-kompatibler Bundler oder Node-Laufzeitumgebung
- `@zealakit/datagrid`, `@zealakit/ui-engine`, `react` und `react-dom` sind als peer dependencies deklariert

## Three API levels

| API-Ebene | Am besten geeignet für |
| --- | --- |
| **Prebuilt Components** | Ein funktionsfähiges Grid mit minimalem Setup. |
| **Base Components** | Eigene Grid-Layouts und individuelles Verhalten. |
| **Hooks & Functions** | Integration von Grid-Verhalten in eigene Komponenten und Anwendungslogik. |

Alle drei Ebenen nutzen dieselbe Grid-Instanz, Core-Engine, denselben Zustand, dieselben Interaktions-Handler und denselben Lebenszyklus. Der Wechsel von `DataGrid` zu `Grid` oder Hooks ändert das zugrunde liegende Modell nicht.

```tsx
import {
  DataGrid,
  Grid,
  GridRow,
  GridCell,
  createDataGrid,
  useDataGridState,
} from "@zealakit/datagrid-react";
```

Subpfad-Importe (`/hooks`, `/components`, `/prebuilt`, `/utils`) werden nicht unterstützt. Jede öffentliche API und jeder öffentliche Typ ist über `@zealakit/datagrid-react` verfügbar.

## Documentation

Beginnen Sie mit Prebuilt Components. Wechseln Sie nur dann zu Base Components oder Hooks & Functions, wenn Sie mehr Kontrolle benötigen.

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — empfohlener Einstiegspunkt
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — benutzerdefinierte Grid-UI zusammenstellen
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — Zustand, Befehle und benutzerdefiniertes Verhalten
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — praxisnahe Beispiele für jede API-Ebene
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — Instanzmethoden, Optionen, Typen und Tastaturbelegung

Verwandt:

- [Repository-Übersicht](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md)
- [Interna der Core-Engine](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)
- [Mitwirken](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Rendering untrusted data

Zellwerte und Spaltenköpfe werden als nicht vertrauenswürdige Daten behandelt. Integrierte Renderer und Editoren geben sie als Text aus (React maskiert Text standardmäßig), und keine Grid-Komponente akzeptiert `dangerouslySetInnerHTML` (es ist aus jedem benutzerdefinierten Prop-Typ entfernt). Der Adapter erstellt niemals `href`-, `src`-, `action`- oder `style`-Werte aus Zelldaten.

Benutzerdefinierte Renderer (`cell`, `header`, Editoren) sind Ihr eigener Code, halten Sie sich daher an dasselbe Prinzip: Rendern Sie Werte als React children, validieren Sie jede aus Daten erstellte URL (erlauben Sie `https:`/`mailto:` und lehnen Sie `javascript:` ab) und fügen Sie niemals HTML aus Zelldaten ein.

Kopierter Text kann in Tabellenkalkulationen eingefügt werden, die Zellen, die mit `=`, `+`, `-` oder `@` beginnen, als Formeln ausführen könnten. Das vorgefertigte `DataGrid` stellt solchem Text standardmäßig ein Anführungszeichen voran (`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`); Hooks und Base Components verwenden standardmäßig `off` (`createDataGrid({ formulaGuard })`). Zahlen werden niemals verändert und der typisierte Wert bleibt beim internen Kopieren und Einfügen erhalten. Validatoren und Commit-Handler erhalten ein `AbortSignal` (`context.signal`), das abbricht, wenn der Entwurf ersetzt, die Sitzung beendet oder das Grid verworfen wird, sodass Netzwerkaufrufe abgebrochen werden können. Kopieren, Ausschneiden und Einfügen sind begrenzt (standardmäßig 100 000 Zellen) und melden `too-large`.

## Quick tips for beginners & AI agents

- **Memoizen Sie `columns`, `features` und Callbacks**, die an `<DataGrid>` übergeben werden (oder lagern Sie Konstanten außerhalb Ihrer Komponente aus), um unnötige Instanz-Neuerstellungen zu vermeiden.
- **Übergeben Sie `onCellsChange`**, wann immer Sie `clipboard` (Ausschneiden/Einfügen), `history` (Rückgängig/Wiederherstellen) oder `fillHandle` aktivieren.
- **Festes Tabellenlayout für Größenänderungen:** Fügen Sie `table-layout: fixed; width: 0; min-width: 100%;` zu Ihrer Grid-`<table>` hinzu, damit Spaltenbreiten und Ziehgriffe präzise funktionieren.
- **Auto-Virtualisierung** wird automatisch aktiviert, wenn `rows.length > 1000`; übergeben Sie `features.virtualization: { height: 480, overscan: 5 }`, um Virtualisierung für kleinere Datensätze zu aktivieren.
- **Siehe die ausführbare 3-Tab-Demo** in [`examples/react`](https://github.com/zealakit/datagrid/tree/main/examples/react) (`pnpm dev:react`) und den vollständigen KI-/Profi-Vertrag in [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md).

## A note on data ownership

Das Grid verändert Ihre `rows` niemals direkt. Liefern Sie `rows` und `columns`, bestätigen Sie Änderungen über `onCellChange`/`onCellsChange` und aktualisieren Sie Ihren eigenen Zustand. Für eine fortgeschrittene UI erstellen Sie eine Instanz mit `createDataGrid` und übergeben sie an Base Components oder nutzen sie über Hooks.

Integrierte Module decken Sortierung, Filterung, Suche, Gruppierung, Baumzeilen, Paginierung, Fenwick-Virtualisierung, Spalten-/Zeilengrößenänderung, TSV/HTML-Zwischenablage, Rückgängig/Wiederherstellen-Verlauf, Ausfüllgriff und CSV-/Layout-Serialisierung ab. Den vollständigen Umfang und die Einschränkungen finden Sie in der [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) und der [Repository-Übersicht](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md#scope-and-limitations).

## License

MIT
