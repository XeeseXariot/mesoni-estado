# Mesoni · estado del entrenamiento

Página pública: <https://xeesexariot.github.io/mesoni-estado/>

Mesoni es un asistente de cocina de un proyecto académico que se entrena en un
solo equipo con una GPU de 6 GB. Esta página decide qué mostrar:

- **Equipo conectado** (responde `https://train.xeesexariot.dev/api/pulso`):
  la vista del entrenamiento en vivo, en un iframe.
- **Equipo desconectado**: el último estado conocido, con las respuestas
  correctas del examen por rotación y el avance de cada sección.

Vuelve a probar cada 20 s y cambia sola en cuanto el equipo se conecta o se
desconecta.

`estado.json` no se edita a mano: lo sube el propio equipo con la API de
GitHub tras cada ronda y al apagarse. Lo demás es HTML, CSS y JS estáticos,
sin dependencias ni compilación.

Hecha con Claude (Anthropic).
