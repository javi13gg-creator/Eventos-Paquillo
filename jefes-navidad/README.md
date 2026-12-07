# Actualización · sesión única (5 diciembre 2026)

**IMPORTANTE: las instrucciones de fases anteriores se mantienen como historial técnico, pero sus referencias a dos salas quedan obsoletas.**

Ejecutar [single-session.sql](single-session.sql) en Supabase tras las fases instaladas. Reutiliza la sala anteriormente llamada `rehearsal` sin copiar, borrar ni reiniciar datos; `live` queda como archivo histórico. No se abre el evento al instalar. La Central, TV y móvil comparten una sesión; los antiguos enlaces con `room` se resuelven a la misma sesión.

- [Central](index.html?mode=host)
- [Televisión](index.html?mode=tv)
- [Participantes](index.html?mode=play)

Solo los Jefes pueden preparar la sesión cerrada. La Central permite abrir/cerrar el acceso del grupo explícitamente; la apertura requiere que la pantalla esté en espera. La agenda, reloj, música y presentaciones de los Jefes funcionan incluso con acceso cerrado. Antes de abrir, comprobar que no quedan datos de prueba o contenido que no se quiera mostrar. El acceso requiere una cuenta autorizada de Paquillo Events. No hay push ni apertura automática.

## Versión visible

El pie de `index.html` (`#jj-release`) indica la versión desplegada y la fecha y hora del último cambio publicado. También se ve en TV en ventana; la proyección a pantalla completa conserva solo el mensaje de JJ.

En cada publicación de cambios solicitados para Los Jefes, actualiza el pie en el mismo commit: aumenta el segundo número (`10.4 → 10.5`), o aumenta el primero y vuelve a cero si es un cambio de gran alcance (`10.4 → 11.0`). Usa la fecha y hora del cambio en la zona `Europe/Madrid`: en `datetime`, ISO 8601 con el desplazamiento UTC correspondiente (por ejemplo `2026-12-07T13:07+01:00`), y en el texto, `DD/MM/AAAA a las HH:mm`. No uses la hora de carga del navegador. No confundas esta versión de la aplicación con los parámetros de caché de CSS/JS.

### Base histórica del número

La primera numeración visible se recalculó a partir de los **175 commits previos** que tocaron `jefes-navidad/` en la rama principal, hasta `c5ed979`. Es una reconstrucción aproximada, no un número de commit: una entrega puede incluir varios commits de código, estilos o documentación.

| Versión mayor | Hito que abre la etapa | Primer commit de referencia |
| --- | --- | --- |
| 1 | Primera web: votaciones en directo, TV, Jefes y participantes | `89d28fc` |
| 2 | Central privada: biblioteca, asistentes, equipos y puntuación | `d002437` |
| 3 | Respuestas escritas, pulsador y misiones privadas | `a722620` |
| 4 | Multimedia privada, agenda de sorpresas y gala | `4b11fa5` |
| 5 | Rediseño de la Central por zonas, biblioteca y podio | `33be86b` |
| 6 | Juegos oficiales, ruleta y reloj persistente | `8dd8e12` |
| 7 | Mesa de sonido, DJ de Spotify y TV fija | `28ca9e0` |
| 8 | Sesión única, Spotify Connect e intro de JJ | `8a9b885` |
| 9 | Paquillo Live integrado en la Central y en la TV compartida | `fb60695` |
| 10 | Mando contextual para el directo | `65b0fdd` |

Desde el Mando: **10.1** reorganización de Configuración, **10.2** Spotify Connect por defecto **10.3** pie con fecha y versión, y **10.4** hora en el pie. La recalibración de 10.3 corrigió la etiqueta inicial, sin contar como una función adicional.

## Historial de implementación anterior

# Los Jefes de la Navidad · edición 2026

## Fase 2 · Central de los Jefes

Código publicado. La migración nueva y las pruebas end-to-end en Supabase no se dan por hechas.

### Instalación
1. Si ya activaste la fase 1, **no es necesario repetir schema.sql**. Verifica que `navidad_hosts` contiene exclusivamente las cuentas de Javi y JB.
2. Ejecuta el archivo completo [phase2.sql](phase2.sql) en el SQL Editor del mismo proyecto Supabase. Es aditivo e idempotente para esta versión; crea tablas `nav2_*` sin borrar las anteriores. La sesión real se inicia cerrada al grupo en una instalación nueva. Volver a ejecutar el SQL no cambia una sesión que ya se haya abierto.
3. Comprueba con la consulta:
   ```sql
   select h.user_id,p.username from public.navidad_hosts h
   join public.user_profiles p on p.user_id=h.user_id;
   select * from public.nav2_gate;
   select room,phase from public.nav2_state;
   ```
   En una instalación nueva deben aparecer dos salas en espera y `is_live=false`.
4. Refresca Paquillo Events y abre "Tomar el mando de la Navidad".

### Accesos
- Central de ensayo: [index.html?mode=host&room=rehearsal](index.html?mode=host&room=rehearsal)
- TV de ensayo: [index.html?mode=tv&room=rehearsal](index.html?mode=tv&room=rehearsal)
- Móvil de ensayo: [index.html?mode=play&room=rehearsal](index.html?mode=play&room=rehearsal)
- Central real: [index.html?mode=host&room=live](index.html?mode=host&room=live)
- TV real: [index.html?mode=tv&room=live](index.html?mode=tv&room=live)
- Participantes reales: [index.html?mode=play&room=live](index.html?mode=play&room=live)

Solo Javi y JB pueden acceder al ensayo, central, TV, biblioteca e historial, aunque conozcan el enlace otros miembros. Los miembros pueden leer exclusivamente el estado de la sesión real cuando un Jefe la abre. Antes solo ven el anuncio. No se usa push.

### Preparación
- Biblioteca compartida: crear, editar, borrar y lanzar votaciones, quiz de opción única, pruebas presenciales y avisos. Las respuestas correctas no se publican hasta cerrar. La ruleta no repite pruebas lanzadas en esa sala.
- Participantes: importar el directorio, marcar asistencia, añadir invitados manuales (sin cuenta móvil), asignar equipos.
- Equipos: crear, nombrar, asignar colores y sortear asistentes de forma equilibrada.
- Puntos: sumar/restar por persona o equipo y registrar motivo. Los quiz asignan puntos automáticamente a asistentes vinculados que aciertan al cerrar; los puntos individuales también se atribuyen al equipo que tenían al recibirlos. Los movimientos pueden compensarse con otro movimiento.
- Clasificación: mostrar la individual o la de equipos cuando se decida. Solo se publica al pulsar el botón correspondiente; es una instantánea.
- Sorpresas: seleccionar pruebas pendientes o sortear personas/equipos.
- Historial y exportación JSON: separado por sala. La biblioteca es común; los equipos, asistentes, partidas y puntos son independientes. Desde la sesión real se pueden copiar asistentes y equipos del ensayo antes de que exista actividad real.
- Los cambios concurrentes se guardan con revisión optimista: si el otro Jefe cambió los datos, se rechaza la escritura obsoleta. Recarga antes de volver a guardar.
- Fase 1 no migra automáticamente los antiguos borradores locales, ni sus rondas de ensayo.

### Ensayo obligatorio antes de abrir
1. Con las cuentas de Javi y JB, abrir la central de ensayo y TV de ensayo, activar sonido una vez y pantalla completa. Abrir la vista de jugador de ensayo con la otra cuenta o en otra pestaña.
2. Importar directorio y marcar asistentes; crear equipos; guardar una prueba y comprobar que el otro Jefe la ve.
3. Lanzar quiz, votar, comprobar aviso sonoro, tiempo, voto único y respuesta correcta únicamente al cierre. Verificar puntos e historial.
4. Comprobar que una cuenta normal no puede consultar el ensayo ni la sesión real cerrada, ni abrir central/TV.
5. Revisar sesión real: sin puntos ni pruebas de ensayo. No abrir el evento al grupo hasta que corresponda. Para probar con cuentas normales hace falta abrir explícitamente la sesión real; no hacerlo con contenido secreto.
6. Antes de abrir, dejar la sesión real en espera, conectar la TV real y pulsar activar sonido. Desde la central real, abrir acceso al grupo. Comprobar que la portada muestra el botón de participación, los avisos y la votación en móvil. Cerrar acceso cuando se decida.
7. Si se pierde Internet, no hay sincronización; el respaldo consulta cada pocos segundos al recuperar conexión.

### Alcance pendiente
Mecánicas específicas de los diez juegos de JB (reglas completas pendientes de recuperar), medios multimedia, misiones individuales, respuestas de texto, pulsadores competitivos, gala y premios, programación horaria automática, escudos ilustrados, integración de puntuación XP (no prevista por defecto). No hay prueba real de navegador ni de SQL ejecutado desde aquí. No se activa automáticamente el día 19.

## Fase 3 · Interacción avanzada y presentación

**Activar:** ejecutar [phase3.sql](phase3.sql) después de phase2.sql. La migración es aditiva e idempotente para esta versión; amplía los tipos de ronda, crea tablas de respuestas/misiones, RPC, RLS y un disparador del temporizador. No abre la sesión real. La interfaz detecta la migración: si falta, siguen disponibles los juegos de fase 2.

- Respuesta escrita: una respuesta de hasta 300 caracteres por cuenta. Los Jefes leen las respuestas en su panel, cierran la ronda y pueden mostrar una respuesta elegida sin nombre en la televisión. Puntuación manual.
- Pulsador competitivo: se acepta una sola pulsación por ronda, mediante bloqueo transaccional del estado. Gana la primera solicitud aceptada por el servidor, no el reloj local; la latencia de red puede influir. Se revela al cerrar la ronda. Los Jefes asignan puntos manualmente.
- Misiones secretas: pestaña Misiones; importar antes los participantes. Destinatario con cuenta vinculada. En ensayo solo se permiten las cuentas de los dos Jefes; en la sesión real, cada jugador ve exclusivamente sus propias misiones cuando está abierta. El jugador puede marcar completada y los Jefes completar o cancelar; no otorga puntos automáticamente. No se envían push.
- TV: estética de gala, lema original, cartel de alerta, animación de transición, progreso del temporizador (inicio registrado en servidor), sonidos al lanzar y al cerrar, resultados de pulsador, respuestas y clasificación. Activar sonido al principio.

### Pruebas de aceptación de fase 3
1. Ejecutar SQL, confirmar `select public.nav3_ready();` (true) y comprobar que el evento real permanece cerrado.
2. En la central de ensayo crear una prueba escrita y una de pulsador. Abrir la TV del mismo ensayo y dos móviles con cuentas distintas de Jefe. Escribir simultáneamente, comprobar recuperación de la respuesta al recargar, cerrar y revelar una sola respuesta. Comprobar que la TV no muestra nombres ni contenido antes de la selección.
3. Lanzar pulsador y pulsar desde los dos móviles a la vez. Comprobar que solo se registra una pulsación y que el nombre sale al cerrar. Probar expiración y repetición de voto. Verificar que se puede asignar puntos manualmente.
4. Asignar misión a uno de los Jefes, comprobar que el otro modo participante no recibe la misión. Marcar completada y verificar el estado en la central. En modo Jefe se permite ver todas las misiones de la sala.
5. Comprobar separación ensayo/real, permisos de una cuenta normal mientras el evento sigue cerrado y reconexión de la TV.

**Pendiente:** reglas exactas de los diez juegos del documento de JB, carga privada de imágenes/audio/vídeo, automatización de horarios y gala final específica. Las mecánicas de esta fase son genéricas y no sustituyen las reglas de JB. Pruebas reales de SQL y dispositivos no realizadas por el asistente.

## Fase 4 · Multimedia, agenda y gala

**Activación:** ejecutar [phase4.sql](phase4.sql) después de phase3.sql. Migración aditiva para esta versión; crea un bucket privado exclusivo, tablas y funciones adicionales. No abre la sesión real. La interfaz mantiene los tipos de juego anteriores si todavía falta esta migración.

### Multimedia
- En Biblioteca, editar o crear cualquier prueba y adjuntar una foto, audio o vídeo. Formatos JPEG/PNG/WebP/GIF, MP3/WAV/M4A/OGG y MP4/WebM según MIME del navegador; máximo 25 MiB por archivo (también sujeto al límite global de Supabase). Para clips largos, comprimir antes de subirlos.
- Los archivos se guardan en el bucket privado `navidad-media`, no en GitHub. Solo las cuentas Jefe pueden subir y generar enlaces temporales de lectura. Las políticas restrictivas impiden que una política permisiva anterior de otro módulo abra este bucket. Los participantes no reciben los archivos ni sus rutas.
- La TV muestra imagen o controles de reproducción al lanzar la prueba; los Jefes tienen vista previa de la ronda. El audio/vídeo intenta arrancar al terminar el cartel de alerta, pero si el navegador bloquea autoplay se pulsa Reproducir en el dispositivo de la TV. Al cerrar la ronda se pausa; se puede repetir manualmente.
- Quitar un adjunto de la biblioteca no borra el objeto de Storage: puede estar referenciado por una ronda o una programación. Revisar el espacio ocupado antes de la cena y limpiar objetos sin referencias solo de forma manual.

### Agenda
- Nueva pestaña Agenda. Seleccionar una prueba guardada, fecha y hora (zona local del dispositivo) y programar. Se guarda una copia de la configuración de esa prueba en el momento de programarla; si se modifica después, cancelar y volver a programar.
- Armado/desarmado independiente de ensayo y sesión real. El servidor comprueba la hora, bloquea la sala y lanza como máximo una sorpresa pendiente cuando está en espera. Si hay una prueba o resultados en pantalla, espera a que el Jefe vuelva a espera.
- Hace falta mantener abierta y visible la TV o la central de la sala con cuenta Jefe y conexión. No hay un proceso en segundo plano ni cron; no se garantiza una hora exacta. La consulta se repite aproximadamente cada 4 segundos. No abre el acceso del grupo. Cerrar el acceso real desarma la agenda real. Revisar las pruebas vencidas antes de volver a armarla.

### Gala
- Crear categoría con 2–12 nominados (personas, equipos o nombres escritos). Guardar, abrir votación y cerrar como en la Biblioteca. Los ganadores y empates se calculan a partir de los votos registrados y se pueden proclamar en la TV mediante un aviso.
- Gran final: proclamar primeros de la clasificación individual o por equipos, mostrando todos los empatados. No se asignan puntos automáticamente en las categorías de gala.

### Comprobaciones antes de la cena
1. Ejecutar SQL. `select public.nav4_ready();` debe devolver true. Revisar que `nav2_gate.is_live` sigue false si estaba cerrado, y que las agendas nuevas empiezan desarmadas.
2. En modo ensayo, adjuntar una foto pequeña, lanzar una prueba y comprobar imagen en TV. Repetir con un audio y un vídeo cortos. Verificar reproducción, pausa, recarga y cambio de prueba. Verificar que un usuario ordinario no puede listar/descargar objetos del bucket privado.
3. Crear una prueba programada a unos minutos vista, armar agenda de ensayo y dejar TV en espera. Verificar que se ejecuta una sola vez, que una prueba activa impide el lanzamiento, y que cancelar/desarmar funciona.
4. Crear categoría de gala, votar desde las dos cuentas de Jefe, cerrar y comprobar proclamación, incluidos empate y cero votos. Verificar que no se mezclan las puntuaciones de ensayo con las reales.
5. Conservar material privado y no compartir enlaces firmados fuera de las cuentas/dispositivos autorizados.

Pendientes: pruebas reales de navegador/SQL fase 4, definición completa de los diez juegos de JB, reglas específicas de puntuación y contenido de esos juegos, personalización final y ensayo general. No se presupone que los juegos genéricos sean los diez juegos originales.

## Fase 5 · Central organizada, extras y presentación

No requiere migración nueva; utiliza los datos de las fases 1–4. En una instalación ya operativa, recargar la web para obtener los nuevos archivos.

### Organización
- Inicio: resumen de asistentes, equipos, pruebas y progreso, más accesos a cinco zonas.
- En directo: mandos de TV, monitor privado de la ronda, pruebas pendientes, ruletas/sorpresas y misiones.
- Preparar juegos: biblioteca con búsqueda y filtro por tipo, formulario plegable para crear/editar, multimedia y agenda.
- Participantes: importación, asistencia, búsqueda y equipos.
- Puntos y premios: movimientos y clasificaciones plegables, penalizaciones independientes, gala y gran final.
- Configuración: cambiar sala, abrir/cerrar acceso desde sesión real, copiar equipos del ensayo, exportar e historial plegable.
- Al lanzar desde biblioteca se vuelve al control del directo si el servidor confirmó la acción. El monitor privado de TV y respuestas está debajo del panel.
- Las penalizaciones independientes se guardan en la sala (clave opcional penalties del JSON de workspace). Registrar, marcar cumplida, cancelar o anunciar en TV; no se modifica la clasificación. Los ajustes negativos de puntos existentes siguen disponibles como movimientos explícitos de puntos.
- La TV muestra un podio con datos reales de clasificación y empates, y una presentación animada de seleccionados en sorteos y proclamaciones. El sorteo se realiza antes de la animación; no es una simulación de sorteo ni usa resultados ficticios. El cartel de alerta precede a la animación.

### Pruebas recomendadas
1. Abrir la central de ensayo. Verificar inicio y navegación por las cinco zonas en móvil y ordenador.
2. Crear una prueba en biblioteca; buscarla y filtrar por tipo. Editar y guardar; comprobar que el segundo Jefe recibe el cambio. Si otro Jefe modifica la biblioteca mientras se edita, actualizar antes de guardar.
3. Lanzar desde biblioteca y verificar retorno a En directo. Abrir TV, probar cierre, repetición y vuelta a espera. Consultar respuestas privadas en monitor.
4. Registrar una penalización independiente, marcarla cumplida y confirmar que las puntuaciones no cambian.
5. Mostrar clasificación con empates y probar sorteo y gran final en TV. Comprobar que la animación no se repite por cada consulta periódica.
6. Confirmar que ensayo y cena siguen separados y que el anuncio público permanece cerrado hasta la apertura explícita.

**Pendiente:** especificación completa y reglas exactas de los diez juegos de JB (no accesibles en esta revisión); avatares en ruletas, identidad gráfica definitiva y pruebas reales del concurso. No se han inventado reglas de los juegos originales. Verificación de fase 5 limitada a código publicado y sintaxis JS.

## Fase 6 · Juegos oficiales de Jorge

Ejecutar una vez [phase6.sql](phase6.sql) en el SQL Editor del proyecto Supabase, tras las fases anteriores. Comprobar `select public.nav6_ready();` (true). La migración no abre la cena real ni reinicia puntos. Recargar la central (Ctrl+F5). Los controles anteriores siguen disponibles si la migración no está instalada.

- Inicio: reloj persistente, pausa/reanudación, intervalos fijos (5, 10, 15, 20, 30, 45 min), personalizados o sorpresa. La TV o central de JJ debe permanecer abierta y visible; no hay servicio cron ni push. Al finalizar un juego oficial se inicia otra cuenta atrás.
- En directo > Juegos oficiales JJ: diez juegos, selección aleatoria sin repetición por vuelta, elección directa, repetir, excluir, reactivar, ordenar, marcar completados. El servidor serializa los lanzamientos. Para la cena real, abrir acceso y pulsar Comenzar la Navidad. La agenda anterior es incompatible con el temporizador oficial activo.
- Preparar juegos > Preparar juegos JJ: instrucciones, banco de 106 preguntas y 56 acciones, imágenes privadas y cumpleaños opcionales. La preparación es por sala; se pueden copiar imágenes del ensayo a la sesión real. Las grabaciones no se suben al servidor.
- Puntos y premios > Repartir puntos rápidos: selección de asistentes, por equipo o todos, +1/+2/+3/+5/+10, -1, cantidad personalizada y compensación del último reparto rápido.
- Juegos: 01 cronómetro y marcas; 02 selección 0/1/2 y ajuste del total asignado a cada asistente; 03 selección y mímica; 04 contador de objetivo y reinicio; 05 acción privada y cronómetro; 06 cuatro equipos y cuadro de semifinales/final; 07 preguntas aleatorias sin repetir, tiempo y registro manual; 08 carga múltiple, orden, respuesta privada, seis efectos de revelación y mandos; 09 proximidad por día/quincena/mes contiguo, unidades simbólicas ajustables; 10 micrófono, inversión real de muestras por canal e imitación. Las puntuaciones y penalizaciones de JJ siguen separadas.
- La TV mantiene la autenticación de los Jefes por seguridad; los jugadores de pruebas interactivas usan sus cuentas Paquillo. Aviso sonoro/visual desde TV, sin push. Activar sonido y probar antes. El audio del juego 10 se reproduce en el dispositivo que graba (conectar a altavoz si se desea) y se pierde al recargar la página. Obtener consentimiento para grabar. Los archivos de imágenes son privados; solo se proyecta la imagen seleccionada, no su respuesta.
- Logo aprobado incorporado como WebP optimizado dentro de SVG (112 px), en anuncio, cabecera, alertas y favicon. Se puede sustituir por el original de mayor resolución sin cambiar la estructura.

### Ensayo de aceptación
1. Abrir sala ensayo y TV ensayo desde En directo; verificar la cuenta atrás (intervalo de prueba de 10 segundos), pausa, reinicio y lanzamiento único con ambos dispositivos conectados.
2. Excluir un juego, lanzar ruleta y finalizar; comprobar que no sale de nuevo en la misma vuelta, salvo repetición manual.
3. Probar cronómetro, Satisfaction (repetir guardado sin duplicar), relevos y puntos rápidos. Comprobar los casos de cumpleaños de octubre y los meses diciembre/enero.
4. Subir una imagen de prueba; comprobar todos los efectos, pausa, avance y que la respuesta nunca aparece en la TV. Probar micrófono y reproducción invertida en el navegador definitivo.
5. Cerrar acceso real y comprobar que el reloj de la cena queda pausado; ninguna prueba de ensayo altera datos de la cena.
6. No abrir el evento real hasta el día de la cena. La TV y central deben mantener conexión a internet.

Validado en esta entrega: sintaxis JS, 106 preguntas únicas, 56 acciones y ocho casos de la función cumpleaños. Pendiente de ejecución: migración Supabase y pruebas reales entre dispositivos, incluyendo Canvas, MediaRecorder y audio. Pendientes adicionales de especificación: enlace TV sin autenticación, push (descartado por decisión posterior), sincronización remota de grabaciones, modo sin conexión, banco independiente de retos sorpresa y gala manual ampliada; las votaciones/gala y retos de biblioteca de fases anteriores se mantienen.

## Fase 7 · Mesa de sonido y multimedia

Ejecutar [phase7.sql](phase7.sql) en Supabase tras las fases anteriores y la corrección `fix-phase6-launch.sql`. Verificar `select public.nav7_ready();` (true). Recargar central y TV. No abre la sesión real ni reinicia puntos.

- Inicio / En directo > Mesa de sonido y vídeo: 7 señales sintetizadas originales y opción de silencio, envío de avisos de audio propios, reproducción manual de canciones y vídeos y botones independientes de detener sonido y cerrar multimedia. En Control TV se incluye un botón rápido de señal clásica.
- Preparar juegos > Sonidos y multimedia: subir MP3, M4A, WAV, OGG, MP4 o WebM (25 MiB por archivo) al bucket privado existente, o registrar enlace HTTPS directo, YouTube o Spotify (track, album, playlist, episode). No se aceptan iframes arbitrarios. Los archivos privados se reproducen con URLs firmadas; los enlaces externos dependen del proveedor y pueden ser accesibles fuera de Paquillo.
- Reglas de aviso: asignar tono y multimedia opcional al juego oficial, prueba de biblioteca, tipo o regla general. Prevalece la regla del juego, después tipo y general. Las reglas son específicas de ensayo o real, la biblioteca es compartida. El vídeo/audio automático se abre aproximadamente 9,5 s después del lanzamiento (para respetar la alerta y la ruleta); se cierra al finalizar la prueba. No asignes a una misma prueba dos archivos automáticos usando a la vez el antiguo adjunto de fase 4 y esta nueva biblioteca.
- Las órdenes multimedia manuales son independientes de las rondas, los puntos y el temporizador. Solo JJ pueden acceder, subir, configurar o lanzar. El PC consulta la salida cada segundo, sin recargar la página. Los tonos propios duran como máximo 20 segundos si se reproducen como avisos; usa Reproducir en TV para la canción completa.
- Activar primero el sonido en el PC. MP3/MP4 propios son la vía recomendada. Los navegadores pueden bloquear reproducción automática de audio/vídeo. YouTube depende de que el vídeo permita inserción; Spotify se abre mediante su reproductor integrado y puede limitar la reproducción o requerir pulsar Play. No se controla una cuenta Spotify ni se descarga música del proveedor.
- Prueba en ensayo: abrir ambas pantallas, pulsar Activar sonido, enviar cada tono, probar un MP3 y un MP4, cerrar el reproductor desde el móvil, guardar una regla de un juego y comprobar aviso + multimedia al lanzarlo. Verificar que la sesión real sigue cerrada. La orden enviada confirma la escritura en Supabase, no la reproducción efectiva en el navegador.
- Verificación de entrega: sintaxis JS y delimitadores SQL. Pendiente aplicar la migración y validar reproducción real, formatos, permisos y autoplay en el PC definitivo.

### Catálogo actual y vídeos de presentación
- Aplica `game-presentations.sql` después de las fases 6 y 7. Los juegos 02, 05 y 10 quedan archivados: no se lanzan ni entran en la ruleta, pero se conservan todas las rondas, puntos y referencias existentes.
- En **Preparar juegos → Preparar juegos JJ → Ver / preparar**, cada uno de los siete juegos permite subir o sustituir su vídeo privado (MP4 o WebM, hasta 25 MiB). Los vídeos ya guardados siguen asignados al mismo juego.
- En la TV, el vídeo sustituye a la diapositiva después del aviso y la ruleta (si la hay). Al terminar, queda el último fotograma y se libera la pausa de Spotify. Una nueva proyección o el cierre del juego retiran el fotograma. Sin vídeo asignado se mantienen las instrucciones normales.
