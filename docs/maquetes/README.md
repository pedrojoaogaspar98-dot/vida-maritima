# Maquetes oficiais

São o esqueleto do jogo: o visual e o percurso dos ecrãs seguem estas imagens.
Estilo escolhido pelo utilizador (2026-12-29): **3D estilizado, semi-realista**. Medidas, barcos, rede e manobras são reais; pessoas, praia, cidade e peixe têm formas limpas e cores mais vivas. Nunca desenho animado.

| Ficheiro | Ecrã | O que mostra |
|---|---|---|
| `01-menu.webp` | Menu | Jogar, Como jogar, Opções |
| `02-criar-perfil.webp` | Criar o perfil | Nome do jogador, nome da embarcação, Continuar, Voltar |
| `03-carreira.webp` | A tua carreira | 1 Mestre da Embarcação (desbloqueado), 2 Capitão, 3 Proprietário, 4 Império Marítimo |
| `04-porto.webp` | Porto | Dinheiro, combustível em %, peixe 0/50 kg, Sair para o mar, Mercado, Reparar, Tripulação |
| `05-boa-pescaria.webp` | Boa pescaria! | Sardinha, cavala e atum em kg, total, Pescar outra vez, Voltar ao porto |
| `06-navegar-radar.webp` | Navegar | Câmara alta, combustível, bússola, radar com cardume, "A procurar peixe...", condução |
| `07-mercado.webp` | Mercado | Sardinha 800, cavala 1.500, atum 4.000 Kz/kg, total, Vender tudo |
| `08-praia.webp` | A praia | Barco artesanal, 15.000 Kz, Sair para o mar, Peixeiras, Reparar, Tripulação |
| `09-peixeiras.webp` | Peixeiras | Peixe em kg, oferta única, Aceitar, Negociar |
| `10-navegar-sonda.webp` | Navegar com sonda | Profundidade, temperatura da água, ecos de peixe, fundo do mar |

## Fases da carreira

- **Mestre artesanal (fase atual):** valem `08-praia` e `09-peixeiras`.
- **Capitão (mais tarde):** `07-mercado`. Não fazer agora.

## A corrigir ao implementar

A regra do jogo proíbe cana, anzol e linha, mas aparecem em:
- logótipos de `01`, `02` e `03`: anzol, boia e linha
- botão "Pescar outra vez" de `05`: ícone de cana
