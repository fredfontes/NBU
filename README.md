<p align="center">
  <img src="./assets/nbu-logo.svg" alt="NBU — Novo Basquete Universitário" width="180" />
</p>

<h1 align="center">🏀 NBU — Novo Basquete Universitário</h1>

<p align="center">
  <strong>Jogo arcade 3D de basquete universitário brasileiro no navegador (WebGL / Three.js + PWA)</strong><br/>
  Estética Low-Poly &amp; PS2 Arcade • 16 Clubes Universitários • Playoffs 16 Times • 3 Arenas 3D
</p>

<p align="center">
  <a href="https://nbu.randomplay.me">
    <img src="https://img.shields.io/badge/▶_JOGAR_AGORA-nbu.randomplay.me-ea580c?style=for-the-badge" alt="Jogar Agora em nbu.randomplay.me" />
  </a>
</p>

<p align="center">
  🕹️ <strong>Jogue direto no navegador:</strong> <a href="https://nbu.randomplay.me">https://nbu.randomplay.me</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Three.js-3D%20WebGL-000000?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/PWA-Instalável-1d4ed8?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA" />
  <img src="https://img.shields.io/badge/Zero--Build-ES%20Modules-f97316?style=for-the-badge&logo=javascript&logoColor=white" alt="Zero Build" />
  <img src="https://img.shields.io/badge/Mobile-Touch%20Controls-16a34a?style=for-the-badge&logo=android&logoColor=white" alt="Mobile Ready" />
</p>

---

## ✨ Principais Recursos

- **🎓 16 Clubes Universitários Brasileiros (80 Atletas):** Escudos e mascotes vetoriais próprios, uniformes titular e reserva automáticos (contraste garantido), numeração nas camisas, atributos individuais e 3 estilos de IA (*Agressivo*, *Estratégico* e *Equilibrado*).
- **🏆 Modos de Jogo:**
  - **Partida Rápida (Versus):** Escolha `5x5`, `3x3` ou `1x1` e duração por tempo (`1`, `2`, `3` ou `5` min).
  - **Campeonato NBU (Playoffs):** Chaveamento estilo NBA com 2 grupos de 8 times (Oitavas, Quartas, Semifinal e Final) e progresso salvo automaticamente no navegador.
  - **Estúdio 3D (`studio.html`):** Visualizador interativo de atletas, penteados, uniformes e catálogo de animações.
- **🏟️ 3 Arenas 3D + Progressão:**
  - **Ginásio NBU (Oficial):** Quadra oficial `28m × 15m` com verniz e reflexo planar em tempo real, placas LED, bancos de reservas, técnicos, fotógrafos com flash reativo, câmeras de TV, túneis e arquibancadas animadas.
  - **Quadra de Bairro / Subúrbio:** Quadra de cimento bruto ao entardecer com alambrado, casinhas de bairro, rua e som urbano *(desbloqueia ao terminar o Campeonato em **1º ou 2º lugar**)*.
  - **Rooftop Cyberpunk:** Quadra clandestina sem faltas no topo de um arranha-céu com cidade distópica estilo *Blade Runner*, hologramas, holofotes e tráfego de carros voadores *(desbloqueia ao vencer o Campeonato em **1º lugar**)*.
- **🎞️ Filtros Visuais & Câmeras ao Vivo:**
  - Tecla **`F`** alterna filtros em tempo real: **PS2 Arcade** (padrão), **Low-Poly HD**, **Bordas Pixeladas** e **PSX (PS1)**.
  - Tecla **`C`** alterna câmeras: **Live** (diagonal dinâmica, padrão), **Lateral** (transmissão ampla) e **Jogo** (mais próxima).
- **📏 Regras Oficiais + Ação Arcade:**
  - **Tip-Off interativo** com countdown `3-2-1`, juiz no círculo central e disputa aérea por altura + ataque.
  - Shot Clock (`30s` / `20s` rebote ofensivo), Backcourt (`10s` e volta de bola), `3s` no garrafão, bônus de faltas coletivas (`7ª` e `10ª`), limite de 5 faltas pessoais e reposições orgânicas de fundo e lateral.
  - Estatísticas completas ao final da partida (2 Pts, 3 Pts, Enterradas, Assistências, Roubos, Tocos, Rebotes e Faltas).

---

## 🎮 Controles (Teclado / Gamepad)

| Tecla | Com a Bola (Ataque) | Sem a Bola (Defesa) |
| :--- | :--- | :--- |
| **`Setas`** | Mover / Mirar passe | Mover |
| **`W` (segurar)** | Corrida constante | Corrida constante |
| **`W` (tocar várias vezes)** | **Super Sprint** (gasta Turbo mais rápido) | **Super Sprint** |
| **`D` (toque curto)** | Arremesso (*Jump Shot*) | Saltar para **Toco** |
| **`D` (segurar `0,8s–1,8s` no garrafão)** | **Enterrada no Garrafão** (sem precisar de `E`) | — |
| **`E` + `D` (fora do garrafão)** | **Pump Fake** (faz o marcador pular e ficar 2s sem toco) | — |
| **`E` + `D` + `Seta` (no garrafão)** | **4 Enterradas Especiais:** `↑` 2 Mãos • `→` **Air Jordan (2s no aro)** • `↓` Debaixo da Perna • `←` Costas 180° | — |
| **`S` (segurar + Setas)** | Mira direcional de passe (solta para passar) | Trocar para defensor mais próximo da bola |
| **`E` + `S`** | Passe em salto (*Jump Pass*) / Tabelinha | — |
| **`A`** | Lançamento longo | **Tentativa de Roubo** (bote com a mão) |
| **`E` + `A`** | **Ponte Aérea (Alley-Oop)** *(com companheiro no garrafão)* | — |
| **`Q` + `Seta`** | **4 Dribles:** `→` Giro 360° • `←` Debaixo da Perna • `↑`/`↓` Esquiva Lateral | Postura defensiva (desacelera o atacante) |
| **`E` + Movimento** | Protege a bola (reduz chance de sofrer roubo) | — |
| **`C`** / **`F`** / **`ESC`** | Trocar Câmera / Trocar Filtro Visual / Menu Rápido de Pausa | Trocar Câmera / Filtro / Pausa |

### 🏀 Tip-Off (Início de Partida)
1. Aguarde o countdown (`3 • 2 • 1`) e o apito do juiz.
2. Pressione **`D`** para saltar quando a bola subir.
3. No ar, escolha a jogada: **`D`** (segurar e aterrissar com a bola) • **`S`** (tapa curto para o mais próximo) • **`A`** (tapa longo para o mais distante na defesa).

> 📱 **Mobile / Tablet:** Controles touch (joystick analógico virtual + 6 botões de ação) são exibidos automaticamente em telas sensíveis ao toque.

---

## 🚀 Como Executar Localmente

O projeto usa **ES Modules puros** sem etapa de build e sem `npm install` obrigatório — basta ter o **Node.js** instalado:

```bash
git clone https://github.com/fredfontes/NBU.git
cd NBU
node server.mjs
```

Depois abra no navegador:
- **Jogo completo:** `http://127.0.0.1:4173/`
- **Estúdio 3D de Atletas & Animações:** `http://127.0.0.1:4173/studio.html`

---

## 🗂️ Estrutura do Projeto

```text
NBU/
├── index.html              # Aplicação principal PWA (Menus, Playoffs, HUD e Partida 3D)
├── studio.html             # Estúdio 3D para inspeção de atletas, cabelos e animações
├── server.mjs              # Servidor HTTP local leve (porta 4173)
├── manifest.webmanifest    # Manifesto PWA para instalação
├── sw.js                   # Service Worker (cache offline)
├── assets/                 # Logo oficial NBU (SVG)
├── vendor/                 # Three.js local
└── src/
    ├── animations/         # Catálogo de animações procedurais 3D (dribles, enterradas, Air Jordan...)
    ├── data/               # 16 clubes universitários, 80 atletas e mascotes vetoriais SVG
    ├── game/               # Engine de partida, quadras 3D, torneio Playoffs e persistência PWA
    ├── models/             # Modelo 3D oficial low-poly e 7 estilos de cabelo
    ├── sounds/             # Músicas (menu, torcida, cidade) e efeitos sonoros (cestas, apito, corneta...)
    └── textures/           # Texturas procedurais (pele, rosto, uniformes numerados, bola)
```

---

## 📄 Licença

Projeto desenvolvido por **Fred Fontes**. Todos os direitos reservados.
