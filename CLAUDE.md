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
- Três partes com divisões: **popa** (a mais apertada), **meio** (rede) e **proa**. A borda é mais alta do que os bidões.
- **Proa:** o piso é só na ponta, do pico até logo atrás do poste. O poste é fixo em cima dele, não o atravessa. O banco do mestre é uma tábua larga atravessada, à frente do poste, sem madeiras à vista por baixo. Entre o fim do piso e a divisão do meio fica o espaço fundo e aberto do peixe.
- **Popa:** piso curto, do motor um pouco para a frente, onde se senta quem leva o motor. O resto fica aberto, para estar de pé e ver os bidões e os sacos de areia no fundo.
- **Painel de popa:** tem um corte quadrado ao meio, uma espécie de caixa, onde o motor encaixa. O topo do motor fica à altura da borda, não acima.
- **Poste:** o fio da frente parte do pico da proa. Os outros dois prendem no piso da proa, um de cada lado, perto do poste.
- **Rede no meio:** é uma **rede de cerco**. Enche o espaço todo, de divisão a divisão, dobrada em camadas em ziguezague. Nunca enrolada num novelo nem pendurada. Tem três partes: linha das boias (em cima), malha (no meio) e linha do chumbo (em baixo). Arrumada, as boias ficam de um lado e o chumbo do outro. O que entra primeiro na água fica por cima.
- **Argolas e retenida:** cada argola de metal pende da linha do chumbo, a parte de baixo da rede, por um fio curto. Nunca soltas em cima da rede. A retenida (cabo verde de fecho) vai enfiada por dentro de todas, de uma ponta à outra. As suas pontas ligam às espias que vão, pelo passa-cabos, ao cabrestante do guincho. Puxada, junta as argolas e fecha a rede por baixo, como o cordão de um saco.
- **Saco:** malha mais apertada e forte, na ponta da rede junto à proa, ao lado do espaço do peixe.
- **Pontas da rede:** juntam-se em cabrestos e ligam, por manilhas e destorcedores, a espias curtas. A da frente fica segura pelo guincho e a de trás na divisão da popa.
- **Uso do guincho (para quando se fizer o lançamento e a alagem):** quase nunca enrola a rede toda. Segura a ponta antes de lançar, trava e controla a saída das espias, puxa a retenida para fechar a rede e puxa os cabos na volta, com 3 a 5 voltas no cabrestante. A tripulação arruma a rede no meio.
- O **guincho** fica na proa, na lateral direita, no sentido frente-trás, sobre madeiras azuis, sem pernas, assentes na divisão da proa e no piso da proa. Não entra no meio, que é só da rede.
- Os pisos da proa e da popa são do mesmo azul do barco.
- O guincho é uma máquina: tambor em forma de caixa arredondada (como o depósito de um gerador, mais pequeno), cabrestante, tanque de gasóleo, bateria e escape que deita fumo quando trabalha. Gira sozinho, controlado pelo guincheiro.
- O depósito do gasóleo é vermelho, em caixa arredondada como o de um gerador, mais pequeno. O tambor é de metal.
- **Caixa dos cabos:** no piso da proa, do lado esquerdo. Grande, azul, aberta em cima e cheia, de parede a parede, de cabo verde enrolado. As espias e a retenida são do mesmo cabo verde. O cabo sai por uma guia de metal no rebordo, com o caminho livre.
- **Passa-cabos:** rolos de metal em cima da borda direita, no enfiamento do cabrestante, para a retenida não roçar no casco. O rolo de cabo ao pé do guincho é compacto e fica numa prateleira azul, sem tocar na rede nem na borda.
- Motor fora de borda com hélice branca, que gira em andamento.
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
