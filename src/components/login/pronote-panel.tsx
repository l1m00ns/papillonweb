"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import jsQR from "jsqr";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  Info,
  Lock,
  MapPin,
  QrCode,
  Search,
  User,
} from "@getpapillon/papicons";
import { Button } from "@/components/ui/button";
import { ClientApiError, postJson } from "@/lib/client-api";
import type { AuthChallenge, PronoteSchool } from "@/lib/types";
import {
  BackButton,
  INPUT_BASE,
  INPUT_WRAPPER,
  LoginErrorAlert,
  SecurityNote,
  ServiceHeading,
} from "@/components/login/login-ui";
import { cn } from "@/lib/utils";

interface AuthResponse {
  status: "ok" | "challenge";
  challenge?: AuthChallenge;
}

type PronoteMethod = "ent" | "direct" | "qr";

interface PronotePanelProps {
  onBack: () => void;
  onChallenge: (challenge: AuthChallenge) => void;
  onSuccess: () => void;
}

const METHODS: Array<{ id: PronoteMethod; label: string; hint: string }> = [
  { id: "ent", label: "ENT / MBN", hint: "Le plus courant" },
  { id: "direct", label: "Identifiant", hint: "Accès direct" },
  { id: "qr", label: "QR Code", hint: "Application PRONOTE" },
];

export function PronotePanel({ onBack, onChallenge, onSuccess }: PronotePanelProps) {
  const [method, setMethod] = useState<PronoteMethod>("ent");
  const [url, setUrl] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [qrData, setQrData] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsSchool = method === "ent" || method === "direct";

  function switchMethod(next: PronoteMethod) {
    if (loading) return;
    setMethod(next);
    setError(null);
  }

  async function runAuth(endpoint: string, payload: Record<string, unknown>) {
    setLoading(true);
    setError(null);
    try {
      const response = await postJson<AuthResponse>(endpoint, payload);
      if (response.status === "challenge" && response.challenge) {
        onChallenge(response.challenge);
        setLoading(false);
        return;
      }
      onSuccess();
    } catch (caught) {
      if (caught instanceof ClientApiError) setError(caught.message);
      else setError("Une erreur inattendue est survenue. Réessaie dans un instant.");
      setLoading(false);
    }
  }

  async function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    if (needsSchool && !url.trim()) {
      setError("Choisis ton établissement : recherche-le par ville ou utilise ta position.");
      return;
    }
    if (!username.trim() || !password) {
      setError(method === "ent" ? "Renseigne ton identifiant et ton mot de passe ENT." : "Renseigne ton identifiant et ton mot de passe PRONOTE.");
      return;
    }
    await runAuth(method === "ent" ? "/api/auth/pronote/ent" : "/api/auth/pronote/login", {
      url: url.trim(),
      username: username.trim(),
      password,
    });
  }

  async function handleQrSubmit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    if (!qrData.trim()) {
      setError("Scanne le QR Code avec ta caméra ou colle son contenu.");
      return;
    }
    if (pin.replace(/\D/g, "").length < 4) {
      setError("Saisis le code de validation à 4 chiffres affiché à côté du QR Code.");
      return;
    }
    await runAuth("/api/auth/pronote/qr", { qr: qrData.trim(), pin });
  }

  return (
    <div className="flex flex-col gap-6">
      <BackButton label="Changer de service" onClick={onBack} />

      <ServiceHeading
        service="pronote"
        title="Connexion à PRONOTE"
        subtitle="Choisis ta méthode : ENT / Mon Bureau Numérique, identifiant ou QR Code."
      />

      {/* Méthodes */}
      <div
        role="tablist"
        aria-label="Méthode de connexion PRONOTE"
        className="segmented-3d grid grid-cols-3 gap-1.5 rounded-2xl p-1.5"
      >
        {METHODS.map((item) => {
          const active = method === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchMethod(item.id)}
              disabled={loading}
              className={cn(
                "relative flex flex-col items-center gap-0.5 rounded-xl px-2 py-2.5 text-[0.82rem] font-semibold disabled:opacity-50",
                active ? "pill-3d pill-3d-active" : "text-muted hover:text-foreground",
              )}
            >
              <span className="relative z-10">{item.label}</span>
              <span className={cn("relative z-10 text-[0.64rem] font-medium", active ? "opacity-75" : "text-muted/80")}>
                {item.hint}
              </span>
            </button>
          );
        })}
      </div>

      {method === "ent" && (
        <SecurityNote>
          PapillonWeb ouvre la page de connexion de ton ENT (Mon Bureau Numérique, etc.) et transmet tes accès comme
          dans l&apos;application Papillon. Tes identifiants ne sont jamais enregistrés.
        </SecurityNote>
      )}

      {method === "qr" ? (
        <form onSubmit={handleQrSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface-2/60 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-on-primary">
              <QrCode aria-hidden className="size-5" />
            </span>
            <div className="min-w-0 text-[0.84rem]/relaxed text-muted">
              <p className="font-semibold text-foreground">Dans l&apos;application PRONOTE sur ton téléphone</p>
              <p className="mt-0.5">
                Ouvre <span className="font-medium text-foreground">Compte → Connexion par QR Code</span>, puis scanne le
                QR Code affiché ci-dessous ou colle son contenu. Le code à 4 chiffres est affiché juste à côté.
              </p>
            </div>
          </div>

          <QrScanner
            disabled={loading}
            onResult={(data) => {
              setQrData(data);
              setError(null);
            }}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="pronote-qr-data" className="px-1 text-[0.82rem] font-medium text-foreground">
              Contenu du QR Code
            </label>
            <textarea
              id="pronote-qr-data"
              value={qrData}
              onChange={(event) => {
                setQrData(event.target.value);
                if (error) setError(null);
              }}
              rows={3}
              spellCheck={false}
              placeholder='Colle ici le contenu du QR Code ({"jeton":…,"login":…,"url":…})'
              className={cn(
                "w-full resize-none rounded-2xl border border-border bg-surface px-4 py-3 font-mono text-[0.78rem] leading-relaxed outline-none transition-[border-color,box-shadow] placeholder:font-sans placeholder:text-muted/60 focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_14%,transparent)]",
                qrData.trim() && "border-primary/50",
              )}
              disabled={loading}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="pronote-pin" className="px-1 text-[0.82rem] font-medium text-foreground">
              Code de validation
            </label>
            <div className={INPUT_WRAPPER}>
              <Lock aria-hidden className="pointer-events-none absolute left-4 size-4.5 text-muted" />
              <input
                id="pronote-pin"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                value={pin}
                onChange={(event) => {
                  setPin(event.target.value.replace(/\D/g, "").slice(0, 8));
                  if (error) setError(null);
                }}
                placeholder="4 chiffres"
                className={cn(INPUT_BASE, "pl-11 tracking-[0.35em] tabular-nums placeholder:tracking-normal")}
                disabled={loading}
              />
            </div>
          </div>

          <LoginErrorAlert message={error} />

          <Button type="submit" size="lg" loading={loading} className="mt-1 w-full">
            {loading ? "Validation du QR Code…" : "Se connecter avec le QR Code"}
            {!loading && <ArrowRight aria-hidden className="size-4" />}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleFormSubmit} className="flex flex-col gap-4" noValidate>
          <SchoolPicker url={url} onUrlChange={(value) => { setUrl(value); if (error) setError(null); }} disabled={loading} />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="pronote-username" className="px-1 text-[0.82rem] font-medium text-foreground">
              {method === "ent" ? "Identifiant ENT" : "Identifiant PRONOTE"}
            </label>
            <div className={INPUT_WRAPPER}>
              <User aria-hidden className="pointer-events-none absolute left-4 size-4.5 text-muted" />
              <input
                id="pronote-username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={method === "ent" ? "Ton identifiant Mon ENT / MBN" : "Ex. l.martin42"}
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  if (error) setError(null);
                }}
                className={cn(INPUT_BASE, "pl-11")}
                disabled={loading}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="pronote-password" className="px-1 text-[0.82rem] font-medium text-foreground">
              Mot de passe
            </label>
            <div className={INPUT_WRAPPER}>
              <Lock aria-hidden className="pointer-events-none absolute left-4 size-4.5 text-muted" />
              <input
                id="pronote-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Ton mot de passe"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError(null);
                }}
                className={cn(INPUT_BASE, "pr-12 pl-11")}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                className="absolute right-2.5 grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
              >
                {showPassword ? <EyeOff aria-hidden className="size-4.5" /> : <Eye aria-hidden className="size-4.5" />}
              </button>
            </div>
          </div>

          <LoginErrorAlert message={error} />

          <Button type="submit" size="lg" loading={loading} className="mt-1 w-full">
            {loading
              ? method === "ent"
                ? "Connexion via ton ENT…"
                : "Connexion à PRONOTE…"
              : method === "ent"
                ? "Se connecter via mon ENT"
                : "Se connecter"}
            {!loading && <ArrowRight aria-hidden className="size-4" />}
          </Button>

          {method === "ent" && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-surface-2/60 px-3.5 py-3 text-[0.8rem]/relaxed text-muted">
              <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                Si ton ENT demande une validation supplémentaire (double authentification, consentement), essaie la
                connexion par <button type="button" onClick={() => switchMethod("qr")} className="font-semibold text-primary hover:underline">QR Code</button> ou par identifiant PRONOTE.
              </span>
            </div>
          )}
        </form>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                     Sélecteur d'établissement (recherche)                 */
/* -------------------------------------------------------------------------- */

function formatDistance(meters?: number): string | null {
  if (meters === undefined || !Number.isFinite(meters)) return null;
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
}

function SchoolPicker({
  url,
  onUrlChange,
  disabled,
}: {
  url: string;
  onUrlChange: (url: string) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PronoteSchool[]>([]);
  const [busy, setBusy] = useState(false);
  const [geoBusy, setGeoBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [helperError, setHelperError] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);

  async function search(body: { query?: string; latitude?: number; longitude?: number }) {
    setBusy(true);
    setHelperError(null);
    setSearched(false);
    try {
      const response = await postJson<{ schools: PronoteSchool[] }>("/api/pronote/search", body);
      setResults(response.schools);
      setSearched(true);
    } catch (caught) {
      setResults([]);
      setSearched(false);
      setHelperError(caught instanceof Error ? caught.message : "La recherche a échoué. Réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  function handleTextSearch() {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setHelperError("Saisis le nom de ta ville, un code postal ou l'URL Pronote.");
      return;
    }
    void search({ query: trimmed });
  }

  function useMyLocation() {
    setHelperError(null);
    setOpen(true);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setHelperError("La géolocalisation n'est pas disponible dans ce navigateur.");
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void search({ latitude: position.coords.latitude, longitude: position.coords.longitude }).finally(() =>
          setGeoBusy(false),
        );
      },
      () => {
        setGeoBusy(false);
        setHelperError("Impossible d'obtenir ta position. Autorise la géolocalisation ou saisis ta ville.");
      },
      { timeout: 9000, maximumAge: 300000 },
    );
  }

  const loading = busy || geoBusy;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="pronote-url" className="px-1 text-[0.82rem] font-medium text-foreground">
        Établissement
      </label>
      <div className={INPUT_WRAPPER}>
        <Globe aria-hidden className="pointer-events-none absolute left-4 size-4.5 text-muted" />
        <input
          id="pronote-url"
          name="url"
          type="url"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="https://0123456X.index-education.net/pronote"
          value={url}
          onChange={(event) => {
            onUrlChange(event.target.value);
            setSelectedLabel(null);
          }}
          className={cn(INPUT_BASE, "pl-11")}
          disabled={disabled}
        />
        {url.trim() && (
          <span aria-hidden className="absolute right-3.5 grid size-5 place-items-center rounded-full bg-primary text-on-primary">
            <Check className="size-3" />
          </span>
        )}
      </div>
      {selectedLabel && (
        <p className="px-1 text-[0.74rem] font-medium text-primary">
          {selectedLabel}
        </p>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-[0.78rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          <Search aria-hidden className="size-3.5" />
          Je ne connais pas mon URL
          <ChevronDown aria-hidden className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        </button>
        <button
          type="button"
          onClick={useMyLocation}
          disabled={disabled || loading}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-[0.78rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-55"
        >
          {geoBusy ? (
            <span className="size-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
          ) : (
            <MapPin aria-hidden className="size-3.5 text-primary" />
          )}
          Autour de moi
        </button>
      </div>

      {open && (
        <div className="mt-1 flex flex-col gap-3 rounded-2xl border border-border bg-surface-2/60 p-3.5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className={cn(INPUT_WRAPPER, "flex-1 bg-surface")}>
              <Search aria-hidden className="pointer-events-none absolute left-3.5 size-4 text-muted" />
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleTextSearch();
                  }
                }}
                placeholder="Ville, code postal ou URL Pronote"
                className={cn(INPUT_BASE, "h-10 pl-10 text-sm")}
                disabled={disabled || loading}
                aria-label="Rechercher un établissement PRONOTE"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-10 shrink-0"
              loading={busy}
              disabled={disabled || loading}
              onClick={handleTextSearch}
            >
              Rechercher
            </Button>
          </div>

          {helperError && (
            <p role="alert" className="text-[0.8rem]/relaxed text-rose-600 dark:text-rose-300">
              {helperError}
            </p>
          )}

          {results.length > 0 && (
            <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto pr-0.5">
              {results.map((school) => (
                <li key={school.url}>
                  <button
                    type="button"
                    onClick={() => {
                      onUrlChange(school.url);
                      setSelectedLabel(`Établissement sélectionné : ${school.name}`);
                      setResults([]);
                      setOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft/50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.84rem] font-medium">{school.name}</span>
                      <span className="mt-0.5 block truncate text-[0.72rem] text-muted">{school.url}</span>
                    </span>
                    {formatDistance(school.distance) && (
                      <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[0.68rem] font-medium text-muted">
                        {formatDistance(school.distance)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {searched && results.length === 0 && !helperError && (
            <p className="text-[0.8rem]/relaxed text-muted">
              Aucun établissement trouvé. Essaie avec le nom de la ville, un code postal ou l&apos;URL Pronote complète.
            </p>
          )}

          {!searched && results.length === 0 && !helperError && (
            <p className="text-[0.76rem]/relaxed text-muted">
              La recherche utilise l&apos;annuaire de géolocalisation PRONOTE. Tu peux aussi coller l&apos;adresse fournie
              par ton établissement.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                        Scanner de QR Code (caméra)                         */
/* -------------------------------------------------------------------------- */

function QrScanner({ disabled, onResult }: { disabled: boolean; onResult: (data: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const resultRef = useRef(onResult);
  resultRef.current = onResult;
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
  }, []);

  const tick = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    if (video.readyState >= 2 && video.videoWidth > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(image.data, image.width, image.height, { inversionAttempts: "attemptBoth" });
        if (code?.data) {
          stop();
          resultRef.current(code.data);
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [stop]);

  useEffect(() => stop, [stop]);

  async function start() {
    setError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Ton navigateur ne permet pas d'utiliser la caméra. Colle le contenu du QR Code ci-dessous.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      setActive(true);
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setError("Impossible d'accéder à la caméra. Autorise l'accès ou colle le contenu du QR Code.");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl border border-border bg-black/90",
          active ? "aspect-[16/10]" : "hidden",
        )}
      >
        <video ref={videoRef} playsInline muted className="size-full object-cover" />
        <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="relative size-36 rounded-2xl border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]">
            <span className="absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-primary" />
          </div>
        </div>
      </div>
      <canvas ref={canvasRef} className="hidden" />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={active ? "secondary" : "outline"}
          size="sm"
          onClick={() => (active ? stop() : void start())}
          disabled={disabled}
        >
          <QrCode aria-hidden className="size-4" />
          {active ? "Arrêter la caméra" : "Scanner avec la caméra"}
        </Button>
        {!active && (
          <span className="text-[0.76rem] text-muted">
            ou colle le contenu du QR Code ci-dessous
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-[0.8rem]/relaxed text-amber-700 dark:text-amber-300">
          {error}
        </p>
      )}
    </div>
  );
}
