# DISENO.md — Dirección visual de SindiNails

Elegida en la Fase 6 (paso 6.2): **A. Muestrario**. Este archivo es la referencia del rediseño; los tokens que lo implementan están en `src/App.css` y `tailwind.config.js`.

## Idea

La web se organiza como una **carta de esmaltes**: cercana y un poco divertida, sin ser infantil (clientas de 18–22 y de 30–40 años). El fondo es claro para que las fotos de los trabajos aporten el color, y los colores del logo (turquesa y violeta) son los protagonistas.

**Lo memorable es la forma de uña** (arriba muy redondeada y abajo casi recta): en las muestras de servicios, en los botones de las horas libres y en el borde de alguna foto. Es el único adorno. El resto es tranquilo: sin degradados, sin sombras en todas las tarjetas y sin animaciones de entrada en cada sección.

## Color

Solo modo claro.

| Token | Hex | Uso | Contraste comprobado |
|---|---|---|---|
| Fondo | `#FFFFFF` | Fondo de la página | — |
| Tinta | `#1F1A3D` | Texto principal (violeta muy oscuro, no negro) | 16,5:1 sobre blanco |
| Texto secundario | `#5E5878` | Descripciones, duraciones | 6,7:1 sobre blanco |
| Violeta (acción) | `#6A48E0` | Botones principales y enlaces. Es el violeta del logo (`#8C6CF2`) oscurecido para que el texto blanco cumpla | 5,8:1 con blanco |
| Menta | `#B8F2E8` | Bloques grandes (portada, avisos) con texto en tinta | 13,3:1 con tinta |
| Turquesa | `#7DE3D3` | Lo seleccionado (hora, día) con texto en tinta. **Nunca como color de texto** (1,5:1 sobre blanco) | 10,8:1 con tinta |
| Lila | `#EDE7FF` | Superficies secundarias (horas libres, botones suaves) | 13,7:1 con tinta |

## Tipografía

- **Bricolage Grotesque** (600 y 800) para títulos: con carácter y algo de gracia. Interletraje ligeramente negativo en los grandes.
- **Figtree** (400–700) para el texto y la interfaz: limpia y legible en pantallas pequeñas.
- Base de 16 px, interlineado 1,5, líneas de menos de 80 caracteres.

## Formas

- **Forma de uña** para las piezas que representan un servicio o una hora: radio grande arriba y pequeño abajo.
- Botones principales en píldora (totalmente redondeados) y de al menos 48 px de alto.
- Bloques grandes con radio amplio; no todo lleva el mismo radio.

## Texto

- Mayúscula solo en la primera palabra ("Reservar cita").
- Nada de etiquetas en mayúsculas sobre los títulos, ni separadores con punto medio ("45 min · 20 €"), ni flechas añadidas a los botones.
- Los botones dicen lo que pasa: "Reservar el viernes a las 11:15", no "Continuar".

## Logo

El logo disponible (`src/assets/SindiNailsLogoSinFondo.PNG`) tiene las líneas y el nombre en blanco y no se ve sobre fondo claro. **Pendiente:** conseguir una versión con las líneas oscuras (o el original en vectorial). Mientras tanto se usa el que hay (sobre un fondo de color, o el nombre como texto en Bricolage Grotesque).
