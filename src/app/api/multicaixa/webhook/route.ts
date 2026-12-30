// Ponto de entrada para a notificação de pagamento (webhook) do gateway Multicaixa Express.
// NÃO IMPLEMENTADO: nesta fase não existe integração real. Quando existir:
//  - validar a assinatura/segredo definido pelo fornecedor do gateway;
//  - localizar a cobrança pela referência e marcá-la como paga na base de dados (Supabase);
//  - responder com o código HTTP que a documentação do fornecedor exigir.

export async function POST() {
  return Response.json(
    { erro: "Integração Multicaixa Express não implementada nesta versão de demonstração." },
    { status: 501 },
  );
}
