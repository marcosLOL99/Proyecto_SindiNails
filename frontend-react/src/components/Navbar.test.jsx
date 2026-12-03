import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { administradora, clienta, iniciarSesionComo, renderizarApp } from "../test/autenticacion.jsx";

let usuariaActual = clienta;

const server = setupServer(http.get("*/api/users/me", () => HttpResponse.json(usuariaActual)));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  usuariaActual = clienta;
});
afterAll(() => server.close());

const cerrarSesion = async () => {
  const usuaria = userEvent.setup();
  await usuaria.click(await screen.findByRole("button", { name: /Hola, Laura/ }));
  await usuaria.click(await screen.findByRole("menuitem", { name: "Cerrar sesión" }));
};

const abrirMenuMovil = async (usuaria) => {
  await usuaria.click(await screen.findByRole("button", { name: "Abrir menú" }));
  return screen.getByRole("navigation", { name: "Menú" });
};

describe("Navbar: sesión", () => {
  it("sin sesión, ofrece iniciar sesión y registrarse", async () => {
    renderizarApp("/");

    expect(await screen.findByRole("link", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Registrarse" })).toBeInTheDocument();
  });

  it("al cerrar sesión desde una página pública, borra la sesión y lleva al inicio", async () => {
    iniciarSesionComo("USER");
    const router = renderizarApp("/");

    await cerrarSesion();

    expect(await screen.findByRole("link", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Inicio" })).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();

    await router.navigate("/dashboard");
    expect(await screen.findByRole("button", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Mi panel" })).not.toBeInTheDocument();
  });

  it("al cerrar sesión desde el área privada, también lleva al inicio", async () => {
    iniciarSesionComo("USER");
    const router = renderizarApp("/dashboard");

    await cerrarSesion();

    expect(await screen.findByRole("heading", { name: "Inicio" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });
});

describe("Navbar: navegación", () => {
  it("marca la página actual", async () => {
    renderizarApp("/");

    const principal = await screen.findByRole("navigation", { name: "Principal" });
    expect(within(principal).getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
    expect(within(principal).getByRole("link", { name: "Servicios" })).not.toHaveAttribute("aria-current");
  });

  it("cada enlace lleva a su página", async () => {
    renderizarApp("/");

    const principal = await screen.findByRole("navigation", { name: "Principal" });
    expect(within(principal).getByRole("link", { name: "Inicio" })).toHaveAttribute("href", "/");
    expect(within(principal).getByRole("link", { name: "Servicios" })).toHaveAttribute("href", "/servicios");
    expect(within(principal).getByRole("link", { name: "Contacto" })).toHaveAttribute("href", "/contacto");
  });

  it("ofrece reservar cita, que empieza eligiendo un servicio", async () => {
    renderizarApp("/");

    expect(await screen.findByRole("link", { name: "Reservar cita" })).toHaveAttribute("href", "/servicios");
  });

  it("permite saltar la cabecera e ir directo al contenido", async () => {
    renderizarApp("/");

    expect(await screen.findByRole("link", { name: "Saltar al contenido" })).toHaveAttribute("href", "#contenido");
    const contenido = screen.getByRole("main");
    expect(contenido).toHaveAttribute("id", "contenido");
    // Recibe el foco al saltar, pero no entra en el orden del tabulador.
    expect(contenido).toHaveAttribute("tabindex", "-1");
  });
});

describe("Navbar: menú del móvil", () => {
  it("el botón del menú dice si abre o cierra y si está desplegado", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/");

    const abrir = await screen.findByRole("button", { name: "Abrir menú" });
    expect(abrir).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: "Menú" })).not.toBeInTheDocument();

    await usuaria.click(abrir);

    expect(screen.getByRole("button", { name: "Cerrar menú" })).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("navigation", { name: "Menú" });
    for (const enlace of ["Inicio", "Servicios", "Contacto", "Iniciar sesión", "Registrarse"]) {
      expect(within(menu).getByRole("link", { name: enlace })).toBeInTheDocument();
    }

    await usuaria.click(screen.getByRole("button", { name: "Cerrar menú" }));
    expect(screen.queryByRole("navigation", { name: "Menú" })).not.toBeInTheDocument();
  });

  it("se cierra con Escape y devuelve el foco al botón", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/");
    await abrirMenuMovil(usuaria);

    await usuaria.keyboard("{Escape}");

    expect(screen.queryByRole("navigation", { name: "Menú" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir menú" })).toHaveFocus();
  });

  it("otras teclas no lo cierran", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/");
    await abrirMenuMovil(usuaria);

    await usuaria.keyboard("a");

    expect(screen.getByRole("navigation", { name: "Menú" })).toBeInTheDocument();
  });

  it("cerrado, Escape no le roba el foco a la página", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/");
    await abrirMenuMovil(usuaria);
    await usuaria.click(screen.getByRole("button", { name: "Cerrar menú" }));
    const registrarse = screen.getByRole("link", { name: "Registrarse" });
    act(() => registrarse.focus());

    await usuaria.keyboard("{Escape}");

    expect(registrarse).toHaveFocus();
  });

  it("se cierra si se cambia de página sin usarlo (por ejemplo, con Atrás)", async () => {
    const usuaria = userEvent.setup();
    const router = renderizarApp("/login");
    await screen.findByRole("button", { name: "Iniciar Sesión" });
    await act(() => router.navigate("/"));
    await abrirMenuMovil(usuaria);

    await act(() => router.navigate(-1));

    expect(await screen.findByRole("button", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Menú" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir menú" })).toHaveAttribute("aria-expanded", "false");
  });

  it("al elegir una página, va a ella y se cierra", async () => {
    const usuaria = userEvent.setup();
    const router = renderizarApp("/");
    const menu = await abrirMenuMovil(usuaria);

    await usuaria.click(within(menu).getByRole("link", { name: "Registrarse" }));

    expect(router.state.location.pathname).toBe("/registro");
    expect(screen.queryByRole("navigation", { name: "Menú" })).not.toBeInTheDocument();
  });

  it("con sesión de administradora, lleva a su panel, al de administración y permite cerrar sesión", async () => {
    usuariaActual = administradora;
    iniciarSesionComo("ADMIN");
    const usuaria = userEvent.setup();
    const router = renderizarApp("/");
    await screen.findByRole("button", { name: /Hola, Sindi/ });
    const menu = await abrirMenuMovil(usuaria);

    expect(within(menu).getByRole("link", { name: "Mi panel" })).toHaveAttribute("href", "/dashboard");
    expect(within(menu).getByRole("link", { name: "Panel de administración" })).toHaveAttribute("href", "/admin");
    expect(within(menu).queryByRole("link", { name: "Iniciar sesión" })).not.toBeInTheDocument();

    await usuaria.click(within(menu).getByRole("button", { name: "Cerrar sesión" }));

    expect(await screen.findByRole("link", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
    expect(localStorage.getItem("token")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Menú" })).not.toBeInTheDocument();
  });

  it("una clienta no ve el enlace al panel de administración", async () => {
    iniciarSesionComo("USER");
    const usuaria = userEvent.setup();
    renderizarApp("/");
    await screen.findByRole("button", { name: /Hola, Laura/ });
    const menu = await abrirMenuMovil(usuaria);

    expect(within(menu).getByRole("link", { name: "Mi panel" })).toBeInTheDocument();
    expect(within(menu).queryByRole("link", { name: "Panel de administración" })).not.toBeInTheDocument();
  });
});
