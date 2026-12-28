# Faina e recolha: o segundo módulo do utilizador

Texto do utilizador, guardado tal como veio. Faz-se por lotes, só com pedido. Onde choca com o `CLAUDE.md`, vale o `CLAUDE.md`:

- **Cabo da boia:** sempre 10 braças (18,5 m), dito pelo utilizador depois do módulo. O exemplo de 28 m não conta.
- **Largada:** por bombordo. Falta o utilizador dizer se é junto à popa, encostada ao poste (S3).
- **Argolas:** 24 no jogo; o exemplo fala em 100. Falta confirmar.
- **Cubas (S7):** falta o utilizador dizer se são os barcos da luz ou uma parte da rede.

Lotes: A. pegar a boia, S6 (feito); B. saída da rede e contagem, S3 e S4; C. cubas, artinida e alar à mão, S7 a S9.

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
