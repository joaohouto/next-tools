# tools

Coleção de ferramentas úteis para o dia a dia — direto no navegador, sem instalação e com foco em privacidade.

🌐 **Acesse online:** [tools.joaocouto.com](https://tools.joaocouto.com)

---

## Destaques

- **Privacidade em primeiro lugar** — a grande maioria das ferramentas processa arquivos 100% localmente no navegador (PDF, OCR, edição de imagem, remoção de fundo com IA, extração de quadros de vídeo com FFmpeg WASM, análise forense, etc.), sem enviar seus arquivos para servidores externos.
- **Command Menu global** — navegue rapidamente entre todas as ferramentas com `Ctrl + K` (`⌘ + K` no macOS), com busca tolerante a acentos e ordenação automática pelas ferramentas que você mais usa.
- **Tema claro, escuro e automático** — alternância rápida via menu ou atalhos de teclado.
- **PWA** — instalável como aplicativo no desktop e no celular.

---

## Ferramentas

### Documentos & PDF

| Ferramenta | Rota | Descrição |
| --- | --- | --- |
| **PDF** | `/pdf` | Mescle, divida, organize páginas, remova páginas em branco, comprima e converta PDFs em imagens sem upload. |
| **OCR** | `/ocr` | Extraia texto de imagens utilizando reconhecimento óptico de caracteres (Tesseract.js). |
| **ABNT** | `/abnt` | Formate referências bibliográficas e citações nas normas ABNT NBR 6023 e NBR 10520, com busca automática de metadados. |
| **Redação** | `/essay` | Gere folhas de redação personalizadas prontas para impressão. |
| **Caligrafia** | `/calligraphy` | Crie folhas de exercício de caligrafia com pauta guia para impressão. |
| **Pautas** | `/line-sheet` | Gere folhas pautadas com espaçamento e margens configuráveis. |

### Imagem & Design

| Ferramenta | Rota | Descrição |
| --- | --- | --- |
| **Imagens** | `/image` | Comprima, converta, redimensione, extraia paletas de cores, remova fundo com IA local, remova cores específicas e vetorize imagens para SVG. |
| **Mosaico** | `/mosaic` | Monte mosaicos e colagens de fotos com layouts e proporções configuráveis e baixe em alta resolução. |
| **Quadros** | `/frames` | Extraia quadros de vídeos pela timeline (FFmpeg WASM), recorte, adicione legendas e exporte em PDF ou imagem única. |
| **Ícone** | `/icon` | Crie e exporte ícones personalizados para apps, projetos e apresentações. |
| **Texto Circular** | `/circular-text` | Gere textos em formato circular com fontes do Google Fonts e exporte em SVG vetorial. |
| **QRCode** | `/qrcode` | Gere QR Codes (texto, URL, Wi-Fi, Pix, com imagem central opcional) e leia códigos existentes. |
| **Webcam** | `/webcam` | Visualize e capture fotos e vídeos diretamente pela webcam. |

### Texto, Código & Segurança

| Ferramenta | Rota | Descrição |
| --- | --- | --- |
| **Senha** | `/password` | Gere senhas fortes e aleatórias com controle de comprimento e conjunto de caracteres. |
| **Diferença** | `/diff` | Compare dois textos e visualize as diferenças linha a linha. |
| **Regex** | `/regex` | Teste e construa expressões regulares em tempo real com presets e guia rápido (*cheatsheet*). |
| **Forense** | `/forensic` | Analise hashes, metadados EXIF, ELA (*Error Level Analysis*), estrutura de PDF/Office/ZIP, corrupção, *zip bombs* e compare arquivos. |
| **Emoji** | `/emoji` | Encontre e copie emojis rapidamente por nome ou categoria. |

### Produtividade & Comunicação

| Ferramenta | Rota | Descrição |
| --- | --- | --- |
| **Pomodoro** | `/pomodoro` | Temporizador Pomodoro para sessões de foco e pausas organizadas. |
| **Teleprompter** | `/teleprompter` | Leia scripts com rolagem automática e controle de velocidade. |
| **ZapLink** | `/zaplink` | Abra conversas no WhatsApp sem precisar salvar o número na agenda. |

### Sensores, Mapas & Outros

| Ferramenta | Rota | Descrição |
| --- | --- | --- |
| **Coordenadas** | `/coordinates` | Localize, converta sistemas de coordenadas, calcule distâncias, busque endereços e compartilhe pontos em um mapa interativo. |
| **Nível** | `/level` | Meça inclinação de superfícies usando os sensores do dispositivo. |
| **Máquina do Tempo** | `/time-machine` | Painel de controle interativo para programar viagens no tempo — completo e nada confiável. |

---

## Atalhos de teclado

| Atalho | Ação |
| --- | --- |
| `Ctrl + K` / `⌘ + K` | Abrir o menu de comandos (fora da página inicial) |
| `Ctrl + Shift + L` | Alternar entre tema claro e escuro |
| `Ctrl + Shift + S` | Usar o tema do dispositivo |

---

## Tecnologias

- **Framework:** [Next.js 15](https://nextjs.org/) (App Router), [React 19](https://react.dev/) e [TypeScript](https://www.typescriptlang.org/)
- **UI & Estilo:** [Tailwind CSS](https://tailwindcss.com/), [Radix UI](https://www.radix-ui.com/), [Phosphor Icons](https://phosphoricons.com/), [cmdk](https://cmdk.paco.me/) e [Motion](https://motion.dev/)
- **Processamento no navegador:**
  - `pdf-lib` e `pdfjs-dist` (manipulação e renderização de PDFs)
  - `@ffmpeg/ffmpeg` (processamento de vídeo em WebAssembly)
  - `@imgly/background-removal` (remoção de fundo com IA no cliente)
  - `tesseract.js` (OCR)
  - `konva` / `react-konva`, `potrace`, `opentype.js`, `html-to-image` (edição gráfica e vetorização)
  - `exifr` (leitura de metadados EXIF)
  - `qrcode.react` e `@zxing/browser` (geração e leitura de QR Codes)
  - `leaflet` / `react-leaflet` (mapas interativos)

> **Nota:** O arquivo `next.config.ts` define os cabeçalhos `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Embedder-Policy: credentialless` para habilitar recursos como `SharedArrayBuffer` necessários para módulos WebAssembly (ex.: FFmpeg).

---

## Como rodar localmente

### Pré-requisitos

- [Node.js](https://nodejs.org/) 20+
- [pnpm](https://pnpm.io/) (recomendado)

### Instalação

```bash
# Clone o repositório
git clone https://github.com/joaohouto/next-tools.git
cd next-tools

# Instale as dependências
pnpm install

# Configure as variáveis de ambiente
cp .env.example .env.local
```

Edite `.env.local` se necessário:

```env
NEXT_PUBLIC_HOST=http://localhost:3000/
```

Inicie o servidor de desenvolvimento:

```bash
pnpm dev
```

Acesse [http://localhost:3000](http://localhost:3000) no navegador.

### Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `pnpm dev` | Inicia o servidor de desenvolvimento |
| `pnpm build` | Gera o build de produção |
| `pnpm start` | Inicia o servidor em modo produção |
| `pnpm lint` | Executa o linter do Next.js |

---

## Estrutura do projeto

```text
src/
├── app/            # Páginas (cada ferramenta em sua rota) e rotas de API (/api/*)
├── components/     # Componentes reutilizáveis, UI base (Radix/shadcn) e Command Menu
├── config/         # Lista e categorização das ferramentas (page-list.tsx)
├── hooks/          # Hooks customizados (histórico de uso, detecção mobile, etc.)
└── lib/            # Utilitários compartilhados (busca sem acentos, helpers)
```
