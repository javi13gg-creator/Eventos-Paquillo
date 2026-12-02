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
