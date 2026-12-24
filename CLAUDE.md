# VIDA MARÍTIMA: regras permanentes

## O jogo
- Simulador de pesca em Angola.
- Só se pesca com **redes de cerco** e **redes artesanais**.
- **Proibido** em todo o jogo: cana, anzol, linha e arrasto.

## Técnica
- Babylon.js por CDN oficial, a correr no Chrome do telemóvel.
- Sem Unity, sem build, sem npm.
- Publicação: GitHub Pages, branch `main`, pasta raiz. Usar sempre caminhos relativos.
- Mais tarde será empacotado em APK com Capacitor.
- Código limpo e modular: cada ficheiro com uma responsabilidade.
- Sem erros na consola.

## Fases
- Desenvolvimento por fases, uma de cada vez, sempre jogável no Chrome.
- Não adiantar trabalho de fases futuras.
- **Fase 1 (feita):** mar, porto de Luanda, lancha, condução, câmara, HUD, mini-mapa, abastecimento, ecrã inteiro.
- **Fase 2 (atual, só o que for pedido):** feito: zonas de pesca, captura e porão. Por fazer, só com pedido: rede em 3D, mercado e tripulação.

## Visual
- Maquetes oficiais em `docs/maquetes/` (ler o `README.md` de lá antes de fazer qualquer ecrã).
- São o esqueleto do jogo: seguir esse visual, ou mais realista. Não inventar outro estilo.
- Objetivo: simulador 3D realista.
- Fase atual da carreira: Mestre artesanal, com as maquetes da Praia e das Peixeiras. O Mercado é da fase Capitão, para mais tarde.

## A arte (barco artesanal), como é na realidade
- Toda pintada, por dentro e por fora, incluindo o painel do motor. Nada de madeira crua à vista.
- Três partes com divisões: **popa** (motor, combustível, sacos de areia para dar peso, pouco peixe), **meio** (rede) e **proa** (poste, assento do mestre, espaço para peixe).
- A rede fica deitada e amontoada no meio. Nunca pendurada.
- O guincho fica na lateral direita, sobre um estrado de madeiras só dele, com o tambor comprido no sentido frente-trás.
- Sem cabine.

## Ficheiros
- `js/main.js`: arranque, céu e luz, câmara, ciclo do jogo
- `js/menu.js`: menu de abertura (Jogar, Como jogar, Opções); imagem em `assets/`
- `js/settings.js`: som e vibração, guardados no telemóvel
- `js/ocean.js`: ondas (GPU para desenhar, `heightAt` para flutuar)
- `js/arte.js`: modelo 3D da arte
- `js/beach.js`: praia, base e destino do jogador
- `js/boat.js`: condução, combustível, flutuação, colisões
- `js/port.js`: cais, contentores, grua, cidade
- `js/controls.js`: botões táteis e teclado
- `js/hud.js`: velocidade, combustível, dinheiro, avisos, ecrã inteiro
- `js/minimap.js`: mini-mapa (áreas do porto e da praia, destino Praia)
- `js/impact.js`: som, vibração e abanão da câmara ao bater
- `js/zones.js`: zonas de pesca, boias e marcadores 🐟
- `js/fishing.js`: pescar, progresso, captura, espera por zona
- `js/refuel.js`: abastecer na praia ou no cais (250 Kz por litro)

Unidades: metros, segundos, m/s. Rumo 0 = norte (+z), a crescer para a direita (+x = leste, terra).
