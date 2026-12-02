# Los Jefes de la Navidad · edición 2026

**Estado:** primera fase de código. No confundir con una instalación verificada en Supabase ni con un ensayo en dispositivos reales.

## Activar
1. Abrir el proyecto Supabase de Paquillo Events y ejecutar todo `jefes-navidad/schema.sql` en SQL Editor. El módulo crea tablas y RPC propios; no modifica los módulos existentes. Se usa el Auth actual.
2. Identificar las dos cuentas reales, sin adivinar sus UUID:
   ```sql
   select p.user_id,p.username,p.role,m.display_name
   from public.user_profiles p
   left join public.group_members m on m.auth_user_id=p.user_id
   order by p.username;
   ```
3. Copiar los UUID de Javi y Jorge y ejecutar (reemplazar ambos marcadores):
   ```sql
   insert into public.navidad_hosts(user_id)
   values ('UUID_JAVI'),('UUID_JORGE')
   on conflict do nothing;
   ```
   No conceder el rol de administrador general de Paquillo a Jorge para este evento.
4. En Paquillo Events, iniciar sesión con las cuentas existentes y entrar mediante la portada o Menú > Entretenimiento. Los Jefes tendrán enlaces a control y televisión; los demás solo a participación.

## Pantallas
- Participar: `jefes-navidad/?mode=play`.
- Televisión: `jefes-navidad/?mode=tv`. Conectar portátil por HDMI, abrir en una cuenta autorizada, pulsar Activar sonido y Pantalla completa. La alerta visual dura unos cuatro segundos y da paso a la prueba.
- Jefes: `jefes-navidad/?mode=host`. Crear una prueba presencial, aviso o votación; lanzarla manualmente o guardarla en la ruleta local. Cerrar y revelar, repetir el aviso o volver a espera.

## Ensayo
Usar títulos y opciones ficticios: actualmente hay una única sesión común; las pruebas abiertas son visibles a los Paquillos y generan un aviso dentro de la web. No publicar contenido secreto para probar.
- Con dos cuentas de Jefes y una cuenta normal, abrir TV y control, y votar desde el móvil normal.
- Comprobar el cartel y sonido al lanzar, el aviso dentro de Paquillo y la recuperación tras reabrir el móvil.
- Probar voto repetido, acceso no autorizado a control, expiración del temporizador y cierre de resultados.
- Probar reconexión de la red. El respaldo consulta el estado cada pocos segundos, pero sin Internet la sincronización entre dispositivos no funciona.
- Antes de la cena, cerrar cualquier prueba de ensayo y dejar el estado en espera.

## Decisiones de fase 1
- Sin push del concurso, sin permisos nuevos de notificación. El aviso sonoro es exclusivo de la televisión, tras activación explícita de audio.
- Una sala global. Supabase Realtime y consulta periódica de respaldo.
- Las votaciones son de una opción, un voto por cuenta, sin edición. Se muestra el número de votos en curso y solo los totales por opción al cerrar. Las papeletas individuales son accesibles únicamente por su titular a través del cliente; los administradores de la base de datos tienen acceso técnico.
- Tiempo de cierre manual o límite de votación validado en el servidor; al agotarse el tiempo el Jefe debe cerrar para revelar.
- La ruleta de borradores se guarda localmente y no sincroniza la planificación privada entre Jefes. No se repiten los borradores extraídos de esa ruleta.
- No hay todavía motor completo de juegos, puntuaciones, equipos, misiones secretas ni sala de ensayo privada. Incorporar tras recuperar la especificación definitiva y validarla.
