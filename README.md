# Imobiliária dos Amigos

Jogo de tabuleiro imobiliário para jogar online com os amigos, cada um no seu celular ou computador. Sem login: cada jogador digita o nome e escolhe a cor do seu pino.

## Como jogar
1. Uma pessoa abre o site, escolhe nome e pino e clica em **Criar sala nova**.
2. Ela manda o link da sala (ou o código de 4 letras) para a turma.
3. Quando todos entrarem, quem criou a sala clica em **Começar partida**.

Cada jogador começa com **R$ 2.558.000**.

## Regras da casa já implementadas
- Dinheiro dos reveses do Sorte ou Revés vai para o acumulado do **Feriado**.
- Saída da Prisão: Habeas Corpus; cantar a soma certa (paga R$ 50 mil de propina); tirar dupla; ou, após 3 rodadas preso, pagar R$ 50 mil.
- Quem está preso não recebe aluguel, não negocia e não participa de leilão.
- Hipoteca: qualquer propriedade sem casas pode ser hipotecada no Banco pela metade do preço (sem aluguel enquanto hipotecada); para quitar paga-se 55%.

- Casas: precisa ter pelo menos 2 ruas do grupo e estar parado em uma rua do grupo; com 2 ruas são 2 construções por turno, com 3 ruas são 3; 4 casas e depois hotel.
- Cartas especiais no Sorte ou Revés: Habeas Corpus (sai da Prisão sem pagar) e Compra Livre (compra qualquer propriedade do Banco na sua vez), além de aniversário, avance até o Início, volte 3 casas e vá para a Prisão.
- Avisos animados de 5 segundos aparecem para todos quando alguém cai numa propriedade, tira Sorte ou Revés, vai preso etc.
- Negociação: clique numa propriedade com dono, faça uma oferta; o jogo pausa por até 120 s. Fechado o acordo, abre um leilão de 10 s (reinicia a cada lance, mínimo de R$ 10 mil a mais).

- Venda de casas ao Banco pela metade do preço; reconstruir só na rodada seguinte.
- Dono pode leiloar a própria propriedade (toda venda vai a leilão).
- Empréstimos só entre jogadores, sem limite; se o credor desistir, o devedor passa a pagar ao Banco.
- Desistência: vender tudo a um adversário pelo valor do tabuleiro ou ao Banco pela hipoteca (metade).
- Quem está com saldo negativo não passa a vez até acertar as contas ou desistir.
- Chat entre os jogadores e caixa de eventos ao lado do tabuleiro.

## Rodar no computador
```
npm install
npm start
```
Abra http://localhost:3000

## Publicar grátis no Render
1. Entre em https://render.com com a sua conta do GitHub.
2. Clique em **New > Blueprint** e escolha este repositório. O arquivo `render.yaml` já configura tudo.
3. Clique em **Apply**. Em alguns minutos o site fica no ar num endereço `https://….onrender.com`.

No plano grátis o servidor "dorme" depois de 15 minutos sem ninguém jogando e leva cerca de 1 minuto para acordar. As salas ficam na memória do servidor, então uma partida se perde se o servidor reiniciar.
