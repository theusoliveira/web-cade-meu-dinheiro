import type { Metadata } from "next";
import { LegalList, LegalPage, LegalSection, SupportContact } from "@/components/features/LegalPage";

export const metadata: Metadata = { title: "Política de privacidade · Cadê Meu Dinheiro?" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Política de privacidade" updated="15 de dezembro de 2026">
      <p>
        Esta política explica quais dados o Cadê Meu Dinheiro? coleta, para que os usa e quais são os seus direitos,
        conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).
      </p>

      <LegalSection title="Quais dados coletamos">
        <LegalList items={[
          "Dados da conta: nome, nome de exibição, e-mail e, se você informar, CPF.",
          "Entrada com o Google: nome, e-mail confirmado e identificador da sua conta Google. Não recebemos a sua senha do Google.",
          "Senha: guardada apenas em formato criptografado (hash), nunca em texto.",
          "Dados financeiros que você mesmo digita: lançamentos, objetivos, distribuição de salário, investimentos e cartões.",
          "Dados da assinatura: plano, ciclo e datas de acesso. Os dados de pagamento (cartão, Pix) ficam na Kiwify; nós não os recebemos nem guardamos.",
        ]} />
      </LegalSection>

      <LegalSection title="Para que usamos">
        <LegalList items={[
          "Criar e manter a sua conta e permitir o seu login.",
          "Mostrar e calcular as suas informações financeiras dentro do sistema.",
          "Liberar ou encerrar o acesso conforme o seu plano.",
          "Garantir a segurança do sistema e evitar fraudes e abusos, como contas duplicadas para repetir o teste grátis.",
          "Cumprir obrigações legais.",
        ]} />
        <p>Não vendemos os seus dados nem os usamos para publicidade de terceiros.</p>
      </LegalSection>

      <LegalSection title="Com quem compartilhamos">
        <p>Só com serviços necessários para o sistema funcionar, que tratam os dados em nosso nome:</p>
        <LegalList items={[
          "Vercel (hospedagem do sistema).",
          "Neon (banco de dados).",
          "Google (login com o Google, quando você escolhe essa opção).",
          "Kiwify (cobrança e pagamento das assinaturas).",
        ]} />
        <p>Também podemos divulgar dados quando uma lei ou ordem judicial exigir.</p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          Usamos apenas o cookie de sessão necessário para manter você conectado e proteger o login. Não usamos cookies de
          publicidade nem de rastreamento.
        </p>
      </LegalSection>

      <LegalSection title="Por quanto tempo guardamos">
        <p>
          Enquanto a sua conta existir. Se você pedir a exclusão, apagamos os seus dados, exceto os que precisarmos manter
          por obrigação legal.
        </p>
      </LegalSection>

      <LegalSection title="Seus direitos">
        <p>Você pode, a qualquer momento, pedir:</p>
        <LegalList items={[
          "confirmação de que tratamos os seus dados e acesso a eles;",
          "correção de dados incompletos ou errados (nome e senha você altera no seu Perfil);",
          "exclusão da conta e dos dados;",
          "portabilidade dos dados e informações sobre o compartilhamento;",
          "revogação de consentimentos.",
        ]} />
        <SupportContact />
      </LegalSection>

      <LegalSection title="Segurança">
        <p>
          Usamos conexão criptografada (HTTPS), senhas com hash e controle de acesso por conta. Nenhum sistema é totalmente
          livre de riscos, mas trabalhamos para proteger os seus dados e avisaremos se houver um incidente relevante.
        </p>
      </LegalSection>

      <LegalSection title="Mudanças nesta política">
        <p>Podemos atualizar este texto. A data no topo mostra a última revisão.</p>
      </LegalSection>
    </LegalPage>
  );
}
