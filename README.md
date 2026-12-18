# TripQuick — v60

TripQuick es una aplicación web de planificación de rutas que permite consultar trayectos, distancias y tiempos estimados desde una computadora o un celular.

**Aplicación web:** https://tripquick.onrender.com/

## Historia y metodología de desarrollo

El proyecto se desarrolló inicialmente de forma local, mediante un proceso iterativo de implementación, pruebas, correcciones y mejoras. Desde las primeras versiones hasta la v47 se trabajó en la construcción y evolución del programa antes de incorporarlo a GitHub.

Una vez obtenida una versión más completa, se decidió publicar el código fuente en un repositorio de GitHub. La v47 constituye el primer commit del repositorio y el punto de partida del despliegue web mediante Render y Neon PostgreSQL.

A partir de ese momento se continuó mejorando TripQuick mediante nuevas versiones hasta alcanzar la v60. La numeración corresponde a iteraciones del desarrollo, no a una secuencia obligatoria de commits: no todas las versiones intermedias fueron registradas individualmente en GitHub. Por ello, el historial del repositorio no representa la totalidad del trabajo local previo.

## Versiones registradas en GitHub

| Versión | Mejora registrada |
| --- | --- |
| v47 | Incorporación inicial al repositorio y configuración del despliegue. |
| v48 | Eliminación del botón de Ilo. |
| v50 | Seguimiento GPS en tiempo real. |
| v52 | Mejoras de precisión GPS y correcciones visuales. |
| v53 | Correcciones del botón GPS y de la caché. |
| v56 | Adaptación PWA para Android e icono cyberpunk. |
| v57 | Controles del mapa con estilo neón. |
| v58 | Corrección de los nombres de origen y destino. |
| v59 | Corrección de los iconos de zoom. |
| v60 | Iconos de zoom independientes. |

El detalle de estos cambios puede consultarse en el [historial de commits](https://github.com/RobotCarnivoro/TripQuick/commits/main/).

## Ejecución local

1. Instalar las dependencias: `python -m pip install -r requirements.txt`.
2. Configurar una clave propia de MapTiler en PowerShell: `$env:MAPTILER_KEY="TU_CLAVE"`.
3. Ejecutar: `python app.py`.
4. Abrir http://127.0.0.1:5000 en el navegador.

Se requiere conexión a Internet y un navegador compatible con WebGL. Los puntos de interés del mapa dependen del estilo vectorial; Photon se utiliza para búsquedas escritas.

## Notas técnicas conservadas de la etapa local

Las siguientes anotaciones corresponden a hitos seleccionados del desarrollo local. Se conservan como registro histórico; las menciones a pruebas pendientes reflejan el estado de cada iteración y no una evaluación actual de la v60.

### v26 — Hover vectorial
El resaltado reutiliza el sprite del estilo, con escala 1.45 y transición de 180 ms. No consulta servicios adicionales. El símbolo base permanece bajo la capa de resaltado para evitar recalcular la colocación de etiquetas. Prueba visual con MapTiler pendiente.
Si actualizas desde v25, conserva tu carpeta datos local.

### v27
POI originales ampliados 1.6x, hover 1.35x adicional, halo ambiental por categoría (200 ms). No se modifica el sprite ni se consulta otro servicio. Prueba visual pendiente.

### v30
Hover 1.45x sobre tamaño base 1.6x. Resplandor generado a partir del sprite RGBA original cuando está disponible; sin halo circular. Si no se puede resolver el sprite o es SDF, se conserva la ampliación vectorial sin luz. Prueba visual pendiente.

Hover v30: animación CSS de 80 ms, caché de sprites y retirada inmediata al cambiar de POI.

 v30: filtro hover de expresion independiente; no combina filtros legacy del estilo.

### v31
Neón saturado con brillo moderado y etiqueta ampliada luminosa durante hover. Prueba visual pendiente.

### v33
Transición CSS reversible de 160 ms para icono, luz y etiqueta. Al cambiar de POI o mover el mapa se limpia inmediatamente el resaltado anterior.


### v34 experimental
Hover nativo en capa original. Requiere ID vectorial. Iconos raster mantienen color original; halo de texto nativo. Medición local: tripHoverStats() en consola (tiempo CPU de llamadas, no FPS).

Native hover: requestAnimationFrame; layout updates at most every 28 ms; dark native halos prioritized over external glow.


v42: hover 110 ms, layout 16 ms, unique glow layer per activation, no native paint transitions.

V40: rear glow respects original filter and collision rules; raster sprites retain original foreground colors. Browser validation pending.

### v43
Normalización de huella visible de sprites sin límite superior de escala, umbral SDF y tratamiento de expresiones de selección de iconos. Prueba visual pendiente.

### v44
Normalización del área visible de sprites POI a 22 px, conservando proporciones. Diagnóstico: tripSpriteStats() en consola. Prueba visual con MapTiler pendiente.

### v46
Hover suspendido durante movimiento y zoom hasta idle; fade de símbolos desactivado; validación de opacidad y capas originales.

### v46
Resplandor por silueta alfa para sprites raster, mayor resolución de normalización y halo posterior para texto. Validación visual pendiente con MapTiler.

### v47 — renderizado de alta densidad
Canvas del mapa a 1.5–2x, sprites normalizados a 192 px (6x), halo de silueta suavizado y texto frontal sin desenfoque. El tamaño lógico se conserva. Los sprites originales de baja resolución no adquieren detalle real por interpolación. Verificar visualmente y medir GPU en el navegador con MapTiler.
