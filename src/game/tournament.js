import { NBU_CLUBS, getClubByKey, computeClubRatings } from '../data/clubs.js';

/**
 * Motor do Campeonato NBU (16 Clubes — 2 Conferencias de 8 Times estilo Playoffs da NBA):
 * Oitavas de Final (8 jogos: 4 Conf. A + 4 Conf. B) -> Quartas (4 jogos) -> Semifinais (2 jogos) -> Grande Final!
 */

export const ROUND_ORDER = ['oitavas', 'quartas', 'semis', 'final'];
export const ROUND_LABELS = {
  oitavas: 'Oitavas de Final',
  quartas: 'Quartas de Final (Semis de Conferência)',
  semis: 'Semifinais (Finais de Conferência)',
  final: 'Grande Final NBU',
};

function makeEmptyMatch(id, conf, slot) {
  return {
    id,
    conf, // 'A' | 'B' | 'FINAL'
    slot,
    homeKey: null,
    awayKey: null,
    homeSeed: null,
    awaySeed: null,
    homeScore: null,
    awayScore: null,
    winnerKey: null,
    winnerSeed: null,
    played: false,
  };
}

export function createTournament(playerClubKey, halfMinutes = 2) {
  // Dividir os 16 clubes em 2 grandes conferencias de 8 times (Grupo A e Grupo B), ordenados por OVR (seeds 1..8)
  const confA = NBU_CLUBS.filter((c) => c.group === 'A')
    .map((c) => ({ key: c.key, ovr: computeClubRatings(c).ovr }))
    .sort((a, b) => b.ovr - a.ovr);
  const confB = NBU_CLUBS.filter((c) => c.group === 'B')
    .map((c) => ({ key: c.key, ovr: computeClubRatings(c).ovr }))
    .sort((a, b) => b.ovr - a.ovr);

  // Cruzamento classico NBA de 8 seeds: (1x8), (4x5), (2x7), (3x6)
  const seedPairs = [
    [0, 7],
    [3, 4],
    [1, 6],
    [2, 5],
  ];

  const oitavas = [];
  seedPairs.forEach(([s1, s2], idx) => {
    const m = makeEmptyMatch(`A_R16_${idx}`, 'A', idx);
    m.homeKey = confA[s1].key;
    m.homeSeed = s1 + 1;
    m.awayKey = confA[s2].key;
    m.awaySeed = s2 + 1;
    oitavas.push(m);
  });
  seedPairs.forEach(([s1, s2], idx) => {
    const m = makeEmptyMatch(`B_R16_${idx}`, 'B', idx);
    m.homeKey = confB[s1].key;
    m.homeSeed = s1 + 1;
    m.awayKey = confB[s2].key;
    m.awaySeed = s2 + 1;
    oitavas.push(m);
  });

  const quartas = [
    makeEmptyMatch('A_QF_0', 'A', 0),
    makeEmptyMatch('A_QF_1', 'A', 1),
    makeEmptyMatch('B_QF_0', 'B', 0),
    makeEmptyMatch('B_QF_1', 'B', 1),
  ];

  const semis = [
    makeEmptyMatch('A_SF_0', 'A', 0),
    makeEmptyMatch('B_SF_0', 'B', 0),
  ];

  const final = [makeEmptyMatch('NBU_FINAL', 'FINAL', 0)];

  return {
    playerClubKey,
    halfMinutes,
    currentRound: 'oitavas',
    status: 'active', // 'active' | 'champion' | 'eliminated'
    championKey: null,
    rounds: { oitavas, quartas, semis, final },
  };
}

export function getPlayerCurrentMatch(tournament) {
  if (!tournament || tournament.status !== 'active') return null;
  const roundKey = tournament.currentRound;
  const list = tournament.rounds[roundKey] || [];
  const idx = list.findIndex(
    (m) => !m.played && (m.homeKey === tournament.playerClubKey || m.awayKey === tournament.playerClubKey)
  );
  if (idx === -1) return null;
  const match = list[idx];
  return {
    roundKey,
    roundLabel: ROUND_LABELS[roundKey],
    matchIndex: idx,
    match,
    playerIsHome: match.homeKey === tournament.playerClubKey,
    opponentKey: match.homeKey === tournament.playerClubKey ? match.awayKey : match.homeKey,
  };
}

function simulateCpuMatch(match) {
  const home = getClubByKey(match.homeKey);
  const away = getClubByKey(match.awayKey);
  const hOvr = computeClubRatings(home).ovr;
  const aOvr = computeClubRatings(away).ovr;
  const diff = (hOvr - aOvr) * 0.014;
  const homeWinProb = Math.max(0.22, Math.min(0.78, 0.52 + diff));
  const homeWins = Math.random() < homeWinProb;
  const winScore = 11;
  const loseScore = 4 + Math.floor(Math.random() * 7); // 4..10

  match.homeScore = homeWins ? winScore : loseScore;
  match.awayScore = homeWins ? loseScore : winScore;
  match.winnerKey = homeWins ? match.homeKey : match.awayKey;
  match.winnerSeed = homeWins ? match.homeSeed : match.awaySeed;
  match.played = true;
}

function populateNextRound(tournament, finishedRoundKey) {
  const cur = tournament.rounds[finishedRoundKey];
  if (finishedRoundKey === 'oitavas') {
    const next = tournament.rounds.quartas;
    for (let i = 0; i < 4; i++) {
      const m1 = cur[i * 2];
      const m2 = cur[i * 2 + 1];
      next[i].homeKey = m1.winnerKey;
      next[i].homeSeed = m1.winnerSeed;
      next[i].awayKey = m2.winnerKey;
      next[i].awaySeed = m2.winnerSeed;
    }
    tournament.currentRound = 'quartas';
  } else if (finishedRoundKey === 'quartas') {
    const next = tournament.rounds.semis;
    for (let i = 0; i < 2; i++) {
      const m1 = cur[i * 2];
      const m2 = cur[i * 2 + 1];
      next[i].homeKey = m1.winnerKey;
      next[i].homeSeed = m1.winnerSeed;
      next[i].awayKey = m2.winnerKey;
      next[i].awaySeed = m2.winnerSeed;
    }
    tournament.currentRound = 'semis';
  } else if (finishedRoundKey === 'semis') {
    const fin = tournament.rounds.final[0];
    fin.homeKey = cur[0].winnerKey;
    fin.homeSeed = cur[0].winnerSeed;
    fin.awayKey = cur[1].winnerKey;
    fin.awaySeed = cur[1].winnerSeed;
    tournament.currentRound = 'final';
  } else if (finishedRoundKey === 'final') {
    tournament.championKey = cur[0].winnerKey;
    tournament.status =
      tournament.championKey === tournament.playerClubKey ? 'champion' : 'eliminated';
  }
}

/**
 * Registra o resultado da partida do jogador, simula os demais jogos da mesma rodada
 * e avanca todos os vencedores no chaveamento!
 */
export function recordPlayerTournamentResult(tournament, playerScore, oppScore) {
  const info = getPlayerCurrentMatch(tournament);
  if (!info) return tournament;

  const { roundKey, match, playerIsHome } = info;
  const pScore = playerScore === oppScore ? playerScore + 1 : playerScore;
  const oScore = oppScore;

  match.homeScore = playerIsHome ? pScore : oScore;
  match.awayScore = playerIsHome ? oScore : pScore;
  const homeWins = match.homeScore > match.awayScore;
  match.winnerKey = homeWins ? match.homeKey : match.awayKey;
  match.winnerSeed = homeWins ? match.homeSeed : match.awaySeed;
  match.played = true;

  // Simular os outros jogos da mesma rodada
  for (const m of tournament.rounds[roundKey]) {
    if (!m.played && m.homeKey && m.awayKey) {
      simulateCpuMatch(m);
    }
  }

  // Verificar se o jogador foi eliminado ou avancou
  if (match.winnerKey !== tournament.playerClubKey) {
    // Simular resto do torneio para mostrar o campeao final no chaveamento
    populateNextRound(tournament, roundKey);
    let rIdx = ROUND_ORDER.indexOf(tournament.currentRound);
    while (tournament.status === 'active' && rIdx < ROUND_ORDER.length) {
      const rk = ROUND_ORDER[rIdx];
      for (const m of tournament.rounds[rk]) {
        if (!m.played && m.homeKey && m.awayKey) simulateCpuMatch(m);
      }
      populateNextRound(tournament, rk);
      rIdx++;
    }
    tournament.status = 'eliminated';
  } else {
    populateNextRound(tournament, roundKey);
  }

  return tournament;
}
