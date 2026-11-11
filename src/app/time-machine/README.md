# Máquina do Tempo (`/time-machine`)

Console interativo de viagem no tempo com estética retrofuturista anos 80 combinada com instrumentos de latão steampunk, displays de sete/quatorze segmentos e falhas catastróficas sorteadas.

## Como rodar

No diretório raiz do projeto (`next-tools`):

```bash
pnpm dev
```

Acesse `http://localhost:3000/time-machine`.

## Como forçar cada final pela URL

Para testar ou demonstrar qualquer um dos finais sem depender do sorteio, adicione o parâmetro `?final=` na URL:

| Final | Parâmetro em Português | Alias em Inglês |
| :--- | :--- | :--- |
| **1. Trinca de vidro** | `/time-machine?final=trinca` | `/time-machine?final=cracks` |
| **2. Explosão da interface** | `/time-machine?final=explosao` | `/time-machine?final=explosion` |
| **3. Buraco negro** | `/time-machine?final=buraconegro` | `/time-machine?final=blackhole` |
| **4. Paradoxo (dupla instância)** | `/time-machine?final=paradoxo` | `/time-machine?final=paradox` |
| **5. Rebobinamento** | `/time-machine?final=rebobinar` | `/time-machine?final=rewind` |
| **6. Derretimento** | `/time-machine?final=derretimento` | `/time-machine?final=melt` |
| **7. Segredo 1955** | `/time-machine?final=1955` | `/time-machine?final=almost1955` |

## Datas Especiais (Easter Eggs)

- **Data e hora iguais ao presente**: bloqueia o engajamento com a mensagem *"Você já está aqui. Economize plutônio."*
- **05/11/1955**: ativa o aviso *"Essa data parece estranhamente familiar."* e destrava o 7º final exclusivo (`almost1955`).
- **21/10/2015**: exibe *"Ainda sem skates voadores. Desculpe."*
- **01/01/2000**: exibe *"Bug do Milênio detectado."* e inverte os rótulos de AM/PM.
- **31/12/1999 (23:59)**: exibe *"Festa como se fosse 1999."*
- **Ano acima de 3000**: exibe *"Garantia não cobre futuros pós-apocalípticos."*
- **29 de fevereiro em ano não bissexto**: autocorrige para 28 de fevereiro e acende o alerta de correção em LED.

## Como adicionar um novo final

1. Abra `machine/endings.ts` e adicione o novo identificador no tipo `EndingId`.
2. Registre o objeto de configuração em `ENDINGS` com `title`, `durationMs` e uma tupla de 3 frases de humor seco em `messages`.
3. Inclua o ID em `STANDARD_ENDING_IDS` (para entrar no sorteio normal) e em `URL_ALIAS_MAP` (para permitir teste via `?final=...`).
4. Crie o componente visual em `effects/MeuNovoFinal.tsx` respeitando a prop `reducedMotion: boolean`.
5. Renderize o efeito correspondente dentro de `TimeMachine.tsx` quando `state.phase === "FAILURE" && state.activeEnding === "meuNovoId"`.

## Decisões de Arquitetura

- **Isolamento de Escopo**: todas as variáveis de cor e estilos residem em `styles/tokens.module.css` e `styles/machine.module.css`, sem alterar `globals.css` ou `tailwind.config.ts`.
- **Máquina de Estados Determinística**: implementada com `useReducer` e tipos estritos em `machine/state.ts` (`READY` → `ARMED` → `CHARGING` → `CRITICAL` → `FAILURE` → `AFTERMATH`), governada por um único escalar `energy` (`0..1`).
- **Áudio Sintetizado Zero-Fetch**: `hooks/useAudio.ts` utiliza exclusivamente a Web Audio API (osciladores, filtros biquad e buffers de ruído) para cliques mecânicos, chaves, alavanca, zumbido contínuo proporcional a `energy` e efeitos de falha.
- **Acessibilidade e Movimento Reduzido**: `hooks/useReducedMotion.ts` respeita `prefers-reduced-motion: reduce`, oferece aviso de fotossensibilidade na primeira visita e permite alternância manual no cabeçalho do gabinete.

## Licenças de Fontes de Terceiros

- **DSEG7 Classic Bold & DSEG14 Classic Bold** (`public/time-machine/fonts/`): desenvolvidas por Keshikan, distribuídas sob a licença **SIL Open Font License 1.1 (OFL-1.1)**.
- **Orbitron, Share Tech Mono, Special Elite, Cinzel**: carregadas via `next/font/google`, distribuídas sob a **SIL Open Font License 1.1 (OFL-1.1)**.
