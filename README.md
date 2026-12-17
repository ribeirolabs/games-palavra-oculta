# Palavra Oculta

Jogo da forca com cartas de poder, para jogar em família ou com amigos em volta da TV. Na sua vez, cada jogador pede letras, chuta a palavra para ganhar mais pontos e usa cartas para bloquear, roubar e se defender.

> O projeto está no começo: por enquanto só a configuração está pronta.

## Como vai funcionar

Um host controla a partida e digita cada letra, chute e carta. O jogo tem dois modos:

- **Com TV:** o host usa o painel no notebook, e a TV mostra o jogo em outra aba do mesmo navegador.
- **Uma tela só:** tudo acontece no notebook, com os controles do host abaixo do jogo.

Não há servidor. A partida fica salva no navegador, e as duas abas se atualizam sozinhas.

## Tecnologias

| Para quê            | O quê                        |
| ------------------- | ---------------------------- |
| Interface           | React e TypeScript           |
| Build               | Vite                         |
| Estilo              | Tailwind e Tailwind Variants |
| Dados e sincronia   | Dexie (IndexedDB)            |
| Testes das regras   | Vitest                       |
| Componentes à parte | Storybook                    |

## Como rodar

Você precisa do Node 22.13 ou mais novo e do [pnpm](https://pnpm.io/pt/installation).

```bash
pnpm install
pnpm dev
```

## Comandos

| Comando          | O que faz                                      |
| ---------------- | ---------------------------------------------- |
| `pnpm dev`       | Abre o jogo em modo de desenvolvimento         |
| `pnpm storybook` | Abre os componentes separados, na porta 6006   |
| `pnpm test`      | Roda os testes do motor do jogo e fica de olho |
| `pnpm test:run`  | Roda os testes uma vez                         |
| `pnpm typecheck` | Confere os tipos                               |
| `pnpm lint`      | Procura problemas no código                    |
| `pnpm format`    | Formata os arquivos                            |
| `pnpm build`     | Gera a versão final em `dist`                  |

## Documentação

- [`docs/scope`](docs/scope/README.md): as regras do jogo e o que entra na primeira versão (em inglês).
- [`docs/design`](docs/design/README.md): as telas e animações aprovadas (em inglês).
- [`AGENTS.md`](AGENTS.md): como o projeto funciona e como os agentes de IA trabalham nele.

## Decisões

- **Regras separadas das telas.** O motor do jogo vai ficar em `src/engine`, em funções puras que recebem o estado e devolvem o próximo. O ESLint não deixa essa pasta importar React nem Dexie.
- **Testes só no motor, por enquanto.** Os componentes são conferidos à mão no Storybook, sem testes de React.
- **Dois TypeScripts.** O `tsc` é o TypeScript 7, que é mais rápido. O 6 continua instalado para ferramentas que ainda dependem dele, como o ESLint.
- **Idioma.** Os textos do jogo são em português do Brasil. Código, documentação técnica e commits são em inglês.
