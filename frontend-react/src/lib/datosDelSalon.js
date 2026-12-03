// Datos de contacto del salón. Los usan el pie de página, el inicio y la página de contacto.
const direccion = "Av. Elduayen, 16, 36380 Gondomar, Pontevedra";

export const datosDelSalon = {
  direccion,
  telefono: { texto: "674 13 22 33", enlace: "tel:+34674132233" },
  email: "Sindinails2022@gmail.com",
  instagram: "https://www.instagram.com/sindi_nails_beauty_studio",
  horario: [
    { dias: "Lunes a jueves", horas: "9:00–14:00 y 15:00–18:00" },
    { dias: "Viernes", horas: "9:00–14:00 y 15:00–19:00" },
    { dias: "Sábados", horas: "10:00–14:00" },
  ],
  mapa: {
    // El mapa incrustado de la ficha del salón en Google Maps.
    incrustado:
      "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d680.2150885159056!2d-8.764464530385565!3d42.11169479820107!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0xd258de6b9d72f49%3A0x805086b7d402a903!2sSindi%20Nails%20Beauty%20Studio!5e1!3m2!1ses!2ses!4v1764246718792!5m2!1ses!2ses",
    // La ruta hasta el salón desde donde esté la clienta.
    comoLlegar: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(direccion)}`,
  },
};
