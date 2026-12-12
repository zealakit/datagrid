# Accessibility test matrix (manual, per release)

La cobertura automatizada reside en `packages/react/tests/a11y-i18n.test.tsx` (`axe-core` sobre Base y cada combinación de funciones Prebuilt en `jsdom`). No puede evaluar la salida del lector de pantalla, así que ejecuta esta lista de verificación antes de cada lanzamiento y registra los resultados a continuación.

## Environments

| Lector de pantalla | Navegador       | Plataforma |
| ------------------ | --------------- | ---------- |
| NVDA               | Firefox, Chrome | Windows    |
| JAWS               | Chrome          | Windows    |
| VoiceOver          | Safari          | macOS      |
| VoiceOver          | Safari          | iOS        |
| TalkBack           | Chrome          | Android    |

## Scenarios (each per environment, Prebuilt and a Base grid)

1. **Entrar en la cuadrícula** con `Tab`: el foco cae en la celda activa (o la primera celda) y se anuncian su posición de fila/columna y su encabezado.
2. **Navegar** con flechas, `Home`/`End`, `Page Up`/`Page Down`: cada movimiento anuncia la nueva celda y sus encabezados.
3. **Leer encabezados**: los encabezados de columna y fila se anuncian junto con la celda; el estado de ordenación se anuncia si está activada.
4. **Editar**: `Enter`/`F2` abre el editor etiquetado como `"Edit <column>"`; `Escape` devuelve el foco a la celda.
5. **Error de validación**: un envío inválido mantiene el editor abierto, se anuncia el error (`aria-describedby`) y se establece `aria-invalid`.
6. **Anuncio de rango**: `Shift+Arrow` extiende el rango; el hook de anuncios propiedad de la aplicación informa la extensión.
7. **Cambio de ordenación** y **expansión de grupo/fila** anuncian el nuevo estado (texto propio de la aplicación o mensajes de Prebuilt).
8. **Comportamiento de `Tab`**: por defecto `navigate` limita el foco; con `tabBehavior: "exit"`, `Tab` sale de la cuadrícula.
9. **RTL**: con `dir="rtl"`, las flechas se mueven en el sentido de lectura y los encabezados/celdas se anuncian en orden.
10. **Táctil (iOS/Android)**: tocar selecciona, mantener pulsado y arrastrar extiende un rango, deslizar sigue desplazando la vista.

## IME (manual)

Safari y Firefox: japonés, chino simplificado, coreano y vietnamita (Telex). Verifica que la composición nunca se confirme ni navegue a mitad de camino, y anota si el primer carácter compuesto se conserva cuando escribir para editar abre el editor.

## Results

| Fecha | Lanzamiento | Entorno | Resultado | Problemas conocidos |
| ----- | ----------- | ------- | --------- | ------------------- |
|       |             |         | not run   |                     |

Los problemas conocidos se copian en el `README` del paquete cuando se encuentran.
