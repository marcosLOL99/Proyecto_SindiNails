# DISENO.md — Dirección visual de SindiNails

Elegida en la Fase 6 (paso 6.2): **B. Trazo**. Este archivo es la referencia del rediseño; los tokens que lo implementan están en `src/index.css` y `tailwind.config.js`.

## Idea

La web sale del **dibujo del logo**: una mano hecha con una sola línea, dentro de un círculo, con destellos. Es serena y cuidada, pensada para la manicura cuidada que predomina en el salón, y cercana en el trato (clientas de 18–22 y de 30–40 años). El fondo es claro para que las fotos de los trabajos aporten el color.

**Lo memorable es el trazo**: una línea violeta fina y continua que rodea las fotos, recortadas en óvalo como el círculo del logo, con un destello turquesa (✦). Es el único adorno y aparece en pocos sitios (portada y alguna foto destacada), no en cada sección. El toque divertido lo ponen los destellos turquesa y el tono cercano de los textos. Nada de degradados, sombras en todas las tarjetas ni animaciones de entrada en cada sección.

## Color

Solo modo claro.

| Token | Hex | Uso | Contraste comprobado |
|---|---|---|---|
| Fondo | `#FBFAFF` | Fondo de la página (blanco con un toque violeta) | — |
| Tinta | `#2B2350` | Texto principal (violeta muy oscuro, no negro) | 13,9:1 sobre el fondo |
| Texto secundario | `#5E5878` | Descripciones, duraciones | 6,4:1 sobre el fondo |
| Violeta (acción) | `#5B3BD6` | Botones principales y enlaces | 6,9:1 con blanco; 6,7:1 sobre el fondo |
| Violeta del logo (trazo) | `#8C6CF2` | Solo líneas y adornos, **nunca texto** | 3,7:1 sobre el fondo (suficiente para gráficos) |
| Turquesa | `#7DE3D3` | Destellos y pequeños detalles. **Nunca como color de texto** | 9,5:1 con tinta encima |
| Lila | `#EFEBFF` | Lo seleccionado (hora, servicio) y superficies suaves | 12,3:1 con tinta |
| Borde | `#DDD6F5` | Separadores finos (decorativos) | — |
| Borde de campos | `#8A83A3` | Borde de inputs y selects | 3,5:1 sobre el fondo |
| Error | `#C42B4E` | Errores y acciones destructivas | 5,5:1 con blanco |

## Tipografía

- **Bodoni Moda** (500–600) para títulos: serif de alto contraste parecida al nombre del logo. Solo en tamaños grandes (desde unos 24 px), porque sus trazos finos se pierden en pequeño. Usa el eje de tamaño óptico.
- **Mulish** (400–700) para el texto y la interfaz: redondeada, suave y legible en pantallas pequeñas.
- Base de 16 px, interlineado 1,5 (algo más en párrafos largos), líneas de menos de 80 caracteres.

## Formas

- Fotos destacadas en **óvalo** (como el círculo del logo), a veces rodeadas por el trazo.
- Botones principales en píldora (totalmente redondeados) y de al menos 48 px de alto. Las horas libres, píldoras con borde fino; la elegida, en lila.
- Listas de servicios con separadores finos, sin tarjetas con sombra.

## Texto

- Mayúscula solo en la primera palabra ("Reservar cita").
- Nada de etiquetas en mayúsculas sobre los títulos, ni separadores con punto medio ("45 min · 20 €"), ni flechas añadidas a los botones.
- Los botones dicen lo que pasa: "Reservar a las 11:15", no "Continuar".

## Logo

El logo disponible (`src/assets/SindiNailsLogoSinFondo.PNG`) tiene las líneas y el nombre en blanco y no se ve sobre fondo claro. **Pendiente:** conseguir una versión con las líneas oscuras (o el original en vectorial). Mientras tanto se usa el que hay (sobre un fondo oscuro o de color, o el nombre como texto en Bodoni Moda).

## Panel de administración

Elegido en la Fase 8 (paso 8.1). Es la mesa de trabajo de la dueña: más denso que la web, con los mismos tokens. El menú va sobre la tinta (`#2B2350`), donde se ve el logo real; la sección actual lleva el trazo turquesa y el destello ✦ (en el ordenador). El contenido va sobre el fondo claro, sin tarjetas con sombra: las zonas se separan con líneas finas y superficies lila. Cada página lleva su título en Bodoni Moda y su acción principal a la derecha.
