import defaultTheme from "tailwindcss/defaultTheme";
import tailwindcssAnimate from "tailwindcss-animate";

const color = (nombre) => `hsl(var(--${nombre}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  // Solo modo claro: con "class" las variantes dark: no se activan nunca (ninguna página pone la clase .dark).
  darkMode: ["class"],
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Mulish Variable"', ...defaultTheme.fontFamily.sans],
        display: ['"Bodoni Moda Variable"', "Georgia", ...defaultTheme.fontFamily.serif],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      colors: {
        background: color("background"),
        foreground: color("foreground"),
        card: { DEFAULT: color("card"), foreground: color("card-foreground") },
        popover: { DEFAULT: color("popover"), foreground: color("popover-foreground") },
        primary: { DEFAULT: color("primary"), foreground: color("primary-foreground") },
        secondary: { DEFAULT: color("secondary"), foreground: color("secondary-foreground") },
        muted: { DEFAULT: color("muted"), foreground: color("muted-foreground") },
        accent: { DEFAULT: color("accent"), foreground: color("accent-foreground") },
        destructive: { DEFAULT: color("destructive"), foreground: color("destructive-foreground") },
        border: color("border"),
        input: color("input"),
        ring: color("ring"),
        trazo: color("trazo"),
        destello: { DEFAULT: color("destello"), foreground: color("destello-foreground") },
        panel: {
          DEFAULT: color("panel"),
          foreground: color("panel-foreground"),
          muted: color("panel-muted-foreground"),
          accent: color("panel-accent"),
        },
        // El color de cada trabajadora en la agenda (lib/coloresDeTrabajadora.js).
        trabajadora: {
          rosa: color("trabajadora-rosa"),
          coral: color("trabajadora-coral"),
          mostaza: color("trabajadora-mostaza"),
          oliva: color("trabajadora-oliva"),
          salvia: color("trabajadora-salvia"),
          agua: color("trabajadora-agua"),
          lavanda: color("trabajadora-lavanda"),
          ciruela: color("trabajadora-ciruela"),
        },
        chart: {
          1: color("chart-1"),
          2: color("chart-2"),
          3: color("chart-3"),
          4: color("chart-4"),
          5: color("chart-5"),
        },
      },
      // El trazo del círculo de carga (components/estados): se dibuja y se borra.
      keyframes: {
        trazo: {
          "0%": { strokeDashoffset: "100" },
          "100%": { strokeDashoffset: "0" },
        },
      },
      animation: {
        trazo: "trazo 1.4s ease-in-out infinite alternate",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};
