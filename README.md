# TRIP QUICK v31 MapTiler

Instalar: python -m pip install -r requirements.txt

$env:MAPTILER_KEY="TU_CLAVE" (PowerShell, antes de ejecutar)

Ejecutar: python app.py

Abrir http://127.0.0.1:5000. Requiere internet y WebGL. Los POI dependen del estilo vectorial; no se usa Overpass para el mapa. Photon se conserva para búsquedas escritas. Pruebas reales de proveedor y navegador pendientes.

## v26 — Hover vectorial
El resaltado reutiliza el sprite del estilo, con escala 1.45 y transición de 180 ms. No consulta servicios adicionales. El símbolo base permanece bajo la capa de resaltado para evitar recalcular la colocación de etiquetas. Prueba visual con MapTiler pendiente.
Si actualizas desde v25, conserva tu carpeta datos local.

## v27
POI originales ampliados 1.6x, hover 1.35x adicional, halo ambiental por categoría (200 ms). No se modifica el sprite ni se consulta otro servicio. Prueba visual pendiente.

## v30
Hover 1.45x sobre tamaño base 1.6x. Resplandor generado a partir del sprite RGBA original cuando está disponible; sin halo circular. Si no se puede resolver el sprite o es SDF, se conserva la ampliación vectorial sin luz. Prueba visual pendiente.

Hover v30: animación CSS de 80 ms, caché de sprites y retirada inmediata al cambiar de POI.

 v30: filtro hover de expresion independiente; no combina filtros legacy del estilo.

## v31
Neón saturado con brillo moderado y etiqueta ampliada luminosa durante hover. Prueba visual pendiente.

## v33
Transición CSS reversible de 160 ms para icono, luz y etiqueta. Al cambiar de POI o mover el mapa se limpia inmediatamente el resaltado anterior.


## v34 experimental
Hover nativo en capa original. Requiere ID vectorial. Iconos raster mantienen color original; halo de texto nativo. Medición local: tripHoverStats() en consola (tiempo CPU de llamadas, no FPS).

Native hover: requestAnimationFrame; layout updates at most every 28 ms; dark native halos prioritized over external glow.


v42: hover 110 ms, layout 16 ms, unique glow layer per activation, no native paint transitions.

V40: rear glow respects original filter and collision rules; raster sprites retain original foreground colors. Browser validation pending.

## v43
Normalización de huella visible de sprites sin límite superior de escala, umbral SDF y tratamiento de expresiones de selección de iconos. Prueba visual pendiente.

## v44
Normalización del área visible de sprites POI a 22 px, conservando proporciones. Diagnóstico: tripSpriteStats() en consola. Prueba visual con MapTiler pendiente.

## v46
Hover suspendido durante movimiento y zoom hasta idle; fade de símbolos desactivado; validación de opacidad y capas originales.

## v46
Resplandor por silueta alfa para sprites raster, mayor resolución de normalización y halo posterior para texto. Validación visual pendiente con MapTiler.

## v47 — renderizado de alta densidad
Canvas del mapa a 1.5–2x, sprites normalizados a 192 px (6x), halo de silueta suavizado y texto frontal sin desenfoque. El tamaño lógico se conserva. Los sprites originales de baja resolución no adquieren detalle real por interpolación. Verificar visualmente y medir GPU en el navegador con MapTiler.
