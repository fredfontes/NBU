/**
 * Calendário de Eventos Sazonais do NBU (Novo Basquete Universitário):
 * - Evento Natalino: 01/09 a 01/01 todos os anos (músicas xmas.mp3 / bells.mp3 + torcida natalina com gorros/barbas).
 * - Temporada de Neve: Novembro a Fevereiro todos os anos (neve caindo + neve acumulada nas quadras de bairro e cyberpunk).
 */

export function isChristmasEventActive(date = new Date()) {
  const month = date.getMonth() + 1; // 1..12
  const day = date.getDate(); // 1..31
  return (month >= 9 && month <= 12) || (month === 1 && day === 1);
}

export function isSnowSeasonActive(date = new Date()) {
  const month = date.getMonth() + 1; // 1..12
  return month === 11 || month === 12 || month === 1 || month === 2;
}
