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
│   ├── capturas/
│   ├── guion-video.md
│   └── informe-actividad-git.md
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
