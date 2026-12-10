// Configuración común de todos los tests (Vitest + jsdom).
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";

// jsdom no implementa matchMedia y el Toaster de sonner lo usa al montarse
// (para el tema del sistema). Siempre responde "no coincide".
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}

// Radix Select usa la captura de puntero y scrollIntoView, que jsdom no implementa.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// Ni ResizeObserver, que usan Radix (Checkbox, Popover...) para medir elementos.
if (!window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}


beforeEach(() => {
  // La sesión vive en localStorage: cada test empieza sin sesión.
  localStorage.clear();
});

afterEach(() => {
  // Sin globals de Vitest, Testing Library no desmonta solo: lo hacemos aquí.
  cleanup();
  localStorage.clear();
});
