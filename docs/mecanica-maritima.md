# Mecânica marítima: o módulo do utilizador

Texto do utilizador, guardado tal como veio. Faz-se por lotes, só com pedido. Onde choca com o `CLAUDE.md`, vale o `CLAUDE.md`:

- **Largada:** por bombordo, nunca pela popa (confirmado pelo utilizador, que ainda quer ajustes mais à frente).
- **Tripulação:** 11 a 16 homens na arte, conforme a contratação. A rede é a rede modelo, com 334 m (ver `faina-e-recolha.md`).
- **Sonda:** não fala.

Lotes: 1. vento, corrente, cabo da boia e erro de fecho (feito); 2. fundura, altura da rede e fuga por baixo (feito; o pano afunda mais depressa do que na realidade, porque o lanço também é encurtado); 3. dureza do fundo, rasgo e engate (feito); 4. fecho a 95% e alar à mão (feito); por fazer: cabo no hélice e captura de 75 a 90%.

```text
MÓDULO: MECÂNICA MARÍTIMA — MESTRE DE RAPA (CERCO ARTESANAL, ANGOLA)
Modo: realista duro. Usar sempre faixas operacionais, nunca números fixos isolados.

=== ESTADOS (eventos independentes) ===

1. SAFA
Safa é largar apenas a boia de marcação. Não é arrear a rede.
- A rede fica toda a bordo, seca.
- A boia liga-se à extremidade inicial da cabeça da rede por cabo longo/rabicho (L_boia), com folga de deriva e margem de segurança. A boia NÃO fica colada à ponta da rede.
- A boia deriva com corrente + 0,3 × vento: é assim que o mestre lê direção e força da corrente, enquanto observa a sonda.
- A safa é reversível: recolher a boia e abortar sem molhar o pano, sem desgaste, sem perder peixe. Custa apenas tempo.
- Só depois da safa o jogador decide: recolher a boia, ou confirmar e arrear.

2. ARREAR
- Largada contínua do pano pela popa, a partir da ponta inicial marcada pela boia.
- Cabeça e cabo de chumbos saem em par, retenida livre.
- Estiva em monte/camadas contínuas a bordo, sem colunas industriais.
- Depende de velocidade da embarcação, vento, corrente e apoio/ancoragem da ponta inicial.
- Rápido demais: tensão rasga o pano. Devagar demais: a abertura fica aberta e o cardume sai.
- Fim: pontas encontram-se, círculo fechado à superfície, fundo ainda aberto.

3. FECHO_RECOLHA
- Tração manual ou mecânica da retenida, que passa pelas argolas do cabo de chumbos, para fechar a bolsa por baixo.
- PUXADA só com bolsa >= 95% fechada. Puxar antes = peixe escapa por baixo, captura cai a pique.
- Manual: mais lento, depende da tripulação. Mecânica: mais rápida, mas força demais em rede presa/rasgada aumenta o rasgo.

Transições proibidas: SAFA -> FECHO_RECOLHA; ARREAR -> PUXADA sem fechar a bolsa.

=== VARIÁVEIS E FAIXAS ===

Profundidade z:
- 0–12 m: raso crítico, alto risco de engate/rasgo se fundo duro
- 12–35 m: faixa ideal, sardinha/carapau
- 35–50 m: limite operacional, exige rede alta e afundamento rápido
- 50+ m: fora de alcance, perda do cardume/exaustão

Cabo da boia L_boia:
- 5–15 m: curto, pouca folga, boia puxa a ponta inicial
- 15–35 m: padrão
- 35–60+ m: longo, mais segurança, mais "barriga", maior erro de fecho em corrente forte

Dureza do fundo (lida na sonda): 0=lodo, 1=areia, 2=misto, 3=pedra
Raio do cerco R_cerco: escalado pelo tamanho do cardume (×1,5–2,5) e limitado por comprimento_rede/(2π). Rede curta não fecha círculo grande: sobra abertura = fuga.
Zona de exclusão da popa D_popa: 2–5 m. Manobra brusca com retenida solta dentro desta zona = risco de enrolar no hélice, motor para, fecho atrasa.

Perfis:
- Leve: rede 150–250 m, altura 15–25 m, L_boia 5–20 m, afundamento 4–7 m/min, tripulação 4–6, z confortável 8–25 m
- Padrão: rede 250–400 m, altura 25–40 m, L_boia 15–35 m, afundamento 6–10 m/min, tripulação 6–10, z confortável 12–35 m
- Pesada: rede 400–600 m, altura 40–60 m, L_boia 25–60 m, afundamento 8–14 m/min, tripulação 10–16, z confortável 20–50 m

=== FÓRMULAS CALIBRADAS (realista duro, não suavizar) ===

Cobertura vertical:
valido se altura_rede >= profundidade_cardume + margem_fundo (margem 1–4 m)
defice = (profundidade_cardume + margem_fundo) - altura_rede

Fuga por baixo:
- defice <= 0 m: 5–10%
- defice 1–5 m: 15–30%
- defice 5–10 m: 35–55%
- defice > 10 m: 60–85%
- cada minuto extra a fechar a retenida além do ideal: +3 a +6%, teto 90%

Erro de fecho por deriva:
erro_fecho = α × corrente_m_min × (tempo_volta_min + k × L_boia)
- α = 0,15–0,30 conforme apoio/ancoragem da ponta inicial
- k = 0,008–0,012 calmo/experiente; 0,015–0,020 padrão; 0,025–0,035 corrente forte/cabo com barriga
- corrente: 0,5 kn ≈ 15 m/min; 1 kn ≈ 31 m/min; 2 kn ≈ 62 m/min
- erro < 5% do perímetro: fecho limpo; 5–15%: fuga pela abertura; > 15%: pontas não se encontram

Risco de rasgo/engate por cerco, por distância chumbos–fundo (dist = z - altura_rede):
- dist > 4 m: lodo/areia 1–3%, misto 2–5%, pedra 3–8%
- dist 2–4 m: lodo/areia 3–6%, misto 8–15%, pedra 15–25%
- dist 0–2 m: lodo/areia 5–10%, misto 20–35%, pedra 40–60%
- dist <= 0 m (arrasta): lodo/areia 10–20%, misto 45–65%, pedra 75–95% engate
Multiplicadores: rede já rasgada ×1,5; arrear rápido demais ×1,3–2,0; forçar retenida com rede presa = rasgo grande garantido.

Captura final = cardume cercado − fuga pela abertura − fuga por baixo − fuga durante o fecho.
Cerco bem feito em condições boas: captura 75–90%. Cada erro tira uma fatia clara; nenhum erro sozinho zera tudo, exceto engate em pedra e puxar com a bolsa aberta.

=== CASOS DE BORDA ===
- Safa em corrente forte + L_boia longo: deriva lida bem, mas erro de fecho grande, cerco fica aberto.
- z raso + fundo duro + rede alta: chumbos arrastam, engate, rasgo grande ou rede presa.
- z 35–50 m + afundamento lento: cardume sai por baixo antes de a bolsa fechar.
- Cardume mais fundo que o pano: fuga por baixo mesmo com cerco perfeito à superfície.
- Manobra brusca com retenida solta: enrola no hélice, fecho parado.
- Abortar depois da safa nunca é falha: rede seca, só se perdeu tempo e combustível.
```
