/**
 * Catálogo oficial dos 8 clubes universitários da NBU (PRD Seção 3),
 * com escudos vetoriais SVG estilo ligas americanas (NBA/NFL/NHL) e quintetos titulares (5v5).
 */

export const NBU_CLUBS = [
  {
    key: 'UFR-JETS',
    group: 'A',
    sigla: 'UFRJ-JETS',
    parodia: 'UFRJ',
    mascote: 'Jatos da Baía',
    primary: '#1b47b8',
    secondary: '#f2f3f6',
    accent: '#0f2768',
    icon: 'jet',
    roster: [
      { nome: 'Lucas "Jato" Almeida', num: 11, pos: 'PG', skin: 'moreno', hair: 'curto', hairColor: 'preto', stats: { ataque: 88, defesa: 78, velocidade: 94, fisico: 74, passe: 90 } },
      { nome: 'Caio Guanabara', num: 4, pos: 'SG', skin: 'busto', hair: 'topete', hairColor: 'castanho', stats: { ataque: 89, defesa: 76, velocidade: 88, fisico: 76, passe: 82 } },
      { nome: 'Renan Fundão', num: 22, pos: 'SF', skin: 'escuro', hair: 'black_power', hairColor: 'preto', stats: { ataque: 85, defesa: 82, velocidade: 87, fisico: 84, passe: 79 } },
      { nome: 'Thiago Botafogo', num: 34, pos: 'PF', skin: 'moreno', hair: 'tranca_nago', hairColor: 'preto', stats: { ataque: 80, defesa: 84, velocidade: 80, fisico: 87, passe: 74 } },
      { nome: 'Marcos Baía', num: 50, pos: 'C', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 78, defesa: 86, velocidade: 74, fisico: 91, passe: 70 } },
    ],
  },
  {
    key: 'USP-URSOS',
    group: 'A',
    sigla: 'USP-URSOS',
    parodia: 'USP',
    mascote: 'Ursos do Butantã',
    primary: '#142b5e',
    secondary: '#f2c138',
    accent: '#0b1838',
    icon: 'bear',
    roster: [
      { nome: 'Felipe Pinheiros', num: 7, pos: 'PG', skin: 'moreno', hair: 'social_exercito', hairColor: 'preto', stats: { ataque: 79, defesa: 82, velocidade: 80, fisico: 76, passe: 84 } },
      { nome: 'Mateus Paulista', num: 12, pos: 'SG', skin: 'busto', hair: 'curto', hairColor: 'castanho', stats: { ataque: 83, defesa: 79, velocidade: 79, fisico: 78, passe: 78 } },
      { nome: 'Daniel Morumbi', num: 18, pos: 'SF', skin: 'busto', hair: 'rabo_de_cavalo', hairColor: 'castanho_claro', stats: { ataque: 81, defesa: 83, velocidade: 77, fisico: 83, passe: 75 } },
      { nome: 'Bruno "Urso" Mendes', num: 33, pos: 'PF', skin: 'busto', hair: 'topete', hairColor: 'castanho', stats: { ataque: 84, defesa: 87, velocidade: 73, fisico: 92, passe: 73 } },
      { nome: 'Eduardo Butantã', num: 44, pos: 'C', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 78, defesa: 89, velocidade: 68, fisico: 93, passe: 70 } },
    ],
  },
  {
    key: 'UFMG-GALOS',
    group: 'A',
    sigla: 'UFMG-GALOS',
    parodia: 'UFMG',
    mascote: 'Galos da Pampulha',
    primary: '#1d1e22',
    secondary: '#e1e4ea',
    accent: '#7d8594',
    icon: 'rooster',
    roster: [
      { nome: 'Rafael Savassi', num: 9, pos: 'PG', skin: 'busto', hair: 'curto', hairColor: 'castanho_claro', stats: { ataque: 65, defesa: 63, velocidade: 68, fisico: 58, passe: 71 } },
      { nome: 'Matheus Pampulha', num: 13, pos: 'SG', skin: 'escuro', hair: 'black_power', hairColor: 'preto', stats: { ataque: 70, defesa: 62, velocidade: 69, fisico: 62, passe: 64 } },
      { nome: 'João Mineiro', num: 21, pos: 'SF', skin: 'moreno', hair: 'tranca_nago', hairColor: 'preto', stats: { ataque: 66, defesa: 65, velocidade: 65, fisico: 66, passe: 62 } },
      { nome: 'Pedro Serra', num: 31, pos: 'PF', skin: 'busto', hair: 'social_exercito', hairColor: 'preto', stats: { ataque: 62, defesa: 68, velocidade: 59, fisico: 70, passe: 58 } },
      { nome: 'Vitor Ouro Preto', num: 55, pos: 'C', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 60, defesa: 69, velocidade: 55, fisico: 73, passe: 55 } },
    ],
  },
  {
    key: 'PUC-PANTERAS',
    group: 'A',
    sigla: 'PUC-PANTERAS',
    parodia: 'PUC',
    mascote: 'Panteras da Gávea',
    primary: '#a81829',
    secondary: '#1d1d22',
    accent: '#f0f1f4',
    icon: 'panther',
    roster: [
      { nome: 'Pedro Leblon', num: 10, pos: 'PG', skin: 'busto', hair: 'rabo_de_cavalo', hairColor: 'castanho', stats: { ataque: 76, defesa: 68, velocidade: 80, fisico: 64, passe: 78 } },
      { nome: 'Thiago Gávea', num: 23, pos: 'SG', skin: 'escuro', hair: 'tranca_nago', hairColor: 'preto', stats: { ataque: 82, defesa: 71, velocidade: 81, fisico: 71, passe: 73 } },
      { nome: 'Bernardo Lagoa', num: 14, pos: 'SF', skin: 'busto', hair: 'topete', hairColor: 'loiro', stats: { ataque: 75, defesa: 69, velocidade: 76, fisico: 70, passe: 72 } },
      { nome: 'Guilherme Ipanema', num: 35, pos: 'PF', skin: 'moreno', hair: 'curto', hairColor: 'preto', stats: { ataque: 71, defesa: 73, velocidade: 70, fisico: 74, passe: 67 } },
      { nome: 'Rodrigo Corcovado', num: 41, pos: 'C', skin: 'escuro', hair: 'black_power', hairColor: 'preto', stats: { ataque: 69, defesa: 76, velocidade: 65, fisico: 78, passe: 63 } },
    ],
  },
  {
    key: 'UERJ-TUBAROES',
    group: 'B',
    sigla: 'UERJ-TUBARÕES',
    parodia: 'UERJ',
    mascote: 'Tubarões do Maracanã',
    primary: '#0e8599',
    secondary: '#e5e9ee',
    accent: '#2c3a47',
    icon: 'shark',
    roster: [
      { nome: 'Gabriel Maracanã', num: 8, pos: 'PG', skin: 'moreno', hair: 'topete', hairColor: 'descolorido', stats: { ataque: 71, defesa: 78, velocidade: 76, fisico: 67, passe: 74 } },
      { nome: 'Leandro Vila Isabel', num: 2, pos: 'SG', skin: 'escuro', hair: 'tranca_nago', hairColor: 'preto', stats: { ataque: 72, defesa: 80, velocidade: 75, fisico: 70, passe: 69 } },
      { nome: 'Cauã Grajaú', num: 17, pos: 'SF', skin: 'busto', hair: 'curto', hairColor: 'preto', stats: { ataque: 69, defesa: 79, velocidade: 72, fisico: 74, passe: 67 } },
      { nome: 'André Tijuca', num: 21, pos: 'PF', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 68, defesa: 82, velocidade: 68, fisico: 80, passe: 64 } },
      { nome: 'Fábio Atlântico', num: 45, pos: 'C', skin: 'moreno', hair: 'social_exercito', hairColor: 'preto', stats: { ataque: 66, defesa: 84, velocidade: 63, fisico: 82, passe: 62 } },
    ],
  },
  {
    key: 'UNI-LOBOS',
    group: 'B',
    sigla: 'UNI-LOBOS',
    parodia: 'UNICAMP',
    mascote: 'Lobos de Barão',
    primary: '#c41e2e',
    secondary: '#f2f3f6',
    accent: '#6b0f18',
    icon: 'wolf',
    roster: [
      { nome: 'Diego Campinas', num: 5, pos: 'PG', skin: 'moreno', hair: 'tranca_nago', hairColor: 'preto', stats: { ataque: 90, defesa: 86, velocidade: 92, fisico: 80, passe: 95 } },
      { nome: 'Vitor "Lobo" Geraldo', num: 15, pos: 'SG', skin: 'busto', hair: 'curto', hairColor: 'preto', stats: { ataque: 94, defesa: 85, velocidade: 90, fisico: 84, passe: 88 } },
      { nome: 'Murilo Taquaral', num: 20, pos: 'SF', skin: 'busto', hair: 'rabo_de_cavalo', hairColor: 'castanho', stats: { ataque: 89, defesa: 87, velocidade: 88, fisico: 86, passe: 86 } },
      { nome: 'Alexandre Barão', num: 32, pos: 'PF', skin: 'escuro', hair: 'black_power', hairColor: 'preto', stats: { ataque: 88, defesa: 89, velocidade: 82, fisico: 91, passe: 82 } },
      { nome: 'Samuel Sousas', num: 52, pos: 'C', skin: 'moreno', hair: 'raspado', hairColor: 'preto', stats: { ataque: 85, defesa: 92, velocidade: 78, fisico: 94, passe: 80 } },
    ],
  },
  {
    key: 'UFPR-GRALHAS',
    group: 'B',
    sigla: 'UFPR-GRALHAS',
    parodia: 'UFPR',
    mascote: 'Gralhas Azuis',
    primary: '#164ea8',
    secondary: '#1b1d22',
    accent: '#e9ecf2',
    icon: 'jay',
    roster: [
      { nome: 'Igor Batel', num: 3, pos: 'PG', skin: 'moreno', hair: 'social_exercito', hairColor: 'preto', stats: { ataque: 68, defesa: 69, velocidade: 71, fisico: 63, passe: 76 } },
      { nome: 'Henrique Araucária', num: 12, pos: 'SG', skin: 'busto', hair: 'rabo_de_cavalo', hairColor: 'loiro', stats: { ataque: 72, defesa: 67, velocidade: 70, fisico: 65, passe: 71 } },
      { nome: 'Otávio Curitiba', num: 19, pos: 'SF', skin: 'busto', hair: 'curto', hairColor: 'ruivo', stats: { ataque: 69, defesa: 70, velocidade: 69, fisico: 69, passe: 69 } },
      { nome: 'Natan Barigui', num: 30, pos: 'PF', skin: 'moreno', hair: 'topete', hairColor: 'preto', stats: { ataque: 67, defesa: 72, velocidade: 65, fisico: 73, passe: 66 } },
      { nome: 'César Paraná', num: 42, pos: 'C', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 65, defesa: 73, velocidade: 60, fisico: 76, passe: 62 } },
    ],
  },
  {
    key: 'UNB-ONCAS',
    group: 'B',
    sigla: 'UNB-ONÇAS',
    parodia: 'UnB',
    mascote: 'Onças do Cerrado',
    primary: '#0c7c48',
    secondary: '#f2c735',
    accent: '#074528',
    icon: 'jaguar',
    roster: [
      { nome: 'Gustavo Plano', num: 6, pos: 'PG', skin: 'moreno', hair: 'curto', hairColor: 'ruivo', stats: { ataque: 77, defesa: 74, velocidade: 84, fisico: 71, passe: 78 } },
      { nome: 'Danilo Cerrado', num: 24, pos: 'SG', skin: 'escuro', hair: 'black_power', hairColor: 'preto', stats: { ataque: 80, defesa: 76, velocidade: 83, fisico: 77, passe: 74 } },
      { nome: 'Luan Asa Norte', num: 16, pos: 'SF', skin: 'busto', hair: 'topete', hairColor: 'castanho', stats: { ataque: 78, defesa: 75, velocidade: 82, fisico: 79, passe: 73 } },
      { nome: 'Kauan Paranoá', num: 29, pos: 'PF', skin: 'escuro', hair: 'tranca_nago', hairColor: 'preto', stats: { ataque: 75, defesa: 78, velocidade: 77, fisico: 82, passe: 69 } },
      { nome: 'Heitor Planalto', num: 51, pos: 'C', skin: 'moreno', hair: 'social_exercito', hairColor: 'preto', stats: { ataque: 73, defesa: 79, velocidade: 71, fisico: 84, passe: 67 } },
    ],
  },
  // 8 NOVOS CLUBES UNIVERSITÁRIOS DA NBU (Expansão 16 Times)
  {
    key: 'UFOP-DRAGOES',
    group: 'A',
    sigla: 'UFOP-DRAGÕES',
    parodia: 'UFOP',
    mascote: 'Dragões de Ouro Preto',
    primary: '#c98a12',
    secondary: '#18181b',
    accent: '#f5d061',
    icon: 'dragon',
    roster: [
      { nome: 'Lucas Tiradentes', num: 4, pos: 'PG', skin: 'busto', hair: 'curto', hairColor: 'castanho', stats: { ataque: 64, defesa: 63, velocidade: 67, fisico: 59, passe: 70 } },
      { nome: 'Breno Itacolomi', num: 11, pos: 'SG', skin: 'moreno', hair: 'topete', hairColor: 'preto', stats: { ataque: 68, defesa: 62, velocidade: 68, fisico: 62, passe: 63 } },
      { nome: 'Arthur Mariana', num: 19, pos: 'SF', skin: 'escuro', hair: 'tranca_nago', hairColor: 'preto', stats: { ataque: 65, defesa: 66, velocidade: 64, fisico: 67, passe: 61 } },
      { nome: 'Vinícius Bauxita', num: 33, pos: 'PF', skin: 'busto', hair: 'social_exercito', hairColor: 'preto', stats: { ataque: 62, defesa: 67, velocidade: 58, fisico: 71, passe: 58 } },
      { nome: 'Davi Inconfidente', num: 54, pos: 'C', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 60, defesa: 68, velocidade: 55, fisico: 73, passe: 55 } },
    ],
  },
  {
    key: 'UFJF-TOUROS',
    group: 'A',
    sigla: 'UFJF-TOUROS',
    parodia: 'UFJF',
    mascote: 'Touros da Mantiqueira',
    primary: '#991b1b',
    secondary: '#f5f5f4',
    accent: '#450a0a',
    icon: 'bull',
    roster: [
      { nome: 'Enzo São Pedro', num: 7, pos: 'PG', skin: 'moreno', hair: 'curto', hairColor: 'preto', stats: { ataque: 73, defesa: 70, velocidade: 76, fisico: 68, passe: 77 } },
      { nome: 'Kaio Halfeld', num: 14, pos: 'SG', skin: 'busto', hair: 'rabo_de_cavalo', hairColor: 'castanho', stats: { ataque: 77, defesa: 69, velocidade: 75, fisico: 71, passe: 72 } },
      { nome: 'Yuri Benfica', num: 22, pos: 'SF', skin: 'escuro', hair: 'black_power', hairColor: 'preto', stats: { ataque: 73, defesa: 73, velocidade: 72, fisico: 76, passe: 70 } },
      { nome: 'Ruan Mantiqueira', num: 35, pos: 'PF', skin: 'moreno', hair: 'social_exercito', hairColor: 'preto', stats: { ataque: 71, defesa: 75, velocidade: 68, fisico: 80, passe: 66 } },
      { nome: 'Talles Paraibuna', num: 49, pos: 'C', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 69, defesa: 77, velocidade: 63, fisico: 83, passe: 63 } },
    ],
  },
  {
    key: 'FGV-AGUIAS',
    group: 'A',
    sigla: 'FVG-ÁGUIAS',
    parodia: 'Fundação GV',
    mascote: 'Águias de Botafogo',
    primary: '#0f2e5a',
    secondary: '#e2e8f0',
    accent: '#38bdf8',
    icon: 'eagle',
    roster: [
      { nome: 'Henrique Botafogo', num: 1, pos: 'PG', skin: 'busto', hair: 'topete', hairColor: 'castanho', stats: { ataque: 83, defesa: 79, velocidade: 85, fisico: 74, passe: 89 } },
      { nome: 'Lucca Flamengo', num: 10, pos: 'SG', skin: 'moreno', hair: 'curto', hairColor: 'preto', stats: { ataque: 87, defesa: 78, velocidade: 84, fisico: 77, passe: 83 } },
      { nome: 'Matteo Laranjeiras', num: 23, pos: 'SF', skin: 'busto', hair: 'rabo_de_cavalo', hairColor: 'loiro', stats: { ataque: 82, defesa: 81, velocidade: 81, fisico: 81, passe: 80 } },
      { nome: 'Diogo Humaitá', num: 32, pos: 'PF', skin: 'escuro', hair: 'tranca_nago', hairColor: 'preto', stats: { ataque: 79, defesa: 84, velocidade: 77, fisico: 85, passe: 77 } },
      { nome: 'Paulo Guanabara', num: 47, pos: 'C', skin: 'moreno', hair: 'raspado', hairColor: 'preto', stats: { ataque: 77, defesa: 86, velocidade: 72, fisico: 88, passe: 74 } },
    ],
  },
  {
    key: 'IME-LEOES',
    group: 'A',
    sigla: 'IME-LEÕES',
    parodia: 'IME',
    mascote: 'Leões da Praia Vermelha',
    primary: '#1e4620',
    secondary: '#eab308',
    accent: '#102912',
    icon: 'lion',
    roster: [
      { nome: 'Sargento Silva', num: 5, pos: 'PG', skin: 'moreno', hair: 'social_exercito', hairColor: 'preto', stats: { ataque: 75, defesa: 82, velocidade: 79, fisico: 77, passe: 81 } },
      { nome: 'Cabo Nogueira', num: 12, pos: 'SG', skin: 'busto', hair: 'social_exercito', hairColor: 'castanho', stats: { ataque: 79, defesa: 80, velocidade: 78, fisico: 79, passe: 76 } },
      { nome: 'Tenente Urca', num: 20, pos: 'SF', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 76, defesa: 83, velocidade: 76, fisico: 82, passe: 75 } },
      { nome: 'Major Babilônia', num: 34, pos: 'PF', skin: 'moreno', hair: 'social_exercito', hairColor: 'preto', stats: { ataque: 74, defesa: 85, velocidade: 72, fisico: 86, passe: 71 } },
      { nome: 'Capitão Vermelha', num: 50, pos: 'C', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 72, defesa: 87, velocidade: 68, fisico: 89, passe: 69 } },
    ],
  },
  {
    key: 'UPM-TIGRES',
    group: 'B',
    sigla: 'UPM-TIGRES',
    parodia: 'Mackenzie',
    mascote: 'Tigres de Higienópolis',
    primary: '#b91c1c',
    secondary: '#f8fafc',
    accent: '#18181b',
    icon: 'tiger',
    roster: [
      { nome: 'Nicolas Higienópolis', num: 3, pos: 'PG', skin: 'busto', hair: 'topete', hairColor: 'castanho', stats: { ataque: 87, defesa: 82, velocidade: 90, fisico: 78, passe: 89 } },
      { nome: 'Caíque Consolação', num: 8, pos: 'SG', skin: 'escuro', hair: 'tranca_nago', hairColor: 'preto', stats: { ataque: 91, defesa: 81, velocidade: 89, fisico: 82, passe: 84 } },
      { nome: 'Theo Pacaembu', num: 15, pos: 'SF', skin: 'moreno', hair: 'black_power', hairColor: 'preto', stats: { ataque: 86, defesa: 84, velocidade: 86, fisico: 85, passe: 82 } },
      { nome: 'Léo Perdizes', num: 30, pos: 'PF', skin: 'busto', hair: 'curto', hairColor: 'preto', stats: { ataque: 84, defesa: 86, velocidade: 80, fisico: 89, passe: 78 } },
      { nome: 'Vini Barra Funda', num: 44, pos: 'C', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 81, defesa: 88, velocidade: 75, fisico: 92, passe: 75 } },
    ],
  },
  {
    key: 'UFRGS-GAVIOES',
    group: 'B',
    sigla: 'UFRG-GAVIÕES',
    parodia: 'Federal do Sul',
    mascote: 'Gaviões do Guaíba',
    primary: '#a31621',
    secondary: '#1f2421',
    accent: '#f4f4f5',
    icon: 'hawk',
    roster: [
      { nome: 'Gael Farroupilha', num: 6, pos: 'PG', skin: 'busto', hair: 'curto', hairColor: 'castanho_claro', stats: { ataque: 81, defesa: 80, velocidade: 84, fisico: 77, passe: 85 } },
      { nome: 'Pietro Moinhos', num: 11, pos: 'SG', skin: 'busto', hair: 'rabo_de_cavalo', hairColor: 'loiro', stats: { ataque: 85, defesa: 79, velocidade: 83, fisico: 79, passe: 80 } },
      { nome: 'Dante Guaíba', num: 21, pos: 'SF', skin: 'moreno', hair: 'topete', hairColor: 'preto', stats: { ataque: 82, defesa: 82, velocidade: 81, fisico: 83, passe: 78 } },
      { nome: 'Lorenzo Pampa', num: 33, pos: 'PF', skin: 'busto', hair: 'social_exercito', hairColor: 'ruivo', stats: { ataque: 79, defesa: 84, velocidade: 76, fisico: 87, passe: 74 } },
      { nome: 'Bento Ipiranga', num: 52, pos: 'C', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 77, defesa: 86, velocidade: 72, fisico: 90, passe: 72 } },
    ],
  },
  {
    key: 'UFSC-ORCAS',
    group: 'B',
    sigla: 'UFSC-ORCAS',
    parodia: 'UFSC',
    mascote: 'Orcas da Ilha',
    primary: '#0369a1',
    secondary: '#f8fafc',
    accent: '#0c4a6e',
    icon: 'orca',
    roster: [
      { nome: 'Noah Trindade', num: 2, pos: 'PG', skin: 'busto', hair: 'rabo_de_cavalo', hairColor: 'loiro', stats: { ataque: 78, defesa: 75, velocidade: 83, fisico: 72, passe: 82 } },
      { nome: 'Ian Campeche', num: 9, pos: 'SG', skin: 'moreno', hair: 'topete', hairColor: 'castanho', stats: { ataque: 82, defesa: 74, velocidade: 82, fisico: 75, passe: 77 } },
      { nome: 'Ravi Lagoa', num: 18, pos: 'SF', skin: 'busto', hair: 'curto', hairColor: 'castanho_claro', stats: { ataque: 78, defesa: 77, velocidade: 80, fisico: 78, passe: 75 } },
      { nome: 'Otávio Jurerê', num: 31, pos: 'PF', skin: 'moreno', hair: 'black_power', hairColor: 'preto', stats: { ataque: 75, defesa: 79, velocidade: 74, fisico: 82, passe: 71 } },
      { nome: 'Jonas Desterro', num: 46, pos: 'C', skin: 'escuro', hair: 'raspado', hairColor: 'preto', stats: { ataque: 73, defesa: 81, velocidade: 70, fisico: 85, passe: 69 } },
    ],
  },
  {
    key: 'FOC-FENIX',
    group: 'B',
    sigla: 'FOC-FÊNIX',
    parodia: 'Fiocruz',
    mascote: 'Fênix de Manguinhos',
    primary: '#0f766e',
    secondary: '#facc15',
    accent: '#134e4a',
    icon: 'phoenix',
    roster: [
      { nome: 'Hugo Manguinhos', num: 4, pos: 'PG', skin: 'moreno', hair: 'curto', hairColor: 'preto', stats: { ataque: 73, defesa: 74, velocidade: 78, fisico: 68, passe: 79 } },
      { nome: 'Saulo Castelo', num: 13, pos: 'SG', skin: 'escuro', hair: 'tranca_nago', hairColor: 'preto', stats: { ataque: 76, defesa: 73, velocidade: 77, fisico: 71, passe: 74 } },
      { nome: 'Erick Oswaldo', num: 24, pos: 'SF', skin: 'busto', hair: 'topete', hairColor: 'castanho', stats: { ataque: 73, defesa: 74, velocidade: 74, fisico: 74, passe: 72 } },
      { nome: 'Fábio Bonsucesso', num: 36, pos: 'PF', skin: 'escuro', hair: 'black_power', hairColor: 'preto', stats: { ataque: 70, defesa: 76, velocidade: 69, fisico: 78, passe: 68 } },
      { nome: 'Renato Guanabara', num: 55, pos: 'C', skin: 'moreno', hair: 'raspado', hairColor: 'preto', stats: { ataque: 68, defesa: 78, velocidade: 65, fisico: 81, passe: 65 } },
    ],
  },
];

/**
 * Resolve as paletas efetivas (Titular vs Reserva Invertido) garantindo sempre alto contraste em quadra.
 * Regra: o mandante joga com uniforme titular; se a cor dominante do visitante conflitar,
 * o visitante troca automaticamente para o uniforme reserva (cores invertidas).
 */
export function resolveMatchKits(homeClub, awayClub) {
  const toRgb = (hex) => {
    const n = parseInt(hex.replace('#', ''), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };
  const lum = (hex) => {
    const [r, g, b] = toRgb(hex);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  };
  const colorDist = (hexA, hexB) => {
    const a = toRgb(hexA);
    const b = toRgb(hexB);
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  };

  // Cor dominante no uniforme titular = club.secondary (corpo da camisa e calcao)
  const homeBody = homeClub.secondary;
  const awayHomeBody = awayClub.secondary;

  const bothLight = lum(homeBody) > 0.68 && lum(awayHomeBody) > 0.68;
  const bothDark = lum(homeBody) < 0.28 && lum(awayHomeBody) < 0.28;
  const tooClose = colorDist(homeBody, awayHomeBody) < 0.42;

  const awayUsesReserve = bothLight || bothDark || tooClose;

  return {
    homeKit: 'home',
    awayKit: awayUsesReserve ? 'away' : 'home',
    awaySwapped: awayUsesReserve,
  };
}

export function getClubByKey(key) {
  return NBU_CLUBS.find((c) => c.key === key) || NBU_CLUBS[0];
}

/**
 * Calcula as medias reais das 5 skills do time a partir dos atributos individuais de todos os jogadores,
 * alem do Overall (OVR) e classificacao em 5 estrelas (incrementos de 0.5).
 */
export function computeClubRatings(club) {
  const keys = ['ataque', 'defesa', 'velocidade', 'fisico', 'passe'];
  const totals = { ataque: 0, defesa: 0, velocidade: 0, fisico: 0, passe: 0 };
  const roster = club && club.roster && club.roster.length ? club.roster : [];

  for (const p of roster) {
    const s = p.stats || { ataque: 78, defesa: 78, velocidade: 78, fisico: 78, passe: 78 };
    for (const k of keys) totals[k] += s[k];
  }

  const count = Math.max(1, roster.length);
  const skills = {};
  let sumAll = 0;
  for (const k of keys) {
    skills[k] = Math.round(totals[k] / count);
    sumAll += skills[k];
  }

  const ovr = Math.round(sumAll / keys.length);
  // Mapeamento calibrado para 5 estrelas (64..89 -> 2.0..5.0 em passos de 0.5)
  const rawStars = 2.0 + ((ovr - 64) / 25) * 3.0;
  const stars = Math.max(1, Math.min(5, Math.round(rawStars * 2) / 2));

  return { skills, ovr, stars };
}

export function getMascotPathD(icon) {
  switch (icon) {
    case 'jet':
      // Caca a jato supersonico com asas delta, cabine e estabilizadores duplos
      return 'M50 14 L56 32 L58 42 L84 56 L84 62 L58 56 L56 66 L66 74 L66 79 L54 75 L50 82 L46 75 L34 79 L34 74 L44 66 L42 56 L16 62 L16 56 L42 42 L44 32 Z M50 28 L47 40 L53 40 Z';
    case 'bear':
      // Cabeca de urso pardo robusta com orelhas arredondadas, olhos e focinho
      return 'M28 32 C22 24 32 16 40 24 L60 24 C68 16 78 24 72 32 C78 40 80 54 74 64 L62 76 L38 76 L26 64 C20 54 22 40 28 32 Z M36 42 L44 45 L38 48 Z M64 42 L56 45 L62 48 Z M42 56 L58 56 L50 66 Z';
    case 'rooster':
      // Galo malvado estilo mascote esportivo: crista espigada inclinada para frente, olho feroz rasgado, bico aberto gritando e penas afiadas
      return 'M26 30 L38 14 L43 24 L54 14 L57 25 L69 20 L65 33 L86 38 L70 45 L82 52 L64 52 L60 64 L52 60 L54 76 L36 72 L20 62 L30 54 L18 46 L30 40 Z M48 33 L62 37 L50 40 Z';
    case 'panther':
      // Pantera feroz com orelhas pontudas, macas do rosto angulares e olhos rasgados
      return 'M26 24 L40 34 L60 34 L74 24 L76 46 L68 62 L56 76 L44 76 L32 62 L24 46 Z M34 44 L46 49 L36 52 Z M66 44 L54 49 L64 52 Z M44 61 L56 61 L50 67 Z';
    case 'shark':
      // Tubarao em ataque com barbatana dorsal alta, focinho ponteagudo, nadadeira e cauda em meia-lua
      return 'M16 58 Q30 42 46 38 L52 20 L60 36 Q74 38 84 48 Q74 58 60 60 L66 72 L52 62 Q38 64 26 70 L18 78 L22 64 L12 62 Z M66 45 A2.5 2.5 0 1 0 66 50 A2.5 2.5 0 1 0 66 45 Z';
    case 'wolf':
      // Lobo uivante/feroz com orelhas altas, tufos laterais e focinho alongado
      return 'M28 18 L42 34 L58 34 L72 18 L70 40 L80 48 L70 56 L62 72 L50 80 L38 72 L30 56 L20 48 L30 40 Z M36 44 L46 48 L38 51 Z M64 44 L54 48 L62 51 Z M45 62 L55 62 L50 69 Z';
    case 'jay':
      // Gralha Azul: cabeca de passaro de perfil olhando para a direita, com topete alto pontudo, bico nitido e peito curvado
      return 'M26 36 C28 24 38 18 46 14 L44 24 L54 18 L54 27 C62 28 68 32 72 36 L88 41 L70 47 C68 57 60 68 48 76 L28 74 C22 64 22 48 26 36 Z M56 34 A3.2 3.2 0 1 0 56 40.4 A3.2 3.2 0 1 0 56 34 Z';
    case 'dragon':
      // Cabeca de dragao chines de perfil olhando para a direita: chifres longos, juba espigada, focinho erguido, bigode e boca aberta com presas
      return 'M20 22 L38 28 L30 15 L48 26 L58 24 L68 30 L84 28 L86 38 L76 42 L86 47 L72 49 L62 46 L76 55 L64 62 L52 56 L46 66 L54 74 L34 76 L22 66 L30 58 L16 54 L28 44 L18 36 L30 34 Z M50 32 L61 35 L52 39 Z';
    case 'bull':
      // Touro bravo com chifres largos curvados para cima, testa larga e argola no focinho
      return 'M14 22 Q20 42 36 40 L42 36 L58 36 L64 40 Q80 42 86 22 Q84 48 68 56 L62 74 L50 78 L38 74 L32 56 Q16 48 14 22 Z M38 48 L45 51 L38 54 Z M62 48 L55 51 L62 54 Z M45 64 A5 5 0 1 0 55 64 A5 5 0 1 0 45 64 Z';
    case 'eagle':
      // Aguia americana estilizada de asas abertas em camadas, cabeca de perfil ao centro e cauda em leque
      return 'M50 18 L57 22 L63 26 L56 30 L58 34 L88 22 L82 34 L88 38 L76 46 L82 52 L64 54 L58 60 L64 74 L54 70 L50 82 L46 70 L36 74 L42 60 L36 54 L18 52 L24 46 L12 38 L18 34 L12 22 L42 34 L43 26 Z M51 22.5 A2 2 0 1 0 51 26.5 A2 2 0 1 0 51 22.5 Z';
    case 'lion':
      // Leao majestoso com juba radial pontuda completa, olhos ferozes e focinho forte
      return 'M50 14 L58 24 L70 20 L72 32 L84 38 L78 50 L82 62 L70 68 L62 78 L50 74 L38 78 L30 68 L18 62 L22 50 L16 38 L28 32 L30 20 L42 24 Z M36 44 L45 48 L38 51 Z M64 44 L55 48 L62 51 Z M44 58 L56 58 L50 66 Z';
    case 'tiger':
      // Tigre com orelhas curtas, juba nas bochechas e listras caracteristicas na testa e rosto
      return 'M26 26 L38 34 L62 34 L74 26 L78 48 L70 64 L58 76 L42 76 L30 64 L22 48 Z M46 36 L54 36 L50 45 Z M34 46 L45 50 L36 53 Z M66 46 L55 50 L64 53 Z M26 54 L36 57 L28 60 Z M74 54 L64 57 L72 60 Z M44 62 L56 62 L50 68 Z';
    case 'hawk':
      // Cabeca de gaviao em silhueta solida consistente com os outros mascotes: topo arqueado, bico adunco, penas atras e olho feroz recortado
      return 'M16 40 C24 22 44 16 64 24 C74 28 79 34 84 36 C90 38 92 46 88 55 L82 48 L68 48 C56 48 50 62 50 82 C40 76 32 68 28 62 C26 70 28 76 30 82 C20 74 16 62 18 50 L10 56 C12 48 16 42 20 38 L10 38 Z M52 30 L68 35 C66 41 56 41 52 30 Z';
    case 'orca':
      // Orca (baleia assassina) com barbatana dorsal alta, mancha ocular branca e cauda bifurcada
      return 'M14 56 Q28 36 46 36 L50 18 L58 36 Q74 38 84 50 Q74 62 56 62 L62 72 L48 64 Q34 66 24 72 L14 78 L20 64 L10 60 Z M64 44 Q72 44 74 49 Q68 52 63 48 Z';
    case 'phoenix':
      // Fenix renascendo das chamas com asas flamejantes abertas e cauda longa
      return 'M50 14 L56 28 L66 22 L62 36 L86 28 L72 46 L84 58 L62 56 L68 74 L56 66 L50 84 L44 66 L32 74 L38 56 L16 58 L28 46 L14 28 L38 36 L34 22 L44 28 Z M50 38 L46 48 L54 48 Z';
    case 'jaguar':
    default:
      // Onca pintada robusta com orelhas arredondadas, mandibula forte e olhos penetrantes
      return 'M26 30 C24 22 34 20 40 28 L60 28 C66 20 76 22 74 30 L78 52 L66 70 L50 78 L34 70 L22 52 Z M34 45 L45 49 L36 52 Z M66 45 L55 49 L64 52 Z M44 60 L56 60 L50 68 Z';
  }
}

function getMascotPath(icon) {
  return `<path d="${getMascotPathD(icon)}" fill-rule="evenodd" />`;
}

export function buildClubShieldSVG(club, size = 48) {
  const shortTag = club.sigla.split('-')[0];
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 100 108" xmlns="http://www.w3.org/2000/svg">
      <path d="M50 4 L92 18 L86 68 C82 88 64 99 50 104 C36 99 18 88 14 68 L8 18 Z"
            fill="${club.primary}" stroke="${club.secondary}" stroke-width="5" stroke-linejoin="round" />
      <path d="M50 11 L85 23 L80 65 C77 81 62 91 50 96 C38 91 23 81 20 65 L15 23 Z"
            fill="none" stroke="${club.accent}" stroke-width="2.5" opacity="0.7" />
      <g fill="${club.secondary}" opacity="0.96">
        ${getMascotPath(club.icon)}
      </g>
      <rect x="18" y="74" width="64" height="16" rx="4" fill="${club.accent}" stroke="${club.secondary}" stroke-width="2" />
      <text x="50" y="86" text-anchor="middle" fill="${club.secondary}"
            font-family="Inter, Arial, sans-serif" font-weight="900" font-size="11" letter-spacing="1">
        ${shortTag}
      </text>
    </svg>
  `;
}
