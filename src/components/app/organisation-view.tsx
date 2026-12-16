"use client";

import { useState } from "react";
import { Clock, Palette } from "@getpapillon/papicons";
import { PageHeader } from "@/components/app/page-header";
import { CustomizeDialog } from "@/components/app/customize-dialog";
import { AgendaWidget, MemosWidget, RemindersWidget } from "@/components/app/widgets";
import { Button } from "@/components/ui/button";

export function OrganisationView() {
  const [customizeOpen, setCustomizeOpen] = useState(false);

  return (
    <div>
      <PageHeader
        eyebrow="Mon organisation"
        title="Pense-bêtes, rappels & agenda"
        description="Des outils simples et pensés pour t'aider à garder le cap : tout est enregistré dans ton navigateur, même si tu fermes l'onglet."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setCustomizeOpen(true)}>
            <Palette aria-hidden className="size-4" />
            Personnaliser l&apos;accueil
          </Button>
        }
      />

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-border bg-surface/80 px-4 py-3.5 text-[0.84rem]/relaxed text-muted shadow-soft">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <Clock aria-hidden className="size-4.5" />
        </span>
        <p>
          <span className="font-semibold text-foreground">Astuce :</span> active les notifications dans le widget
          Rappels pour être prévenu à l&apos;heure prévue. Tu peux aussi ajouter ces widgets directement sur ta vue
          d&apos;ensemble.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
        <MemosWidget />
        <RemindersWidget />
        <AgendaWidget />
      </div>

      <CustomizeDialog open={customizeOpen} onOpenChange={setCustomizeOpen} />
    </div>
  );
}
