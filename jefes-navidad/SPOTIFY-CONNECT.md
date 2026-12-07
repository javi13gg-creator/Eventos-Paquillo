# Spotify Connect para la pantalla TV de Los Jefes (prueba)

La pantalla TV abre en Spotify Connect y trae el Client ID público preconfigurado. En una pestaña nueva, JJ debe autorizar Spotify y elegir la salida. El reproductor integrado queda como alternativa manual para esa pestaña. No se publica ningún Client Secret ni se guardan tokens en Supabase. La TV muestra la canción actual, la carátula y la siguiente si Spotify facilita la cola. Los mandos de reproducción están en Mando y en la aplicación de Spotify del móvil.

## Alta para una prueba en GitHub Pages

1. Crea una aplicación **Web API** en [Spotify for Developers](https://developer.spotify.com/dashboard) con la cuenta Premium que la va a autorizar. URL de redirección exacta para la web de Paquillo:
   `https://javi13gg-creator.github.io/Eventos-Paquillo/jefes-navidad/spotify-connect-callback.html`
2. En modo TV, pulsa «Conectar Spotify (Premium)», confirma el Client ID ya rellenado y autoriza en Spotify en la misma pestaña. La vuelta de OAuth debe ocurrir en el mismo sitio donde se sirva la página TV. Para un entorno de ensayo en otro origen, registra su URL exacta también.
3. En Spotify, reproduce la lista con la salida real de la tele. Selecciona solo esa salida en el panel. Comprueba que otra salida no recibe órdenes.
4. Prueba a pasar de canción en Spotify desde el móvil manteniendo la salida elegida. Para recuperar los ajustes de la salida, añade `&spotify_setup=1` al final de la URL de la misma pestaña de TV. Lanza una alerta, los aplausos y un vídeo de ejemplo. Comprueba que la música se pausa y vuelve a la misma salida; comprueba también que una pausa manual ya activa no se reanuda al cerrar el vídeo. Mantén cerrada la entrada de participantes. Prueba recarga, desconexión de la salida y vuelta al reproductor integrado.
5. No uses el modo Connect el día del evento si el dispositivo está restringido, si hay mezcla entre música y vídeo o si el tiempo de respuesta no es suficiente. Si falla la API, pausa la música en Spotify y usa «Ya he pausado Spotify: volver al reproductor integrado».

Los permisos pedidos son exclusivamente el estado y el control de reproducción. La integración usa OAuth PKCE y guarda la sesión de Spotify solo en el almacenamiento de esa pestaña; al cerrarla se deberá conectar de nuevo. La API puede tardar en aplicar sus órdenes, de modo que no se ha verificado todavía que la pausa real se produzca justo antes de cada aviso en el equipo de la tele.

Pruebas de lógica y carga del código: `node --test jefes-navidad/spotify-connect.test.cjs`. No sustituyen la prueba real con Spotify Connect.
