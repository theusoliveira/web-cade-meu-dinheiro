import type { Metadata } from "next";
import { LegalList, LegalPage, LegalSection, SupportContact } from "@/components/features/LegalPage";

export const metadata: Metadata = { title: "Termos de uso · Cadê Meu Dinheiro?" };

export default function TermsPage() {
  return (
    <LegalPage title="Termos de uso" updated="15 de dezembro de 2026">
      <p>
        Ao criar uma conta ou usar o Cadê Meu Dinheiro?, você concorda com estes termos. Se não concordar, não use o sistema.
      </p>

      <LegalSection title="O que é o serviço">
        <p>
          Uma ferramenta online para organizar as suas finanças pessoais: lançamentos, objetivos, distribuição de salário,
          rebalanceamento de investimentos e controle de gastos no cartão. Os cálculos e sugestões são apenas apoio e não
          são consultoria financeira, contábil ou de investimentos. As decisões são sempre suas.
        </p>
      </LegalSection>

      <LegalSection title="Sua conta">
        <LegalList items={[
          "Você deve informar dados verdadeiros e manter o acesso à sua conta em segurança.",
          "Você é responsável pelo que acontece com a sua conta. Avise-nos se suspeitar de uso indevido.",
          "Uma conta é de uma pessoa. Não é permitido criar várias contas para repetir o período de teste.",
        ]} />
      </LegalSection>

      <LegalSection title="Planos, teste e pagamento">
        <LegalList items={[
          "O plano grátis inclui Início, Lançamentos e Objetivos. Os demais recursos são do plano pago.",
          "O teste grátis de 7 dias só começa quando você aceita, e não pede dados de pagamento.",
          "O plano pago pode ser mensal, trimestral ou anual, com renovação automática até você cancelar. O pagamento é processado pela Kiwify, por cartão de crédito ou Pix.",
          "No pagamento, use o mesmo e-mail da sua conta: é por ele que liberamos o seu acesso.",
        ]} />
      </LegalSection>

      <LegalSection title="Cancelamento e reembolso">
        <LegalList items={[
          "Você pode cancelar a qualquer momento pela Kiwify. Cancelando, mantém o acesso até o fim do período já pago e não é cobrado de novo.",
          "Você tem 7 dias, contados da compra, para pedir o reembolso integral (direito de arrependimento do Código de Defesa do Consumidor). Em caso de reembolso, o acesso pago é encerrado.",
          "Ao fim do acesso pago, a conta volta ao plano grátis. Os seus dados não são apagados.",
        ]} />
        <SupportContact />
      </LegalSection>

      <LegalSection title="Uso adequado">
        <p>
          Não é permitido tentar burlar a segurança, acessar dados de outras pessoas, sobrecarregar o sistema ou usá-lo para
          fins ilegais. Podemos suspender contas que violem estes termos.
        </p>
      </LegalSection>

      <LegalSection title="Seus dados">
        <p>
          Os dados que você lança são seus. O tratamento deles está descrito na{" "}
          <a className="underline" href="/privacidade">Política de privacidade</a>.
        </p>
      </LegalSection>

      <LegalSection title="Disponibilidade e limites">
        <p>
          Trabalhamos para manter o sistema no ar, mas podem ocorrer interrupções para manutenção ou por falhas fora do nosso
          controle. Fazemos o possível para evitar erros nos cálculos, mas você deve conferir as informações importantes. Na
          medida permitida pela lei, não respondemos por perdas decorrentes de decisões tomadas com base no sistema.
        </p>
      </LegalSection>

      <LegalSection title="Mudanças e foro">
        <p>
          Podemos atualizar estes termos, e avisaremos sobre mudanças relevantes. Estes termos seguem a lei brasileira, e
          eventuais disputas serão resolvidas no foro do domicílio do consumidor.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
