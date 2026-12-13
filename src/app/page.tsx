import { SessionProvider } from "next-auth/react";
import { auth } from "@/lib/auth";
import { fetchCurrentProfile } from "@/actions/profile";
import { HomeClient } from "@/components/features/HomeClient";
import { LoginScreen } from "@/components/features/LoginScreen";

// A sessão é resolvida no servidor: o HTML já chega com a tela certa,
// sem o "Carregando…" e o round-trip extra de /api/auth/session no cliente.
export default async function Home() {
  const session = await auth();
  if (!session?.user?.id) return <LoginScreen />;

  const profile = await fetchCurrentProfile();
  if (!profile) return <LoginScreen />;
  return (
    <SessionProvider session={session}>
      <HomeClient initialProfile={profile} />
    </SessionProvider>
  );
}
