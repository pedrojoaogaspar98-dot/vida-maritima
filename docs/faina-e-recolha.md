# Faina e recolha: o segundo módulo do utilizador

Texto do utilizador, guardado tal como veio. Faz-se por lotes, só com pedido. Onde choca com o `CLAUDE.md`, vale o `CLAUDE.md`:

- **Cabo da boia:** sempre 10 braças (22 m), dito pelo utilizador depois do módulo. O exemplo de 28 m não conta.
- **Largada:** por bombordo, junto à popa, encostada ao poste ao pé da borracha (S3).
- **Argolas:** 39, da rede modelo (abaixo). O exemplo de 100 não conta.
- **Cubas (S7):** são as extremidades (cabeças) da rede, não os barcos da luz. A chegada delas marca o fim do cabo da safa, dito pelo utilizador.

Lotes: A. pegar a boia, S6 (feito); B. rede modelo, saída da rede e contagem, S3 e S4 (feito); C1. cubas e artinida, S7 e S8 (feito); C2. alar à mão, S9 (feito). A dureza do fundo (S2 e S8) foi o lote 3 de `mecanica-maritima.md` (feito).

```text
MÓDULO: FAINA E RECOLHA DA REDE DE RAPA (CERCO ARTESANAL, ANGOLA)
Sequência operacional obrigatória de 9 etapas. Não saltar etapas, não usar lógica industrial.

=== PAPÉIS E HARDWARE ===

- Mestre de rapa: decide a safa, a ordem de arrear, a direção da volta e o fecho.
- Boia de largada ("safa"): marcador com cabo longo/rabicho (L_boia). Largar a boia é reversível e não obriga a arrear a rede.
- Batente / poste na porta junto à "borracha" (popa): bloqueio físico que impede a rede de correr para o motor/hélice.
- Arguleiro: conta as argolas durante o arrear para estimar comprimento e ritmo de saída da rede.
- Homem da popa: recupera manualmente a boia/cabo no retorno e transfere para o guincho.
- Guincho: traciona primeiro o cabo da boia até às "cubas" e, em seguida, os dois cabos da "artinida" (retenida/fecho).
- Tripulação (marinheiros): executa o alar manual final assim que as argolas sobem.

=== MÁQUINA DE ESTADOS (9 PASSOS) ===

S1_SAFAR: soltar a boia de largada. Estado reversível: pode recolher a boia e abortar com a rede seca, custando apenas tempo.
S2_ORDEM_ARREAR: decisão condicional do mestre para iniciar o lanço. Último ponto de aborto sem molhar o pano.
S3_SAIDA_POPA: saída contínua da rede pela popa, contida pelo poste junto à "borracha", fora da zona do motor/hélice (2–5 m).
S4_CONTAGEM_ARGULEIRO: contagem contínua de argolas durante o arrear, em paralelo com S3. Sujeita a erro por mar e visibilidade.
S5_MANOBRA_RETORNO: volta em direção à boia ("safa"), compensando corrente e vento.
S6_PEGAR_BOIA_GUINCHO: pega manual da boia/cabo na popa pelo homem da popa e encaixe do cabo no guincho.
S7_PUXAR_CUBAS: tração no guincho do cabo da boia até chegarem as "cubas". Cubas a bordo = troca de cabo.
S8_ARTINIDA_GUINCHO: tração no guincho nos dois cabos da "artinida" para fechar a bolsa e recolher o cerco.
S9_ALAR_MANUAL: as argolas sobem e a tripulação ala a rede manualmente. Consome resistência e moral.

Transições válidas, só estas:
S1 -> S2 -> S3 (+S4 em paralelo) -> S5 -> S6 -> S7 -> S8 -> S9
Proibido: S7 -> S9 (sem artinida não há bolsa fechada); S3 -> S6 sem retorno à boia; qualquer salto de etapa.

=== FALHAS E VERIFICAÇÕES ===

Risco de hélice (S3):
risco = base 2–6% por lanço
  × 0,2 se o batente/poste estiver a conter a rede (×1,0 sem poste)
  × 2,0–3,0 se houver guinada brusca
  × 0,5 com tensão correta junto à borracha (×1,8 sem tensão)
Sem poste + guinada + sem tensão = 15–30% de enrolar no hélice.

Desvio de fecho (S4 + deriva):
precisão do arguleiro 0,85–0,99 conforme mar/visibilidade (noite e mar grosso baixam).
erro_comprimento = |argolas reais − argolas contadas| × distância entre argolas
desvio_fecho = erro_comprimento + erro de deriva quando a deriva supera a folga do cabo da safa.

Falha de transferência na popa (S6):
probabilidade conforme mar, destreza do homem da popa e velocidade de aproximação.
Falha = cabo escorrega, perda de tensão, atraso de 1–4 min antes das cubas.
Cada minuto de atraso em S6/S7 = +3–6% de fuga por baixo. Falha recuperável: tentar a pega outra vez.

Fadiga no alar manual (S9):
fadiga = volume real do cardume / (nº de marinheiros × resistência atual) × fator rede molhada (peso efetivo ×1,5–2,5).
Resistência e moral descem com a fadiga. Resistência abaixo de 25: ritmo de alar cai, moral cai, fuga tardia sobe.
Cardume grande com tripulação curta = exaustão mesmo com cerco perfeito.

Falhas fatais: hélice enrolada em S3; forçar a artinida em S8 com a rede engatada no fundo.
Falhas recuperáveis: erro de contagem do arguleiro, falha de pega em S6, atraso nas cubas. Custam peixe e tempo, não acabam o lanço.

=== EXEMPLO DE EXECUÇÃO COM FALHA RECUPERÁVEL ===
S1: boia largada, L_boia=28 m, deriva lida: corrente 0,7 kn para sul.
S2: mestre confirma, sonda marca bem, arrear pela esquerda.
S3: rede sai pela popa encostada ao poste/borracha, tensão correta.
S4: mar picado, arguleiro conta 92 argolas, eram 100.
S5: retorno compensando a corrente, mas fica 12 m curto em relação à boia.
S6: homem da popa falha a primeira pega, perde tensão, atraso de 2 min (+6–12% fuga). Segunda pega, encaixa no guincho.
S7: guincho puxa o cabo da boia até às cubas.
S8: guincho nos dois cabos da artinida, bolsa fecha a 96%.
S9: argolas sobem, 8 marinheiros alam à mão, resistência 78 -> 54. Peixe a bordo: 68% do cercado.
```

## Rede modelo, ligada aos 9 passos

```text
REDE DE RAPA MODELO LIGADA AOS 9 PASSOS DA FAINA

Rede modelo: 334 m de comprimento, 26 m de altura, área de pano ~8.700 m²,
39 argolas espaçadas de 4 braças (8,8 m), ~17 cabos de área (2,29 argolas
e ~19,7 m por cabo de área), raio máximo de cerco 53 m,
fator de arrasto 1,0 (rede de referência).

S1_SAFAR: nada da rede entra. Só boia + cabo longo/rabicho. Os 334 m ficam
secos a bordo. Reversível.

S2_ORDEM_ARREAR: a decisão do mestre usa a altura de 26 m contra a
profundidade do cardume (ideal 10–22 m) e contra o fundo: fundo a 26 m
ou menos = chumbos tocam/arrastam, risco de engate conforme dureza.

S3_SAIDA_POPA: saem os 334 m de pano pela popa, contidos pelo poste junto
à borracha. Arrasto fator 1,0. O ritmo de saída define o tempo da volta.

S4_CONTAGEM_ARGULEIRO: o arguleiro conta até 39 argolas, uma a cada 8,8 m
de rede saída. Tolerância de erro ±2 argolas (±17,6 m). Erro acima da
tolerância = desvio de fecho: aumenta fuga do cardume e tempo de artinida.

S5_MANOBRA_RETORNO: volta à boia compensando corrente/vento. Raio do cerco
nunca acima de 53 m (334 ÷ 2π): círculo maior deixa abertura por falta
de rede, mesmo com manobra perfeita.

S6_PEGAR_BOIA_GUINCHO: homem da popa pega a boia à mão e encaixa o cabo
no guincho. Ainda sem carga da rede. Falha aqui atrasa S7–S9 e aumenta
a fuga por baixo.

S7_PUXAR_CUBAS: guincho puxa o cabo da boia até às cubas, carga base ×1,0.

S8_ARTINIDA_GUINCHO: guincho nos dois cabos da artinida, carga ×1,25.
É aqui que as 39 argolas são juntas para fechar a bolsa por baixo.
Forçar com rede engatada no fundo = rasgo grande.

S9_ALAR_MANUAL: argolas sobem, tripulação ala à mão. Trabalho base =
39 unidades (1,0 por argola), multiplicado por volume de peixe e rede
molhada (×1,5–2,5), dividido pelo número de marinheiros. Consome
resistência e moral; cardume grande com tripulação curta = exaustão.

Resumo de onde cada número manda: 26 m decide se vale a pena arrear;
39 argolas mandam em S4 e S9; 334 m mandam no raio de S5;
×1,25 manda no esforço do guincho em S8.
```

## Cubas e artinida, ditas depois

```text
S7_PUXAR_CUBAS: guincho puxa o cabo da safa até chegarem as cubas
(extremidades/cabeças da rede), carga base ×1,0. A chegada das cubas
marca o fim do cabo da safa.

S8_ARTINIDA_GUINCHO: a partir das cubas, guincho passa para os dois
cabos da artinida, carga ×1,25, juntando as 39 argolas para fechar
a bolsa. Se houve torção ou perda de tensão na transferência em S6,
as cubas chegam torcidas e a tração da artinida fica desigual:
fecho mais lento, mais fuga.
```
