"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Download, Info, Upload } from "@getpapillon/papicons";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import {
  CONVERT_FORMATS,
  convertContent,
  downloadBlob,
  extractSource,
  formatCount,
  type ConvertFormat,
} from "@/lib/convert";
import { cn } from "@/lib/utils";

export interface ConvertSource {
  name: string;
  /** Texte déjà disponible (fichier de démo ou contenu collé). */
  text?: string;
  /** Fichier réel à analyser. */
  blob?: Blob;
  /** URL distante à télécharger avant conversion. */
  url?: string;
}

interface ConvertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source: ConvertSource | null;
}

const GROUPS: Array<ConvertFormat["group"]> = ["Documents", "Bureautique", "Code & données", "Images"];

export function ConvertDialog({ open, onOpenChange, source }: ConvertDialogProps) {
  const [text, setText] = useState("");
  const [isImage, setIsImage] = useState(false);
  const [imageBlob, setImageBlob] = useState<Blob | undefined>();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingSource, setLoadingSource] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [group, setGroup] = useState<ConvertFormat["group"]>("Documents");
  const [formatId, setFormatId] = useState("pdf");
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    if (!open || !source) return;
    let cancelled = false;
    setText(source.text ?? "");
    setIsImage(false);
    setImageBlob(undefined);
    setSourceError(null);
    setPreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    setGroup("Bureautique");
    setFormatId("pdf");

    async function load() {
      if (source!.text !== undefined) return;
      setLoadingSource(true);
      try {
        let blob = source!.blob;
        if (!blob && source!.url) {
          const response = await fetch(source!.url, { credentials: "include" });
          if (!response.ok) throw new Error("Téléchargement impossible");
          blob = await response.blob();
        }
        if (!blob) throw new Error("Fichier introuvable");
        const extracted = await extractSource(blob, source!.name);
        if (cancelled) return;
        setIsImage(extracted.isImage);
        if (extracted.isImage) {
          setImageBlob(blob);
          setPreviewUrl(URL.createObjectURL(blob));
          setGroup("Images");
          setFormatId("png");
        } else {
          setText(extracted.text);
          if (!extracted.text) {
            setSourceError(
              source!.name.toLowerCase().endsWith(".pdf")
                ? "Le texte de ce PDF n'a pas pu être extrait automatiquement. Colle le texte ci-dessous pour le convertir."
                : "Aucun texte détecté. Tu peux coller le contenu ci-dessous avant de convertir.",
            );
          }
        }
      } catch {
        if (!cancelled) {
          setSourceError("Impossible de lire ce fichier (accès refusé ou hors ligne). Tu peux coller son texte ci-dessous.");
        }
      } finally {
        if (!cancelled) setLoadingSource(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [open, source]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const formats = useMemo(() => CONVERT_FORMATS.filter((format) => format.group === group), [group]);
  const selectedFormat = formats.find((format) => format.id === formatId) ?? formats[0];

  function changeGroup(next: ConvertFormat["group"]) {
    setGroup(next);
    const first = CONVERT_FORMATS.find((format) => format.group === next);
    if (first) setFormatId(first.id);
  }

  async function handleConvert() {
    if (!source || !selectedFormat || converting) return;
    setConverting(true);
    try {
      if (selectedFormat.kind === "image") {
        const result = await convertContent({
          text: "",
          sourceName: source.name,
          format: selectedFormat,
          isImage,
          imageBlob,
        });
        downloadBlob(result.blob, result.filename);
        toast.success("Image convertie", { description: result.filename });
      } else {
        const result = await convertContent({ text, sourceName: source.name, format: selectedFormat });
        downloadBlob(result.blob, result.filename);
        toast.success("Fichier converti", { description: result.filename });
      }
    } catch (error) {
      toast.error("Conversion impossible", {
        description: error instanceof Error ? error.message : "Réessaie avec un autre format.",
      });
    } finally {
      setConverting(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Convertir le fichier"
      description={`Choisis le format de sortie parmi ${formatCount()} formats disponibles.`}
      className="max-w-2xl"
    >
      <div className="flex flex-col gap-5 px-6 py-5">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-2/60 px-4 py-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
            <Upload aria-hidden className="size-4.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[0.9rem] font-semibold">{source?.name ?? "Fichier"}</p>
            <p className="text-[0.76rem] text-muted">
              {loadingSource
                ? "Lecture du fichier…"
                : isImage
                  ? "Image détectée : conversion d'image disponible"
                  : "Texte modifiable avant conversion"}
            </p>
          </div>
        </div>

        {!isImage && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="convert-text" className="px-1 text-[0.8rem] font-medium">
              Contenu à convertir
            </label>
            <textarea
              id="convert-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={6}
              placeholder="Colle ou modifie ici le texte du document…"
              className="w-full resize-y rounded-2xl border border-border bg-background/40 px-4 py-3 text-[0.84rem]/relaxed outline-none transition-[border-color,box-shadow] placeholder:text-muted/55 focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
              disabled={loadingSource}
            />
            <p className="px-1 text-[0.72rem] text-muted">
              {text.trim().split(/\s+/).filter(Boolean).length} mots · {text.length} caractères
            </p>
          </div>
        )}

        {isImage && previewUrl && (
          <div className="overflow-hidden rounded-2xl border border-border bg-surface-2/60 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt={`Aperçu de ${source?.name ?? "l'image"}`} className="mx-auto max-h-56 rounded-xl object-contain" />
          </div>
        )}

        {sourceError && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-3 text-[0.8rem]/relaxed text-amber-800 dark:text-amber-200">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{sourceError}</span>
          </div>
        )}

        {/* Groupes */}
        <div>
          {(isImage ? (["Images"] as const) : GROUPS.filter((item) => item !== "Images")).length > 0 && (
            <div className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto">
              {GROUPS.filter((item) => (isImage ? item === "Images" : item !== "Images")).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => changeGroup(item)}
                  aria-pressed={group === item}
                  className={cn(
                    "h-8 shrink-0 rounded-full border px-3 text-[0.78rem] font-medium transition-colors",
                    group === item
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border bg-surface text-muted hover:bg-surface-2 hover:text-foreground",
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
          )}

          <div className="grid max-h-64 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3">
            {formats.map((format) => {
              const active = selectedFormat?.id === format.id;
              return (
                <button
                  key={format.id}
                  type="button"
                  onClick={() => setFormatId(format.id)}
                  aria-pressed={active}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-[0.82rem] font-medium transition-colors",
                    active
                      ? "border-primary bg-primary-soft text-primary-ink"
                      : "border-border bg-background/40 hover:border-foreground/15 hover:bg-surface-2",
                  )}
                >
                  <span className="truncate">{format.label}</span>
                  {active ? (
                    <Check aria-hidden className="size-3.5 shrink-0 text-primary" />
                  ) : (
                    <span className="shrink-0 text-[0.68rem] font-semibold text-muted uppercase">.{format.ext}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-4">
          <p className="text-[0.76rem] text-muted">
            {selectedFormat ? (
              <>
                Sortie : <span className="font-semibold text-foreground">.{selectedFormat.ext}</span>
              </>
            ) : (
              "Choisis un format"
            )}
          </p>
          <Button
            type="button"
            size="sm"
            loading={converting}
            disabled={!selectedFormat || loadingSource || (!isImage && !text.trim())}
            onClick={() => void handleConvert()}
          >
            <Download aria-hidden className="size-4" />
            Convertir et télécharger
          </Button>
        </div>
      </div>
    </Modal>
  );
}
