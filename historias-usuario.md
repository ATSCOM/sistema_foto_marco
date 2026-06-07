# Historias de usuario

## HU-01 - Abrir cámara

**Como** usuario del evento académico, **quiero** abrir la cámara desde el navegador, **para** tomarme una fotografía sin instalar una aplicación.

**Criterios de aceptación:**

- El sistema solicita permisos de cámara.
- El video se muestra dentro de la interfaz.
- Si no hay permisos, el sistema informa el error al usuario.

## HU-02 - Cambiar cámara

**Como** usuario en dispositivo móvil, **quiero** alternar entre cámara frontal y trasera, **para** escoger la mejor toma.

**Criterios de aceptación:**

- Se muestra un botón flotante para cambiar cámara.
- El sistema reinicia el stream de video al cambiar de cámara.
- La cámara frontal se previsualiza en modo espejo, pero la foto final queda correctamente orientada.

## HU-03 - Aplicar marco institucional

**Como** integrante del grupo, **quiero** aplicar un marco visual inspirado en IBERO, **para** presentar una imagen final alineada con la actividad académica.

**Criterios de aceptación:**

- El marco se carga desde `assets/marco.png`.
- La fotografía queda debajo del PNG del marco.
- El resultado final conserva el tamaño del marco.

## HU-04 - Descargar fotografía

**Como** usuario, **quiero** descargar la fotografía final, **para** compartirla o conservarla como evidencia.

**Criterios de aceptación:**

- Después de tomar la foto aparece el botón de descarga.
- El archivo se descarga en formato PNG.
- El usuario puede volver a tomar otra foto.

## HU-05 - Registrar cambios con Git

**Como** equipo de trabajo, **queremos** registrar cada ajuste con commits claros, **para** evidenciar el proceso de mantenimiento de software.

**Criterios de aceptación:**

- El repositorio contiene commits con mensajes descriptivos.
- Se usa una rama de trabajo para los cambios visuales.
- El historial muestra los archivos modificados y la evolución del proyecto.

## HU-06 - Reingeniería del flujo de captura

**Como** equipo de mantenimiento, **queremos** reorganizar la lógica interna del proyecto, **para** facilitar futuras mejoras sin cambiar el flujo principal de captura y descarga.

**Criterios de aceptación:**

- La configuración principal del proyecto queda centralizada.
- La interfaz usa un estado claro para cámara activa, resultado generado e inicio.
- El usuario recibe mensajes visibles cuando la cámara se abre, cuando se genera la foto o cuando ocurre un error.
- La funcionalidad existente se conserva: abrir cámara, cambiar cámara, aplicar marco y descargar imagen.
