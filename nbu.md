# Product Requirements Document (PRD)
## NBU — Novo Basquete Universitário

**Versão:** 1.2  
**Gênero:** Basquete Arcade / Esporte Universitário & Circuito Clandestino Sem Regras  
**Plataforma Alvo:** Web (HTML5 / WebGL / Three.js)  
**Resolução de Referência:** Full HD `1920×1080` (Low-Poly em Alta Resolução, sem *jitter*)  

---

## 1. Visão Geral do Produto

**NBU (Novo Basquete Universitário)** é um jogo de basquete arcade inspirado no torneio universitário norte-americano (*NCAA Final Four*), adaptado para o universo universitário brasileiro por meio de **paródias das principais instituições do país** com mascotes e escudos esportivos profissionais no estilo das grandes ligas americanas (NBA, NFL e NHL).

O jogo apresenta uma **estrutura dual de progressão**:
1. **Campeonato Oficial NBU Final Four:** Disputado em ginásios universitários clássicos com regras oficiais do basquete.
2. **Circuito Clandestino (Modo Sem Regras / Cyberpunk *Airframe Ultra*):** Um modo secreto desbloqueado ao conquistar o título do NBU Final Four, onde a estética muda para quadras urbanas distópicas e **agressões físicas (ombradas/empurrões) são liberadas** — mantendo apenas uma única regra inviolável: **não sair da quadra com a bola**.

---

## 2. Direção de Arte & Padrão Técnico

* **Estilo Visual:** Low-Poly em **Alta Resolução (`1920×1080`)**, com geometria limpa, estável (sem *vertex jitter* de PS1), *antialiasing* ativo e iluminação direcional/hemisférica contrastada.
* **Anatomia & Modelagem dos Atletas:**
  * Crânio esculpido com planos faciais angulados, corte estilo *Hi-Top Fade* e folha de sprites faciais dinâmicos (*focado, esforço, intenso, comemoração*).
  * Sombreamento muscular facetado pintado nos vértices (*vertex colors*) destacando deltoides, peitoral, bíceps, quadríceps, joelhos e panturrilhas.
  * Uniforme regata com decote em V, frisos laterais, calção com barra contrastante, meias caneladas e tênis retro de cano alto.
* **Ambientes 3D:**
  * **Ginásio Universitário NBU:** Piso de madeira envernizada em `1920×1080` com garrafão e círculo central personalizados com as cores do clube mandante, arquibancadas iluminadas e torcida animada.
  * **Arena Clandestina Cyberpunk:** Asfalto rachado, grades de alambrado, iluminação noturna contrastada e arranha-céus com faixas neon ao fundo.

---

## 3. Clubes Universitários (8 Paródias Nacionais)

Cada clube possui sigla paródia, apelido/mascote, paleta oficial e escudo vetorial exclusivo no estilo NBA/NFL/NHL:

| Grupo | Sigla NBU | Instituição Parodiada | Apelido / Mascote | Cores Principais |
| :--- | :--- | :--- | :--- | :--- |
| **Grupo A** | **UFR-JETS** | UFRJ | Jatos da Baía | Azul Royal & Branco |
| **Grupo A** | **USP-URSOS** | USP | Ursos do Butantã | Azul Marinho & Ouro |
| **Grupo A** | **UFMG-GALOS** | UFMG | Galos da Pampulha | Preto & Prata |
| **Grupo A** | **PUC-PANTERAS** | PUC | Panteras da Gávea | Vermelho Carmesim & Preto |
| **Grupo B** | **UERJ-TUBARÕES** | UERJ | Tubarões do Maracanã | Azul Turquesa & Cinza Aço |
| **Grupo B** | **UNI-LOBOS** | UNICAMP | Lobos de Barão | Vermelho & Branco |
| **Grupo B** | **UFPR-GRALHAS** | UFPR | Gralhas Azuis | Azul Cobalto & Preto |
| **Grupo B** | **UNB-ONÇAS** | UnB | Onças do Cerrado | Verde Esmeralda & Amarelo |

---

## 4. Formato do Campeonato & Regras de Progressão

### 4.1. NBU Final Four (Modo Principal)
1. **Fase de Grupos:** 8 times divididos em **2 grupos de 4** (Grupos A e B). Cada equipe disputa **3 rodadas** dentro de seu grupo.
2. **Classificação:** Os **2 melhores** de cada grupo (total de 4 times) avançam para o mata-mata (*Final Four*).
3. **Semifinal (Cruzamento Olímpico):**
   * Semifinal 1: `1º Grupo A` vs `2º Grupo B`
   * Semifinal 2: `1º Grupo B` vs `2º Grupo A`
4. **Grande Final:** Os vencedores das semifinais disputam o troféu **NBU Final Four**.
5. **Recompensa de Título:** Vencer a Grande Final desbloqueia permanentemente o **Circuito Clandestino (Sem Regras)**.

### 4.2. Regras por Modo de Jogo
* **Regra Universal (Ambos os Modos):** É estritamente proibido sair com a bola pelas linhas laterais ou de fundo (*Out of Bounds*). Caso o jogador pise fora com a bola, a posse é perdida imediatamente.
* **Modo NBU Oficial:** Empurrões/ombradas sobre o adversário marcam falta pessoal e cedem pontos ao oponente.
* **Modo Circuito Clandestino (Sem Regras):** Faltas são desativadas. O jogador pode usar ombradas/empurrões para derrubar o marcador e roubar a bola livremente.

---

## 5. Sistema de Controles Táticos & Mecânicas

### 5.1. Mapeamento Oficial de Teclas (`Setas + ASDQWE`)
* **Setas Direcionais (`↑`, `↓`, `←`, `→`):** Movimentação livre do jogador selecionado pela quadra.
* **`W` (Com ou Sem a Bola):** Corrida / Sprint consumindo a barra de energia.
* **`D`:**
  * *Com a bola:* Arremesso (*Jump Shot*).
  * *Sem a bola:* Salto vertical para Toco defensiv.
* **`S`:**
  * *Com a bola:* Passe curto (com as duas mãos para o parceiro próximo).
  * *Sem a bola:* Troca a seleção de jogador ativo em quadra.
* **`A`:**
  * *Com a bola:* Lançamento / Passe longo (com uma mão para o parceiro distante).
  * *Sem a bola:* Empurrão / Ombrada (rouba a bola sem falta no Modo Sem Regras; marca falta pessoal no Modo NBU Oficial).
* **`Q`:**
  * *Com a bola:* Finta / Drible (*Crossover*).
  * *Sem a bola:* Marcação defensiva fechando a passagem.
* **`E` (Modificador de Arremesso, Passe e Lançamento):**
  * **`E + S` (Passe com Tabelinha) / `E + A` (Lançamento com Tabelinha):** O jogador que acionar o passe/lançamento com `E` transfere imediatamente o controle (*target*) para o parceiro que recebeu a bola e corre para a frente desmarcado. Se dentro de **3 segundos** o receptor acionar o passe/lançamento, a prioridade de destino vai automaticamente para o jogador que correu na frente.
  * **`E + D` (Fora do garrafão):** Finta de arremesso (*Pump Fake*) e passe para o companheiro livre.
  * **`E + D + Seta` (Dentro do garrafão — 4 Enterradas Especiais):**
    1. **`E + D + ↑`:** Enterrada saltando com as duas mãos.
    2. **`E + D + →`:** Enterrada com tabela (joga a bola na tabela, salta pegando com uma mão e enterra).
    3. **`E + D + ↓`:** Enterrada passando a bola debaixo da perna no ar, pegando com a mão oposta e enterrando com ela.
    4. **`E + D + ←`:** Enterrada de costas (salta em direção à cesta de frente, girando 180 graus e enterrando com as duas mãos de costas).

---

## 6. Catálogo de Movimentos do Sprite & Estrutura de Ativos do Jogador

### 6.1. Lista Oficial de Animações Contidas no Sprite (20 Movimentos)
1. `idle`: Postura base em alerta sem a bola.
2. `andando`: Caminhada tática sem a bola.
3. `correndo`: Corrida em velocidade sem a bola.
4. `idle_bola`: Parado quicando a bola no lugar.
5. `andando_bola`: Caminhando e quicando a bola **a cada 3 passos**.
6. `correndo_bola`: Correndo e quicando a bola **a cada 3 passos**.
7. `marcando_defesa`: Base agachada e braços abertos marcando defensivamente.
8. `toco_defesa`: Salto vertical estendendo o braço para dar toco defensivo.
9. `passe_curto_duas_maos`: Passando a bola para o parceiro próximo com as duas mãos.
10. `lancamento_longo_uma_mao`: Lançando/passando a bola para o parceiro longe com uma mão.
11. `arremesso`: Salto e mecânica completa de arremesso para pontuar.
12. `enterrada_duas_maos`: Salto frontal enterrando com as duas mãos para pontuar.
13. `enterrada_tabela_uma_mao`: Jogando a bola na tabela, pulando e enterrando com uma mão para pontuar.
14. `enterrada_debaixo_perna`: Saltando, passando a bola entre as próprias pernas no ar, pegando com a mão oposta e enterrando para pontuar.
15	`enterrada_costas_180`: salta em direção à cesta, girando 180 graus e enterra para trás, de costas, com as duas mãos.
16. `comemoracao_vitoria_1`: Comemorando vitória do jogo (comemoração explosiva 1).
17. `comemoracao_vitoria_2`: Comemorando vitória do jogo (comemoração explosiva 2).
18. `comemoracao_vitoria_3`: Comemorando vitória do jogo (comemoração explosiva 3).
19. `comemoracao_cesta`: Comemorando cesta (comemoração mais contida).
20. `comemoracao_toco`: Comemorando toco (comemoração média).

### 6.2. Estrutura de Diretórios e Arquivos por Jogador
Cada atleta de cada universidade segue a árvore modular padronizada abaixo para carregamento dinâmico de sprites, metadados de quadros e atributos técnicos:

```text
times/
└── <nome-do-time>/
    └── jogadores/
        └── jogador-001/
            ├── spritesheet.png
            ├── animacoes.json
            └── dados.json
```

* **`spritesheet.png`:** Folha de sprites em alta definição contendo todos os quadros organizados em grade regular.
* **`animacoes.json`:** Mapeamento de linha, coluna inicial, quantidade de quadros, FPS, *loop* e *hit-frames* (como o frame de quique a cada 3 passos ou o ponto de soltura do arremesso) para cada um dos movimentos.
* **`dados.json`:** Ficha técnica do atleta (nome, número da camisa, posição, altura, atributos de arremesso, enterrada, passe, velocidade e defesa).

---

## 7. Critérios de Aceitação (MVP)

* [x] Seleção funcional dos 8 clubes paródia com escudos vetoriais SVG estilo ligas americanas.
* [x] Fluxo completo de torneio: Grupos A/B (3 rodadas) $\rightarrow$ Semifinal $\rightarrow$ Final $\rightarrow$ Desbloqueio do Circuito Clandestino.
* [x] Transição visual e mecânica completa entre o Ginásio Universitário NBU e a Arena Cyberpunk Sem Regras.
* [x] Regra de *Out of Bounds* (não sair da quadra com a bola) ativa em ambos os modos.
* [x] Modelo 3D humano low-poly em alta resolução (**1920×1080**), sem *jitter*, com crânio esculpido, expressões faciais dinâmicas, mãos articuladas e gerador de *sprite sheet* + estrutura `animacoes.json` e `dados.json`.
* [x] Controles contextuais (`Setas + ASDQWE`) com tabelinha com janela de 3 segundos e prioridade de retorno, quique a cada 3 passos e as 4 enterradas especiais dentro do garrafão.