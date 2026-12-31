# Little House Awards 2026

Premiação privada para os 17 convidados do Little House. Cada pessoa entra com a senha do convite, pode publicar temas anônimos e tem um voto por tema. As setas registram um voto de relevância por pessoa e tema, que vale +1 ou −1 no saldo. Tanto a escolha na categoria quanto o voto de relevância podem ser alterados até o encerramento.

Quem cria um tema pode incluir uma descrição opcional de até 500 caracteres e completar a votação com opções de texto livre. Todos os convidados começam selecionados. O autor pode desmarcar nomes individualmente ou limpar a seleção. Cada tema precisa ter de 2 a 20 opções no total.

O horário inicial de encerramento é **27 de dezembro de 2026, às 10h**, e o da revelação é **11h** no mesmo dia, no horário de Fortaleza. A data da cerimônia é **27 de dezembro de 2026** (definida pela migração `202612150001_schedule_day_27.sql`). O site carrega essas datas do Supabase.

## Configuração do Supabase

> O plano gratuito do Supabase pausa o projeto depois de alguns dias sem uso. Quando isso acontece, o login mostra "O site está temporariamente indisponível". Para voltar, abra o projeto no dashboard do Supabase e clique em **Restore project**. Os dados são mantidos.

1. Crie um projeto exclusivo em [supabase.com/dashboard](https://supabase.com/dashboard). Em **Connect**, copie a URL do projeto e, em **Settings → API Keys**, obtenha a chave secreta de servidor. A chave `service_role` do Supabase local também funciona.
2. No terminal, instale as dependências com Node.js 24 e pnpm 10. Autentique a CLI do Supabase, confira as migrações pendentes e aplique-as ao projeto pelo identificador público.

   ```bash
   pnpm install --frozen-lockfile
   pnpm dlx supabase login --agent no --output-format text
   pnpm dlx supabase db push --remote=SEU_PROJECT_REF --dry-run
   pnpm dlx supabase db push --remote=SEU_PROJECT_REF
   ```

3. Copie `.env.example` para `.env.local` e preencha as quatro variáveis.

   - `SUPABASE_URL` recebe a URL do projeto.
   - `SUPABASE_SECRET_KEY` recebe a chave secreta do servidor.
   - `AWARDS_PEPPER` recebe um valor gerado por `openssl rand -hex 32`. Guarde o valor original para manter as senhas válidas.
   - `AWARDS_ADMIN_KEY` recebe outra senha forte gerada por `openssl rand -hex 32`, usada apenas pelo Robert para desbloquear o painel.

4. Rode `pnpm invites` uma vez. As 17 senhas ficam em `.private/convites.json`. O comando pode ser repetido com o mesmo arquivo e a mesma configuração. Guarde uma cópia privada e compartilhe cada senha apenas com o convidado correspondente.
5. Rode `pnpm dev` e acesse [http://localhost:3000](http://localhost:3000). Use um projeto de teste ou o Supabase local para simular votos sem afetar a votação real. Se alternar de projeto, use outro checkout ou guarde o arquivo privado de cada ambiente separadamente.

## Organização da premiação

Entre com o convite do Robert e abra **Organização**. A senha de administrador libera o painel por 15 minutos. Salve os três campos no horário de Fortaleza. Enquanto a votação estiver aberta, o painel também permite excluir temas publicados; a exclusão remove as opções e os votos associados. Prazos já cumpridos ficam fixos, e a data da cerimônia pode ser corrigida depois da revelação. As alterações são gravadas no Supabase e entram em vigor sem novo deploy.

Na aba **Resultados**, os convidados podem simular a revelação com os temas atuais e votos fictícios. A apuração oficial e a data da cerimônia aparecem quando chega o horário da revelação. A simulação administrativa fica disponível no painel desbloqueado.

Em **Fotos iniciais**, Robert pode atribuir uma imagem a cada convidado até que ele escolha a própria foto ou passe a usar as iniciais. Na página **Convidados**, cada pessoa pode alterar o próprio nome de exibição e a própria foto. As listas de indicados e vencedores exibem o nome atualizado, e as senhas dos convites continuam valendo. O tutorial aparece uma vez por conta e pode ser reaberto com **Ver tutorial**.

Em **Convidados**, o botão **Dar tapa** permite tocar quantas vezes quiser nos perfis dos amigos. Cada cartão mostra o total confirmado. A aba envia até 20 tapas por lote, com pelo menos três segundos entre envios. O banco soma os totais por perfil e guarda apenas o identificador temporário do lote para evitar duplicações em caso de falha.

Na home, cada tema tem reações com emoji e comentários expansíveis (só aparecem lá, não nos resultados), e um **tema do dia** é destacado de forma determinística. Em **Duelos**, qualquer convidado cria uma disputa entre dois lados, terminando no dia do resultado ou em uma data escolhida (de hoje até 31/12/2026). A página atualiza os votos a cada 5 segundos e, se ninguém criar um duelo no dia, o banco gera um automaticamente. Os duelos aparecem no fim dos resultados. O **Queridômetro** repete o modelo do BBB: um emoji por amigo por dia, com histórico e a lista de quem deu cada emoji. Em **Convidados**, além do tapa há dedo do meio, beijo, chute e abraço, todos anônimos.

### Apresentação dos resultados

No dia da revelação, **Resultados** abre uma apresentação em tela cheia, pensada para projeção, com cenas em sequência (abertura, números da noite, Ranking da casa, Convidados mais votados, temas, Queridômetro, Ações da casa, duelos e encerramento), contadores crescentes, fogos, confete e efeitos sonoros. O botão **Pular** só habilita depois do Ranking da casa e dos Convidados mais votados; depois disso, quem já assistiu pode ir direto aos resultados. Atalhos: Espaço pausa, → e ← trocam de cena (após liberar), F tela cheia, M muda o som. Quem prefere menos movimento recebe uma versão simplificada.

O Queridômetro ocupa cinco cenas:
- os totais dos 8 emojis;
- a corrida dos corações dia a dia;
- o pódio dos mais amados e o saldo "mais amado × mais odiado";
- um prêmio por emoji, com efeito próprio para cada um;
- o quadro completo.

As **Ações da casa** mostram:
- os totais de tapas, dedos do meio, beijos, chutes e abraços;
- quem mais recebeu cada ação;
- a foto mais curtida;
- o ranking dos mais visados.

Esses dados vêm da RPC `awards_cinema_social` (migração `202612310001_cinema_social.sql`), sempre agregados e anônimos.

Depois da revelação, a página de entrada ganha o botão **Assistir à apresentação**, que abre `/apresentacao` sem login. A apresentação pública mostra os mesmos dados, fotos e música da versão dos convidados, vindos da RPC `awards_public_cinema` (migração `202612310002_public_cinema.sql`). Antes da revelação, essa página volta para a entrada, e fotos e música continuam exigindo login. A página não é indexada por buscadores.

Antes do dia, só o Robert vê a apresentação, em **Organização → Simulação** (com os temas atuais e votos fictícios; há um "Modo ensaio" para liberar o pular). A apresentação tem música de fundo em loop, num volume baixo e constante, ligada direto à saída de som: os efeitos tocam por cima sem abaixar nem interromper a música. Os efeitos sonoros são sintetizados no navegador, sem sons crescentes. O mp3 fica em `media/musica-cerimonia.mp3` e é servido por `/awards/resultados/musica` apenas para quem tem sessão válida. Sem o arquivo, a apresentação roda normalmente, só que sem música. A apresentação se adapta ao celular em pé.

Para um ambiente Supabase novo, crie no Storage o bucket privado `awards-avatars`, limitado a `image/webp` e 1 MB por objeto. A aplicação aceita JPG, PNG e WebP de até 3 MB e grava a versão quadrada em WebP pelo servidor.

## MCP do Supabase no Codex

Use o mesmo `project_ref` do passo 2.

```bash
pnpm mcp:supabase SEU_PROJECT_REF
codex mcp list
```

Autorize o projeto no navegador. Se o fluxo OAuth ainda estiver pendente, rode `codex mcp login supabase` e reabra a sessão do Codex. O comando registra o MCP em modo de leitura e limita o acesso ao projeto informado. A CLI do Supabase aplica as migrações. [MCP do Supabase](https://supabase.com/docs/guides/ai-tools/mcp) · [MCP no Codex](https://developers.openai.com/codex/mcp)

## Publicação na Vercel

1. Na pasta do projeto, rode `pnpm dlx vercel link`. Faça login no navegador e vincule a pasta a um projeto Vercel com o preset **Next.js** e **Node.js 24**.
2. Em **Settings → Environment Variables**, cadastre as quatro variáveis de `.env.local` para **Production**, com os mesmos valores usados ao gerar os convites. Para o limite de tentativas por IP, mantenha a exposição automática das variáveis de sistema da Vercel habilitada.
3. Rode `pnpm dlx vercel --prod`. Verifique o endereço de produção em uma janela anônima, usando uma senha de teste ou sua própria senha, e compartilhe o link de produção com os convidados.

A página de entrada está disponível no link de produção. A senha individual libera o conteúdo da premiação. [Deploy Next.js na Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs) · [Variáveis na Vercel](https://vercel.com/docs/environment-variables)

Para publicar os tapas, aplique primeiro a migração do banco. No Firewall da Vercel, limite `POST /awards/convidados/tapas` a 400 requisições por minuto por IP, com janela fixa e resposta `429`. Confira o volume de requisições e respostas `429` no Firewall após a publicação. [Rate limiting na Vercel](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

## Verificação local

Use `pnpm typecheck` e `pnpm build`. Para subir um banco Supabase local com Docker, use `pnpm dlx supabase start`. A CLI aplica a migração ao iniciar um banco novo. Use `pnpm dlx supabase status` para consultar a URL e a chave do ambiente local.

<details>
<summary>Arte do troféu</summary>

O arquivo `public/trofeu.webp` foi gerado com o ImageGen integrado. O prompt usado foi o seguinte.

> Use case: product-mockup. Asset type: full-bleed background for the desktop entry page of a private awards ceremony. Wide landscape 3:2 composition. Premium cinematic studio photograph of one original tall slender cast-gold trophy, its sculpture is an elegant twist of metal curving up into a simple recognizable four-point star, sheer sculptural silhouettes on a small dark polished pedestal. Place the entire trophy in the RIGHT third of the image, with the star tip roughly 17 percent from the top and visible full pedestal around 81 percent from top. A softly lit black stage with dusty warm gold spotlight and subtle film grain around the trophy only, subtle reflections close to the pedestal, naturally fades to near-black. Entire LEFT HALF a deep warm charcoal black smooth shadow with very little detail to hold text later. Premium independent awards gala, sophisticated art direction, true photo-real detailed metal, black and antique champagne gold only, strong chiaroscuro. No people, text, letters, logos, typography, extra objects, or watermarks.

</details>
