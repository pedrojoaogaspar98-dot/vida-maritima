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
- **Fase 2 (atual, só o que for pedido):** feito: preparação, procura, lançamento, cerco, alagem e transbordo para o dourado. Por fazer, só com pedido: mercado.
- **Contratação (feita):** antes da preparação escolhe-se a tripulação da arte. Mestre 1 e guincho 1, fixos; motor 1 a 2; argolas 1 a 2; rede, tralha e safa 6 a 8; proa, boia e vigia de hélice 1 a 2. Total de 11 a 16, nunca abaixo de 11. Os 4 do dourado não se contratam.
  - **Ecrã:** mostra o total, o tempo de alagem e os 40% dos marinheiros antes de confirmar.
  - **Contas:** 40% fixos da venda para os marinheiros (arte, dourado e cubas), seja qual for o número. Repartem-se por dentro, sem se mostrar pessoa a pessoa nem grupo a grupo.
    - Desses 40%, 20% são dos oficiais (mestre, contramestre e arguleiros). Desse valor, 35% é do mestre: **é só isto que entra na conta do jogador** (2,8% da venda). O resto não se mostra.
  - **Efeitos** (o mínimo é o jogo normal; valores em `js/roster.js`): mais gente na rede ala e arruma mais depressa e perde menos peixe se rasgar; o segundo nas argolas dá fecho mais rápido, com metade das voltas cruzadas; o segundo no motor responde 40% mais depressa no regime e nas curvas a bombordo; o segundo na proa corta para metade o risco nas boias e na ponta de caça e dá mais folga à hélice.
- **Preparação da arte (feita):** o jogo começa com a arte parada, amarrada à boia, e os materiais desarrumados. Há seis estações: rede, argolas, artinida e cabos arrumam-se (toque no material e depois no sítio certo); borracha e poste verificam-se (um toque). Só se avança com as seis prontas, e a fase acaba aí.
- **Saída e procura do peixe (feita):** com tudo pronto, SAIR PARA O MAR larga a boia. O cardume está escondido, longe da partida, e muda de sítio em cada saída. Encontra-se pelos sinais do mar, nunca por marcador direto no peixe nem no mini-mapa:
  - **Sinais verdadeiros:** aves baixas a mergulhar, água a ferver e, de perto, mancha escura com brilhos. Quanto mais perto, mais fortes.
  - **Sinais enganadores:** bandos altos, às voltas, sem peixe por baixo. Confirma-se chegando perto.
  - **Mestre e sonda:** o mestre comenta o que se vê e só manda virar ao pé do cardume. A sonda (maquete 10) só apanha o que está quase por baixo.
  - **Susto:** passar por cima a mais de 6 nós faz o cardume fugir para outro sítio, e a procura continua.
  - **Fim:** arte quase parada ao lado do cardume, com ele a bombordo, pronta a largar a rede.
- **Lançamento e cerco (feito):** ARREIA! larga a boia de ponta laranja, a rede sai por bombordo e a arte dá a volta ao cardume.
  - **Sentido:** sempre para **bombordo**, contra os ponteiros do relógio visto de cima, com o cardume dentro. Nunca para boreste.
  - **Condução:** a arte segue o arco sozinha; ◀ aperta a curva, ▶ abre. Velocidade certa: 4 a 7 nós.
  - **Rede:** 200 m. Asas e corpo de malha aberta, saco de malha apertada, emendas verticais reforçadas, barriga e nunca parede rígida. Cada argola cai com o seu troço de chumbo.
  - **Fecho duplo:** primeiro o perímetro, junto à boia; depois o fundo, a puxar as duas pontas do cabo de fechar. Só uma fecha torto.
  - **Falhas:** corrente, ponta de caça e empacho na amurada, no cabo, nas argolas e no guincho. Raras no princípio, mais frequentes depois. Sempre com aviso e tempo para SAFAR. No fim, o resumo diz o que correu mal e porquê.
  - **Fim:** fundo fechado e peixe a saltar dentro. Segue-se a alagem.
- **Alagem e acoplamento ao dourado (feito):** começa com o fundo fechado e acaba com a rede arrumada e a arte de volta à procura.
  - **Alagem:** ALAR recolhe a rede, desarrumada, até o peixe ficar todo no saco, encostado a bombordo. O peso faz a arte adernar.
  - **Empacho na alagem:** pano dobrado ou peixe a mais. Sinal: o monte cresce torto. Safar: parar de alar e rearrumar em camadas.
  - **Dourado:** vem pela popa e encosta por bombordo. A espia é provisória e removível, nunca costura fixa: segura o saco entre os cascos, e a arte endireita-se.
  - **Transbordo:** com o salabardo, 2 caixas de cada vez, da cova para o dourado. Sem peixe, o dourado não encosta.
  - **Convés:** arruma-se ao mesmo tempo, por ordem: boias e pano, argolas, cabos, atritos.
  - **Fim:** solta-se a espia, o dourado volta à beira com o peixe e mete-se o saco dentro. O peixe do contador é o que está no dourado, em caixas.
- **Peixe e caixas (feito):** uma caixa são 20 kg, o dourado leva 135 e cada lanço dá 10 a 45, menos as perdas. Cheio, o resto solta-se vivo. O peixe principal é carapau, sardinha, caxuxu ou pescada; corvina, garoupa, choco e peixes grandes são raros. Espécies e preços em `js/fish.js`.
- **Venda na praia (feita):** com o dourado na beira e a arte livre, 💰 VENDER abre o ecrã do gerente, que é quem vende e recolhe os valores. A arte e o cardume esperam. Podem juntar-se vários lanços antes de vender; o peixe não perde valor.
  - **Compradores:** peixaria de fresco (paga bem, leva pouco), empresários nacional e estrangeiro (nem sempre vêm, só querem peixe de valor), carros do fresco (levam muito, um pouco abaixo da peixaria de fresco) e peixaria de seca (paga menos, única a querer o carapau pequenino).
  - **Procura:** muda por espécie em cada chegada do dourado e faz o preço, sempre dentro do intervalo da espécie.
  - **Ao quilo:** choco (à volta de 7.000 Kz/kg) e peixe grande negoceiam-se. Pedir demais faz o comprador desistir; há só dois interessados.
  - **Na beira (feito):** a venda vê-se da areia: gerente com o caderno, os compradores que vieram e o carro do fresco. Ao fechar as contas, cinco homens passam as caixas de mão em mão, da popa para o monte na areia, e o peixe do dourado baixa. PASSAR salta a descarga.
- **Contas (feitas):** depois da venda, um ecrã simples com duas linhas: a venda do peixe e a parte de mestre, que é o que entra na conta do jogador.
  - **Por fazer, só com pedido:** mesa do direito do mestre, 15%. O utilizador ainda vai definir o que sai antes e depois de que despesas.
- **Calendário (feito):** trabalha-se de segunda a sábado; o domingo é folga e passa à frente. Cada manhã abre o cartão do dia e a contratação. Na segunda a arte prepara-se outra vez; nos outros dias sai logo da boia. O dia acaba nas contas ou, com a arte amarrada à boia, em 🌙 TERMINAR O DIA.
  - **Renda da lobá:** 15.000 Kz por mês (4 semanas), paga na segunda de manhã. Se o dinheiro não chegar, o resto fica em dívida para a segunda seguinte.
- **Lobá (feita):** casa arrendada na praia, aberta para o mar, com quintal murado onde cabe uma rede grande. Guarda motores, bidões, salva-vidas, gerador, sonda e mangueiras.
  - **Segunda de manhã:** depois da contratação, toca-se em cada material e os homens levam-no aos pares para os barcos. Só com tudo levado se passa à preparação da arte.
  - **Sábado:** ao terminar o dia, o mesmo ao contrário: tudo volta para a lobá. Nunca nos outros dias.
- **Avarias e conserto (feito):** não há dia fixo. Rede rasgada ou guincho avariado consertam-se no quintal da lobá assim que se chega (arte amarrada à boia ou contas fechadas), para se poder voltar ao mar. Até lá não se larga a rede. Mantém-se CONSERTAR premido; o guincho custa 5.000 Kz de peças.
  - **Castigo:** às vezes alguém falta ao conserto. Fica em terra nesse dia e nos 2 seguintes, fora da contratação e das contas, sem percentagem. Não perde a semana seguinte. Nunca se fica abaixo dos 11.
- **Cubas (feitas):** duas, com 2 homens cada uma: um à ginga e outro nas luzes. São barquinhos sem motor, com um gerador e as luzes dele. Entram nos 40% como os outros, sem conta separada, e não se contratam.
  - **No mar:** vão a reboque da arte, uma atrás da outra, até ao cardume. Ao ARREIA! soltam-se, vão à ginga e acendem a luz em cima do peixe. Com o cerco fechado apagam, saem por cima das boias e voltam à ginga para a popa da arte, onde se prendem outra vez no fim da alagem.
- **Endereços de teste:** o botão PESCAR e as zonas antigas só existem com `?navegar` no endereço, para experiências. `?sair` começa com a arte já preparada, na boia.

## Visual
- Maquetes oficiais em `docs/maquetes/` (ler o `README.md` de lá antes de fazer qualquer ecrã).
- São o esqueleto do jogo: seguir esse visual, ou mais realista. Não inventar outro estilo.
- Objetivo: simulador 3D realista.
- Fase atual da carreira: Mestre artesanal, com as maquetes da Praia e das Peixeiras. O Mercado é da fase Capitão, para mais tarde.

## A arte (barco artesanal), como é na realidade
- **Barco novo:** todo pintado, por dentro e por fora, incluindo o painel do motor. Nada de madeira crua, tinta lascada ou gasta, mesmo que as fotografias reais mostrem barcos antigos assim.
- **Cor:** turquesa por fora e por dentro, com borda, bancos e faixas num turquesa mais escuro, fundo vermelho e o nome em branco.
- **Borda:** larga e plana, para a tripulação ficar de pé.
- **Forma do casco (igual nos dois barcos):** curto e alto, nunca comprido e baixo como uma barcaça (a arte tem 8,7 m de borda). A linha da borda é uma curva contínua por pontos, igual dos dois lados. Da popa (0%) à ponta da proa (100%), com a altura do casco a meio, da quilha à borda, como 100: 0% → 102, 25% → 100, 50% → 100, 70% → 104 (começa a subir), 85% → 114, 95% → 124, 100% → 128. O convés e a divisão da proa sobem com ela. **Salto da proa (nos dois barcos):** aos 70%, onde a borracha acaba, a borda dá um salto de cerca do dobro da grossura dela, numa rampa curta, e daí segue a subir até à ponta. A roda de proa acaba num topo direito, a apontar para a frente. Referência final da arte de lado: imagem do utilizador, não reinterpretar. A proa é inclinada para a frente, nunca uma parede vertical. A popa é curta e ligeiramente inclinada. O fundo tem curva e sobe para a proa.
- **Cores da rede:** preta e bordô, com uma faixa verde junto às boias. Boias amarelas, grandes e ovais. O monte é mole e irregular.
- **Amarração (feita):** a arte tem uma boia só sua, presa ao fundo, sempre no mesmo lugar, ao largo e longe da beira. Amarra-se a ela pela proa em vez de deitar âncora: não tem âncora grande. Ao sair larga-a, a boia fica lá com o cabo, e ao voltar amarra outra vez. A arte nunca encalha nem vem à beira vender: isso é só do dourado.
- **Borda de trabalho:** é a de **bombordo** (lado esquerdo, a olhar para a proa), do centro para a proa, na zona baixa da borda, antes do princípio da elevação da proa. Nunca perto da popa nem do motor. Da popa para a proa: primeiro a pistola, um troço livre de borda, depois o varão, outro troço livre e só então a caixa dos cabos. Nunca colados uns aos outros. O modelo está feito; o uso fica para o lançamento, só com pedido.
  - **Mangueira da borda:** grossa, cortada, preta, lisa e arredondada, pregada por cima da madeira, só em bombordo. Começa na popa e acaba aos 70% do comprimento, onde a proa começa a subir: não continua pela parte subida. Estibordo fica de madeira, com uma régua escura por cima da borda. **Função:** a rede desliza por cima sem se danificar nem prender em farpas ou pregos, e o chumbo e as argolas não cortam a madeira.
  - **Pneus de defesa:** só a estibordo. Nunca em bombordo, porque tapam a borda de trabalho.
  - **Vistos de lado:** pistola, varão e caixa dos cabos têm de se distinguir acima da borda, com distância entre eles.
  - **Pistola:** peça de metal pequena, estreita e baixa, em U invertido, encaixada na borda. **Função:** guia da artinida, que passa por dentro dela para não saltar da borda, entrar sempre na direção certa para o guincho ou a caixa e não cortar a madeira.
  - **Varão:** pauzinho vertical, curto e fino, espetado na borda, à frente da pistola. **Função:** na preparação, as argolas ficam enfiadas e empilhadas nele, por ordem. No lançamento saem uma a uma, e na recolha voltam a enfiar-se ali.
  - **Por preparar:** a pistola está sem cabo e o varão vazio. **Preparada:** a artinida passa pela pistola e as argolas estão empilhadas no varão.
- Três partes com divisões: **popa** (a mais apertada), **meio** (rede; a maior, zona principal de trabalho) e **proa** (reduzida, mais alta do que as outras). A borda é mais alta do que os bidões.
- **Proa:** é um estrado elevado, visivelmente mais alto do que o meio, onde o mestre se senta. O piso é só na ponta, do pico até logo atrás do poste. O poste é fixo em cima dele, não o atravessa. O banco do mestre é uma tábua larga atravessada, à frente do poste, sem madeiras à vista por baixo. Entre o fim do piso e a divisão do meio fica o espaço fundo e aberto do peixe.
- **Popa:** piso curto, do motor um pouco para a frente, onde se senta quem leva o motor. O resto fica aberto, para estar de pé ao meio, com os bidões dos lados.
- **Combustível:** 6 bidões de 60 litros (360 L, o máximo do contador) atrás, encostados ao lado do motor, três de cada lado. Uma mangueira entra dentro de um deles, a bombordo para não passar nas pernas de quem leva o motor, e liga direto ao motor: é daí que ele puxa o combustível.
- **Sacos de areia (igual nos dois barcos):** só dois, sempre dentro da popa, um de cada lado. Nunca no meio nem na proa.
- **Painel de popa:** tem um corte quadrado ao meio, uma espécie de caixa, onde o motor encaixa. O topo do motor fica à altura da borda, não acima.
- **Poste:** o fio da frente prende numa argola no meio da proa, logo atrás da ponta. Os outros dois prendem no piso da proa, um de cada lado, perto do poste. Segura-se só por estes cabos: não há poste branco de apoio na popa.
- **Rede no meio:** é uma **rede de cerco**. Fica do lado da popa, dobrada em camadas em ziguezague. Não ocupa o meio todo: o monte fica abaixo da borda e, até à divisão da proa, há cerca de 1 m de zona de trabalho livre. Nunca enrolada num novelo nem pendurada. Tem três partes: linha das boias (em cima), malha (no meio) e linha do chumbo (em baixo). Arrumada, o chumbo e as argolas ficam virados para **bombordo** e as boias para estibordo. O que entra primeiro na água fica por cima.
- **Escala da rede:** cerca de **200 metros** de comprimento e **24 argolas** (vinte e tal), espaçadas de 8 a 10 metros. É rede grande, não de mão: precisa do guincho a motor para fechar o fundo e para alar. No barco vai toda dobrada, por isso só se vê o monte, com as boias, o chumbo e as argolas pousadas em cima. No lançamento, usar estas medidas.
- **Argolas:** cada argola de metal é presa à rede, na linha do chumbo, por um cabo verde de **duas braças** (cerca de 3,7 m), mais fino do que a artinida. **Por preparar, as argolas estão fora da artinida:** ficam pousadas soltas em cima do monte, mas nunca desligadas da rede. Preparadas, vão todas para o varão e nenhuma fica em cima da rede. A folga dos cabos fica largada ao acaso por cima do monte, estendida e a cair entre as dobras, umas por cima das outras, nunca colhida em voltas arrumadas. No fecho, a artinida junta as argolas e esses cabos puxam o fundo da rede para o centro.
- **Retenida (o utilizador também lhe chama artinida):** é um cabo verde só, separado da rede.
  - **Arte preparada:** o cabo fica enrolado na caixa e a ponta, com a manilha, corre por dentro da borda e passa pela pistola. Ainda não está enfiada nas argolas, nem ligada à rede ou ao guincho.
  - **Lançamento (só quando for pedido):** é então que se passa por dentro de todas as argolas e se liga ao guincho. Caminho: caixa → argolas → manilha e destorcedor → espia → passa-cabos → cabrestante. Puxada, junta as argolas e fecha a rede por baixo, como o cordão de um saco.
  - Nunca com molhos deste cabo em cima da rede.
- **Saco:** malha mais apertada e forte, na ponta da rede do lado da proa, junto à zona de trabalho.
- **Pontas da rede:** juntam-se em cabrestos e ligam, por manilhas e destorcedores, a cabos curtos cor de corda, para não se confundirem com a retenida, a espia e os cabos das argolas, que são verdes. A da frente fica segura pelo guincho e a de trás na divisão da popa.
- **Uso do guincho (para quando se fizer o lançamento e a alagem):** quase nunca enrola a rede toda. Segura a ponta antes de lançar, trava e controla a saída das espias, puxa a retenida para fechar a rede e puxa os cabos na volta, com 3 a 5 voltas no cabrestante. A tripulação arruma a rede no meio.
- O **guincho** fica na proa, na lateral direita, no sentido frente-trás, sobre madeiras azuis, sem pernas, assentes na divisão da proa e no piso da proa. Não entra no meio, que é só da rede.
- Os pisos da proa e da popa são do mesmo turquesa do barco.
- O guincho é uma máquina: tambor em forma de caixa arredondada (como o depósito de um gerador, mais pequeno), cabrestante, tanque de gasóleo, bateria e escape que deita fumo quando trabalha. Gira sozinho, controlado pelo guincheiro.
- O depósito do gasóleo é vermelho, em caixa arredondada como o de um gerador, mais pequeno. O tambor é de metal.
- **Caixa dos cabos:** no piso da proa, do lado esquerdo, ao pé da base do poste principal, separada da pistola e do varão. Grande, azul, aberta em cima e cheia, de parede a parede, com a retenida enrolada e organizada. Tem no rebordo uma guia de metal, por onde o cabo corre no lançamento. Serve só para arrumar o cabo enquanto as argolas não estão na água: cheia com a embarcação parada, vazia ou quase com a rede largada, e volta a encher quando um tripulante arruma o cabo.
- **Passa-cabos:** rolos de metal em cima da borda direita, no enfiamento do cabrestante, para a espia não roçar no casco. Com a embarcação parada, ele e o cabrestante estão sem cabo.
- **Motor (igual nos dois barcos):** fora de borda de 40 cavalos, ao centro da popa. Tampa grande, arredondada e azul-escura, com faixa vermelha e o 40 branco dos dois lados, entrada de ar atrás, veio estreito, placa por cima do hélice, hélice branco de 3 pás e ponta afiada por baixo. **Sem marca** (nomes registados).
- **Governo:** é com a cana do leme, comprida e virada para a frente, que se governa. O motor vira inteiro com ela.
- Sem cabine.

## O dourado (barco de transporte do peixe)
- Igual à arte, um pouco menor (0,9), com a mesma pintura. Sem guincho, poste, banco do mestre, rede nem caixa dos cabos.
- Só tem a divisão da **popa**. Daí até à proa o interior é aberto e livre: é onde vai o peixe.
- **Proa:** um piso em cima, na ponta, mais curto do que o da arte. Tem o mesmo salto da borda que a arte, mas sem a borracha da mangueira.
- **Âncora:** só o dourado tem âncora grande, em cima do piso da proa, já atada ao seu cabo, que é comprido para dar folga e fica às voltas no piso.
- **Meio:** um banco atravessado, de borda a borda, com um pé ao centro, e um segundo banco mais à proa.
- **Lado direito:** uma tábua larga e comprida encostada à borda, pousada nos dois bancos e no piso da proa.
- **Popa:** mais curta do que a da arte (cerca de 1,4 m), com os bidões juntos ao motor.
- Ripas ao comprido por dentro do casco. O peixe fica em monte a partir do meio, entre os bancos: cresce com as caixas em altura e para os lados, a popa e a proa. 17 caixas cobrem o fundo ao meio, 45 chegam perto do banco, 135 enchem o interior, sempre abaixo da borda.
- Leva o motor atrás, 6 bidões encostados ao lado dele com a mangueira ligada, e os 2 sacos de areia na popa.
- Leva umas 4 pessoas. É o principal meio de levar o peixe até à venda.
- **Encalhe para a venda:** entra de marcha-atrás. Fica com a **popa quase na areia e a proa a flutuar, virada para o mar**, tão perto que dá para tirar o peixe sem as pessoas se molharem demais. Mexe-se com as ondas. O motor fica levantado, com a cana dobrada para cima, para a hélice não bater no fundo.
- **Cabo da popa:** grosso e comprido. Na popa há dois cabeços de madeira bem curtos, um de cada lado, onde ele é amarrado às voltas. Os dois juntam-se num só, que vai até ao poste fincado na beira. É ele que segura o barco contra as ondas durante a venda, ora esticado, ora com folga. Não há corda nenhuma da proa para a beira.
- **Fim das vendas (por fazer, só com pedido):** o cabo é puxado, enrolado e arrumado no lado direito da popa, que fica livre para isso.
- Enquanto está seguro, o peixe é descarregado em caixas para as peixeiras que o compram na praia.
- Feito: o modelo, na beira e seguro pelo cabo, e a viagem até à arte para receber o peixe (sozinho, com o lancheiro). A descarga e a venda também estão feitas. Por fazer, só com pedido: conduzi-lo.

## A tripulação: quem conduz cada barco
- **Mestre (arte):** vai à proa, no seu banco. Acompanha a sonda e as outras informações, decide o rumo e dá a direção. Não leva o motor.
- **Contramestre (arte):** vai atrás, na popa, com a mão na cana do leme. Acelera e vira o motor, seguindo a direção que o mestre manda. Vai sentado na ponta do piso da popa, sempre a estibordo, virado para a frente, com a mão esquerda na cana e a direita na perna. Tem os joelhos dobrados e os pés firmes na abertura entre os bidões, numa tábua a meia altura. Nunca com os pés em cima dos bidões. Essa abertura fica livre: sem bidões, sacos nem peixe.
- **Lancheiro (dourado):** é ele que conduz o dourado, nunca o contramestre nem o mestre. A conduzir vai na mesma pose do contramestre: sempre a estibordo, com a mão na cana e os pés na abertura. Na venda, com o motor levantado, senta-se na divisão da popa, virado para a areia, sem tapar o lado direito.
- Na realidade vão 1 ou 2 contramestres e 1 ou 2 lancheiros. Quando vão dois rendem-se, um na ida e o outro na volta, e o de folga descansa ao lado ou noutro lugar.
- **Dourado, 4 pessoas:** o lancheiro, 2 no salabardo e 1 com a pá. Os três trabalham de pé, no meio do peixe.
  - **A levantar da cova:** puxam os dois juntos no cabo do salabardo, porque o arco pesa.
  - **No despejo:** só um vira o aro no monte; o outro segura o cabo.
  - **Pá:** entre despejos, espalha o cocuruto que o salabardo deixou.
- **Convés da arte (contratados):** trabalham quando o jogador manda; de folga, sentam-se.
  - **Rede (6 a 8):** um de pé na zona de trabalho, do lado das boias; os outros em cima do monte ou nas bordas da arte.
  - **Argolas (1 a 2):** na zona de trabalho, a bombordo, do lado do chumbo e das argolas.
  - **Guincheiro (1):** no espaço aberto da proa, ao lado do guincho, com as mãos nas alavancas.
  - **Proa e vigia (1 a 2):** o primeiro na ponta da proa; o segundo na divisão da popa, de olho na hélice.
  - **Motor (1 a 2):** o contramestre com a cana; o segundo descansa ao lado, a bombordo.
- **No jogo, agora:** 11 a 16 pessoas na arte, conforme a contratação, e 4 no dourado. Os efeitos vêm do número de pessoas; a condução é sempre do jogador.
- Roupa das fotografias reais: impermeáveis laranja ou azuis, botas e gorros.

## O ambiente
- Mar cinzento-azulado e claro, céu pálido com neblina.
- Atrás da praia há falésia. A cidade fica só junto ao porto.

## Ficheiros
- `js/main.js`: arranque, céu e luz, câmara, ciclo do jogo
- `js/menu.js`: menu de abertura (Jogar, Como jogar, Opções); imagem em `assets/`
- `js/settings.js`: som e vibração, guardados no telemóvel
- `js/ocean.js`: ondas (GPU para desenhar, `heightAt` para flutuar)
- `js/arte.js`: modelo 3D da arte
- `js/roster.js`: tripulação contratada: postos, intervalos, efeitos na faina e divisão das contas
- `js/hiring.js`: ecrã de contratação
- `js/gear.js`: materiais que se preparam, do desarrumado ao pronto (rede, argolas, artinida, cabos, borracha, poste)
- `js/prep.js`: fase da preparação: estações, lista, câmara à volta da arte e bloqueio
- `js/search.js`: fase da saída e da procura: sinais, palavras do mestre, susto do cardume e posição final
- `js/shoal.js`: cardume escondido e fundura do mar
- `js/gulls.js`: bandos de aves, o do cardume e os que enganam
- `js/boil.js`: água a ferver e mancha do cardume (desenhada em `ocean.js`)
- `js/sonar.js`: ecrã da sonda
- `js/launch.js`: fase do lançamento e do cerco: etapas, arco, fecho, câmara e resumo do lanço
- `js/seine.js`: rede na água: cortina, boias, argolas, boia de ponta e cabos (criada logo a seguir ao mar)
- `js/mishaps.js`: falhas e empachos: quando acontecem, avisos, como se safam e o que custam
- `js/plan.js`: plano do lanço visto de cima, corrente e velocidade
- `js/leaps.js`: peixe a saltar dentro do cerco
- `js/haul.js`: fase da alagem: recolha, espia, transbordo e arrumação do convés
- `js/fish.js`: espécies, preços, o que vem em cada lanço e as caixas que estão no dourado
- `js/market.js`: procura do dia, compradores, preços e regateio
- `js/sale.js`: ecrã da venda, com o gerente
- `js/yard.js`: a beira durante a venda: gente, carro do fresco, caixas e descarga em cadeia
- `js/accounts.js`: ecrã das contas da faina
- `js/calendar.js`: dias, semanas e renda da lobá
- `js/week.js`: o dia de trabalho: cartão da manhã, contratação e fim do dia
- `js/loba.js`: a lobá em 3D: casa, quintal, material e os pares que o levam
- `js/store.js`: ecrã de levar e guardar o material
- `js/faults.js`: o que está por consertar
- `js/repair.js`: ecrã do conserto e castigo de quem falta
- `js/mending.js`: o quintal em dia de conserto: rede aberta com o rombo, guincho no cavalete e homens
- `js/catch.js`: peixe na cova e molde do peixe
- `js/salabardo.js`: os três homens de pé no dourado, o salabardo e a pá
- `js/pile.js`: monte de peixe no interior do dourado, que cresce com as caixas
- `js/hold.js`: botões que se mantêm premidos
- `js/order.js`: frase curta da tripulação no ecrã
- `js/cuba.js`: modelo 3D da cuba: casco, gerador, luzes, ginga e os dois homens
- `js/tow.js`: o caminho das cubas: reboque, luz no cardume, saída do cerco e volta
- `js/dourado.js`: modelo 3D do dourado, na beira, seguro pelo cabo da popa, e a viagem até à arte (usa peças de `arte.js`)
- `js/mooring.js`: boia de amarração da arte: largar, voltar a amarrar e ponto de partida do jogador
- `js/ropes.js`: cabos que se mexem (folga, peso e malha)
- `js/crew.js`: pessoas: as sentadas nos seus postos (mestre, contramestre e lancheiro) e o molde de quem trabalha de pé
- `js/deckhands.js`: gente do convés da arte: onde está cada homem e o gesto de cada tarefa
- `js/puppets.js`: funde muita gente numa só malha com ossos, para pesar pouco
- `js/beach.js`: praia, falésia e destino do jogador
- `js/boat.js`: condução, combustível, flutuação, colisões
- `js/port.js`: cais, contentores, grua, cidade
- `js/controls.js`: botões táteis e teclado
- `js/hud.js`: velocidade, combustível, dinheiro, avisos, ecrã inteiro
- `js/minimap.js`: mini-mapa (áreas do porto e da praia, destino Praia)
- `js/impact.js`: som, vibração e abanão da câmara ao bater
- `js/zones.js`: zonas de pesca antigas, boias e marcadores 🐟 (só com `?navegar`)
- `js/fishing.js`: pesca antiga por zona (só com `?navegar`)
- `js/refuel.js`: abastecer na praia ou no cais (250 Kz por litro)

Unidades: metros, segundos, m/s. Rumo 0 = norte (+z), a crescer para a direita (+x = leste, terra).
