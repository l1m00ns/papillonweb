import type { Metadata } from "next";
import { LoginFlow } from "@/components/login/login-flow";

export const metadata: Metadata = {
  title: "Connexion",
  description:
    "Connecte-toi à PapillonWeb avec PRONOTE, ÉcoleDirecte ou Skolengo, ou explore le mode démo sans compte.",
};

type LoginSearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: LoginSearchParams }) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const rawService = first(params.service);
  const initialService =
    rawService === "pronote" || rawService === "ecoledirecte" || rawService === "skolengo" ? rawService : null;
  const autoDemo = first(params.demo) === "1";
  const expired = first(params.expired) === "1";

  return <LoginFlow initialService={initialService} autoDemo={autoDemo} expired={expired} />;
}
