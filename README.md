# Lía · Asistente de lectura en español

## Publicar en GitHub Pages

1. Descomprime el ZIP. Crea un repositorio en GitHub, por ejemplo `lia`.
2. En **Add file → Upload files**, sube los archivos descomprimidos. Deja `index.html` en la raíz y confirma con **Commit changes**.
3. En **Settings → Pages**, elige **Deploy from a branch**, la rama donde subiste los archivos (normalmente `main`) y **/ (root)**. Pulsa **Save**.
4. Abre el enlace que muestra GitHub Pages cuando termine la publicación. Permite el micrófono si quieres dar órdenes habladas.

Para publicar solo el lector web bastan `index.html`, `app.js`, `style.css` y `paisaje.svg`. GitHub Pages sirve archivos estáticos. No ejecuta el servidor de IA.

## Usar el lector

Pega texto, carga TXT o Markdown, o abre un audio compatible con tu navegador. Prueba «Lee desde el 15 de mayo», «Siguiente párrafo», «Guarda como Reunión» y «Abre Reunión». También puedes escribir las órdenes. Las voces y el reconocimiento dependen del navegador y pueden utilizar servicios en línea.

**Mis lecturas** guarda texto, audio y posición en IndexedDB. La biblioteca depende del navegador, del perfil y del origen web. No se sincroniza con GitHub ni con la versión local. Si borras los datos del sitio puedes perderla. Conserva tus archivos originales. Evita guardar material sensible en un dominio compartido con otros sitios.

## Versión completa en el ordenador

Usa Node.js 22 o posterior. No hay dependencias de ejecución adicionales. En Windows abre **Abrir Lia.cmd**. También puedes ejecutar `node server.cjs` en esta carpeta y abrir http://127.0.0.1:48123/.

Para consultar documentos y transcribir audios configura la variable de entorno local `OPENAI_API_KEY` antes de iniciar el servidor. Nunca publiques la clave ni la pongas en el código del navegador. Mantén el servidor en la interfaz local.

Cada operación de pago pide confirmación individual antes de enviar el contenido a OpenAI. La cifra es orientativa y utiliza tarifas y cambio de referencia fijos. El servidor admite textos de hasta 120.000 caracteres para consultas y audio de hasta 25 MB para transcripción. Una orden de voz puede necesitar una transcripción y después una consulta, cada una con su propio aviso.
