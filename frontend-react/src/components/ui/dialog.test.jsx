import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./dialog";

describe("Dialog", () => {
  it("el botón de cerrar se anuncia en español", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Editar cita</DialogTitle>
          <DialogDescription>Cambia el día o la hora.</DialogDescription>
        </DialogContent>
      </Dialog>
    );

    expect(screen.getByRole("button", { name: "Cerrar" })).toBeInTheDocument();
  });
});
