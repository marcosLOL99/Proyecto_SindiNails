import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Cargando, EstadoError, EstadoVacio } from "@/components/estados/Estados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { coincideConLaBusqueda } from "@/lib/clientas";

import { nombreCompleto } from "../agenda/textos";
import FormularioDeClienta from "./FormularioDeClienta";
import { useClientas } from "./useClientas";

// "Última visita hace 3 semanas" o "Aún no ha venido".
const ultimaVisita = (clienta) =>
  clienta.ultimaVisita
    ? `Última visita ${formatDistanceToNowStrict(parseISO(clienta.ultimaVisita), { addSuffix: true, locale: es })}`
    : "Aún no ha venido";

// Las clientas del salón: buscarlas (nombre, teléfono o email), abrir su ficha y dar de alta a una nueva.
export default function AdminClientas() {
  const navigate = useNavigate();
  const { clientas, error, recargar } = useClientas();
  const [busqueda, setBusqueda] = useState("");
  const [dandoDeAlta, setDandoDeAlta] = useState(false);

  const encontradas = useMemo(
    () => (clientas ?? []).filter((clienta) => coincideConLaBusqueda(clienta, busqueda)),
    [clientas, busqueda],
  );

  const dadaDeAlta = (clienta) => {
    toast.success("Clienta dada de alta.");
    navigate(`/admin/clientes/${clienta.id}`);
  };

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl">Clientas</h1>
        <Button onClick={() => setDandoDeAlta(true)}>
          <UserPlus aria-hidden="true" />
          Nueva clienta
        </Button>
      </header>

      {error ? (
        <EstadoError onReintentar={recargar}>No se pudieron cargar las clientas.</EstadoError>
      ) : !clientas ? (
        <Cargando>Cargando las clientas…</Cargando>
      ) : clientas.length === 0 ? (
        <EstadoVacio titulo="Aún no hay clientas">
          Las que se registran en la web aparecen aquí. Las que llaman o vienen sin cuenta se dan de alta con «Nueva
          clienta».
        </EstadoVacio>
      ) : (
        <div className="grid gap-4">
          <div className="grid max-w-md gap-2">
            <Label htmlFor="buscar-clienta">Buscar clienta</Label>
            <Input
              id="buscar-clienta"
              type="search"
              placeholder="Nombre, teléfono o email"
              autoComplete="off"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {busqueda.trim()
              ? `${encontradas.length} de ${clientas.length} clientas`
              : `${clientas.length} ${clientas.length === 1 ? "clienta" : "clientas"}`}
          </p>

          {encontradas.length === 0 ? (
            <p className="py-6 text-muted-foreground">Ninguna clienta coincide con «{busqueda.trim()}».</p>
          ) : (
            <ul aria-label="Clientas" className="grid max-w-4xl gap-2">
              {encontradas.map((clienta) => (
                <li key={clienta.id}>
                  <Link
                    to={`/admin/clientes/${clienta.id}`}
                    className="grid gap-x-6 gap-y-1 rounded-lg border bg-card px-4 py-3 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:grid-cols-[minmax(0,1fr)_10rem_14rem_6rem] md:items-center"
                  >
                    <span className="font-semibold">{nombreCompleto(clienta)}</span>
                    <span className="tabular-nums text-muted-foreground">{clienta.telefono}</span>
                    <span className="text-sm text-muted-foreground">{ultimaVisita(clienta)}</span>
                    <span>
                      {!clienta.tieneCuenta && (
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                          Sin cuenta
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {dandoDeAlta && <FormularioDeClienta onGuardada={dadaDeAlta} onCerrar={() => setDandoDeAlta(false)} />}
    </div>
  );
}
