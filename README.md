# Foto con marco - IBERO

Proyecto web ligero para capturar una foto desde el navegador, aplicar un marco PNG institucional y descargar el resultado final.

## Objetivo académico

Este repositorio se usa como evidencia práctica para la actividad de mantenimiento de software y versionamiento colaborativo con Git y GitHub.

## Funcionalidades

- Abrir cámara desde dispositivo móvil o computador.
- Cambiar entre cámara frontal y trasera cuando el navegador lo permite.
- Mejorar enfoque/exposición en dispositivos compatibles.
- Capturar la foto y combinarla con `assets/marco.png`.
- Descargar la imagen final en formato PNG.
- Cache busting automático para evitar que el navegador conserve versiones viejas de CSS, JavaScript o marco.

## Estructura

```txt
foto-marco-ibero/
├── assets/
│   └── marco.png
├── docs/
│   └── capturas/
├── historias-usuario.md
├── index.html
├── script.js
├── styles.css
├── .gitignore
└── README.md
```

## Ejecución local

Por seguridad, la cámara funciona mejor con HTTPS. En local también puede funcionar con `localhost`.

```bash
python -m http.server 8000
```

Abrir:

```txt
http://localhost:8000
```

## Flujo Git sugerido

```bash
git status
git add .
git commit -m "feat: actualiza identidad visual ibero"
git log --oneline --graph --decorate
```

Para subirlo a GitHub:

```bash
git remote add origin https://github.com/USUARIO/foto-marco-ibero.git
git branch -M main
git push -u origin main
```

## Nota de marca

La interfaz se diseñó con una estética académica inspirada en la identidad visual de IBERO, sin incrustar logos oficiales protegidos. Si el grupo cuenta con autorización o material institucional oficial, puede reemplazar el texto de marca o el PNG del marco en `assets/marco.png`.

## Reingeniería aplicada

En esta versión se aplicó reingeniería interna sin cambiar el propósito funcional del proyecto. La aplicación conserva el flujo de abrir cámara, cambiar cámara, capturar foto, aplicar `assets/marco.png` y descargar el resultado; el ajuste se enfocó en mejorar la estructura técnica y facilitar futuros mantenimientos.

Cambios principales:

- Centralización de configuración en `window.APP_CONFIG` para definir versión de caché, ruta del marco y nombre del archivo descargado.
- Reorganización de `script.js` en funciones con responsabilidades más claras: configuración, estado, eventos, cámara, enfoque, captura, vista y mensajes.
- Manejo de estados de interfaz mediante `setViewState`, evitando repetir bloques de `hidden = true/false` en varias funciones.
- Inclusión de mensajes accesibles con `role="status"` y `aria-live="polite"` para informar apertura de cámara, reenfoque, generación de foto y errores.
- Validación inicial de compatibilidad de cámara antes de solicitar permisos.
- Mejora de accesibilidad en botones, foco visible y estados deshabilitados.

Este ajuste corresponde a mantenimiento por reingeniería porque reorganiza componentes internos del software para mejorar mantenibilidad, comprensión y control del cambio, sin reemplazar completamente el sistema ni alterar la necesidad original del usuario.

## Comandos para aplicar el ajuste

```bash
git checkout -b feature/reingenieria-mantenimiento
git apply --check reingenieria_mantenimiento_foto_ibero.patch
git apply reingenieria_mantenimiento_foto_ibero.patch
git status
git add index.html script.js styles.css README.md historias-usuario.md
git commit -m "refactor: aplica reingenieria al flujo de foto con marco"
```
