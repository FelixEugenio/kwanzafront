# KwanzaMarket POS (front-end)

Software de faturação e gestão comercial para mini-mercados em Angola.
Next.js 15 (App Router) + TypeScript + Tailwind CSS + Recharts + Lucide.
Interface em português de Angola, Kz (AOA) e datas DD/MM/AAAA.

> Os documentos emitidos **não são documentos fiscais certificados**.
> Não há dados de exemplo: tudo vem da base de dados através do backend. Sem `NEXT_PUBLIC_API_URL` a aplicação só mostra um aviso de configuração.

## Como correr

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # compilação de produção
npm run lint       # verificação de tipos (tsc --noEmit)
```

**Aviso:** este projeto foi escrito num ambiente sem acesso ao registo npm, por isso a
primeira compilação (`npm install` + `npm run build`) ainda não foi verificada.
Se aparecerem erros de tipos ou de importação, corrija-os com `npm run lint` — devem ser pontuais.

## Módulos

Dashboard · Ponto de Venda · Faturação · Produtos · Categorias · Stock e Armazém · Clientes ·
Fornecedores · Compras · Despesas · Caixa e Movimentos · Relatórios · Utilizadores e Permissões · Configurações.

Impressão de documentos (A4 e recibo térmico 58/80 mm) em `/imprimir/[id]?formato=a4|termico`, sem sidebar.

## Arquitetura

```
src/
  app/(app)/…            páginas dentro do layout com sidebar e barra superior
  app/imprimir/[id]/     página de impressão (sem navegação)
  app/api/multicaixa/    rota de webhook (placeholder, devolve 501)
  components/ui/         design system (botões, cartões, tabelas, modais, toasts…)
  components/…           componentes por módulo
  lib/                   tipos, formatação (Kz, datas), cálculos, selectores, CSV, valores iniciais neutros
  services/api/          cliente HTTP e mapeadores para o backend
  services/multicaixa.ts    gateway Multicaixa Express (não ligado ao servidor)
  store/StoreProvider.tsx   estado partilhado e todas as regras de negócio
```

Os dados do servidor são obtidos e guardados em cache com **TanStack Query** (`store/useDadosApi.ts`: uma consulta por módulo, frescura de 30 s, revalidação ao voltar ao separador, sem repetir erros 4xx). `useStore()` continua a expor a mesma interface às páginas. O estado é carregado do servidor depois do login; as regras (totais, números, stock, impostos) são do servidor.
Só as vendas suspensas ficam em memória no navegador. Depois de cada ação, o store invalida só as consultas afetadas (`recarregar([...])`). As páginas de RH ainda usam o hook simples `useApi` (sem cache partilhada).

## Migração para Supabase

1. Criar tabelas equivalentes aos tipos em `src/lib/types.ts` (produtos, categorias, taxas, clientes,
   fornecedores, documentos + linhas, movimentos de stock, compras + linhas, despesas, sessões e
   movimentos de caixa, utilizadores/perfis, configuração).
2. Ativar **Supabase Auth** e ligar `utilizadores` ao `auth.users`; substituir a seleção simulada de perfil.
3. Aplicar **RLS** por perfil espelhando `src/lib/permissions.ts` (a interface só esconde ações; a segurança real é no servidor).
4. Guardar o logótipo no **Supabase Storage** (hoje é um data URL na configuração).
5. Implementar `carregar/guardar` em `src/services/repositorio.ts` com chamadas ao Supabase e passar as
   operações críticas (finalizar venda, receber compra, fechar caixa) para **funções SQL/RPC transacionais**.
6. Variáveis em `.env.example`.

## Pagamentos Multicaixa Express (QR e referência)

**Estado atual: apenas simulação.** No POS existem os métodos *Multicaixa Express (QR)* e
*Multicaixa Express (Referência)*. O fluxo completo está implementado (criar cobrança → QR ou
entidade/referência → aguardar pagamento → confirmar → finalizar venda), mas em modo **simulado**:
os códigos são fictícios, **não podem ser pagos**, e a confirmação é feita com o botão «Simular pagamento recebido».

Para a integração real é necessário:

1. Contrato de comerciante com a EMIS (ou agregador autorizado) e a documentação/credenciais do gateway.
2. Implementar `GatewayReal` em `src/services/multicaixa.ts` **num backend** (as credenciais nunca devem ir para o browser).
3. Implementar o webhook em `src/app/api/multicaixa/webhook/route.ts` com validação da assinatura indicada pelo fornecedor.
4. Testar em homologação antes de colocar `multicaixaModo` em `real` (Configurações → Multicaixa Express).

## Fiscalidade

O sistema **não está certificado** e não emite documentos fiscais legalmente válidos. Os documentos têm a legenda
«Documento de demonstração — sem validade fiscal». As taxas de imposto são configuráveis por produto e os valores
atuais são apenas exemplos. A adaptação às regras de faturação angolanas (certificação, numeração, assinatura,
SAF-T e afins) deve ser feita e verificada antes de qualquer uso real.

## Ligação ao backend (modo API)

1. Copie `.env.example` para `.env.local` e ajuste `NEXT_PUBLIC_API_URL`.
2. No backend, ponha a origem do front em `CORS_ORIGINS` (ex.: `http://localhost:3000`).
3. `npm run dev` e entre em `/login` (utilizadores do seed do backend).

**Ligado ao servidor:** login (com renovação automática do token), Produtos (incluindo imagem), Vendas/POS, Faturação (recibos e anulações), Caixa e **Recursos Humanos** (funcionários, férias, faltas, folgas, horas extra, prémios/descontos, folha salarial, recibo de vencimento, parâmetros legais).
**Também ligados ao servidor:** categorias, clientes, fornecedores, stock (movimentos, transferências, inventário), compras (criar, editar, receber), despesas, utilizadores/permissões, configurações e importação de produtos.

**Limitações em modo API (por desenho do servidor):**
- **Despesas** só podem ser criadas, não editadas (o servidor não tem endpoint de edição).
- **Compras**: «guardar como recebida» faz dois passos (grava como pendente e depois recebe); se o segundo falhar, a compra fica pendente.
- **Importação de produtos** envia linha a linha e não é atómica: em caso de erro, as linhas anteriores ficam importadas (a mensagem diz quantas).
- **Utilizadores**: a palavra-passe inicial é definida no formulário (mín. 10 caracteres, letra e número).
- **Configurações**: o PIN do gerente é só de escrita (o servidor nunca o devolve).
- **Relatórios** (marcados «local») são calculados no navegador sobre os dados carregados (até 200 registos recentes por lista).
- Nada disto foi compilado nem executado por mim: só verifiquei a sintaxe. O `npm run build` do utilizador é a primeira compilação real.
**Multicaixa Express** não está ligado ao servidor: fica desativado (use Dinheiro, Transferência ou Multicaixa TPA).

`NEXT_PUBLIC_API_URL` é obrigatória: o modo de demonstração local foi removido.
