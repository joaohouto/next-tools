export const DURATIONS = {
  ARMED_MS: 2000,
  CHARGING_MS: 6000,
  CRITICAL_MS: 3000,
  TICK_MS: 50,
} as const;

export const LIMITS = {
  MIN_YEAR: 1,
  MAX_YEAR: 9999,
  MAX_GW: 1.21,
  MAX_MPH: 88,
} as const;

export const MONTHS_PT = [
  "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
  "JUL", "AGO", "SET", "OUT", "NOV", "DEZ",
] as const;

export const EMERGENCY_QUIPS = [
  "Botão desconectado de fábrica.",
  "Já tentou desligar e ligar de novo?",
  "Emergências só em horário comercial (14h às 14h15).",
  "O cabo deste botão está ligado na cafeteira.",
  "Solicitação de pânico protocolada. Prazo: 5 dias úteis.",
  "Parada de emergência indisponível no século atual.",
  "Este botão é apenas psicológico. Respire fundo.",
] as const;

export interface PresetLocation {
  name: string;
  region: string;
  lat: number;
  lng: number;
  quirky?: boolean;
}

export const WORLD_LOCATIONS: PresetLocation[] = [
  // Cidades brasileiras
  { name: "São Paulo, Brasil", region: "América do Sul", lat: -23.5505, lng: -46.6333 },
  { name: "Rio de Janeiro, Brasil", region: "América do Sul", lat: -22.9068, lng: -43.1729 },
  { name: "Brasília, Brasil", region: "América do Sul", lat: -15.7975, lng: -47.8919 },
  { name: "Salvador, Brasil", region: "América do Sul", lat: -12.9714, lng: -38.5014 },
  { name: "Belo Horizonte, Brasil", region: "América do Sul", lat: -19.9167, lng: -43.9345 },
  { name: "Curitiba, Brasil", region: "América do Sul", lat: -25.4284, lng: -49.2733 },
  { name: "Recife, Brasil", region: "América do Sul", lat: -8.0476, lng: -34.8770 },
  { name: "Porto Alegre, Brasil", region: "América do Sul", lat: -30.0346, lng: -51.2177 },
  { name: "Manaus, Brasil", region: "América do Sul", lat: -3.1190, lng: -60.0217 },
  { name: "Fortaleza, Brasil", region: "América do Sul", lat: -3.7172, lng: -38.5433 },
  { name: "Belém, Brasil", region: "América do Sul", lat: -1.4558, lng: -48.4902 },
  { name: "Florianópolis, Brasil", region: "América do Sul", lat: -27.5954, lng: -48.5480 },
  { name: "Goiânia, Brasil", region: "América do Sul", lat: -16.6869, lng: -49.2648 },
  { name: "Ouro Preto, Brasil", region: "América do Sul", lat: -20.3856, lng: -43.5035 },
  { name: "Fernando de Noronha, Brasil", region: "América do Sul", lat: -3.8547, lng: -32.4297 },
  { name: "Acre (Existência Confirmada)", region: "América do Sul", lat: -9.9749, lng: -67.8243, quirky: true },
  // América Latina & Norte
  { name: "Buenos Aires, Argentina", region: "América do Sul", lat: -34.6037, lng: -58.3816 },
  { name: "Santiago, Chile", region: "América do Sul", lat: -33.4489, lng: -70.6693 },
  { name: "Machu Picchu, Peru", region: "América do Sul", lat: -13.1631, lng: -72.5450 },
  { name: "Lima, Peru", region: "América do Sul", lat: -12.0464, lng: -77.0428 },
  { name: "Bogotá, Colômbia", region: "América do Sul", lat: 4.7110, lng: -74.0721 },
  { name: "Montevidéu, Uruguai", region: "América do Sul", lat: -34.9011, lng: -56.1645 },
  { name: "Ilha de Páscoa, Chile", region: "Oceania", lat: -27.1127, lng: -109.3497 },
  { name: "Cidade do México, México", region: "América do Norte", lat: 19.4326, lng: -99.1332 },
  { name: "Chichén Itzá, México", region: "América do Norte", lat: 20.6843, lng: -88.5678 },
  { name: "Nova York, EUA", region: "América do Norte", lat: 40.7128, lng: -74.0060 },
  { name: "São Francisco, EUA", region: "América do Norte", lat: 37.7749, lng: -122.4194 },
  { name: "Los Angeles, EUA", region: "América do Norte", lat: 34.0522, lng: -118.2437 },
  { name: "Chicago, EUA", region: "América do Norte", lat: 41.8781, lng: -87.6298 },
  { name: " Cabo Canaveral, EUA", region: "América do Norte", lat: 28.3922, lng: -80.6077 },
  { name: "Toronto, Canadá", region: "América do Norte", lat: 43.6532, lng: -79.3832 },
  { name: "Vancouver, Canadá", region: "América do Norte", lat: 49.2827, lng: -123.1207 },
  { name: "Havana, Cuba", region: "América Central", lat: 23.1136, lng: -82.3666 },
  // Europa
  { name: "Lisboa, Portugal", region: "Europa", lat: 38.7223, lng: -9.1393 },
  { name: "Porto, Portugal", region: "Europa", lat: 41.1579, lng: -8.6291 },
  { name: "Londres, Reino Unido", region: "Europa", lat: 51.5074, lng: -0.1278 },
  { name: "Stonehenge, Reino Unido", region: "Europa", lat: 51.1789, lng: -1.8262 },
  { name: "Edimburgo, Escócia", region: "Europa", lat: 55.9533, lng: -3.1883 },
  { name: "Paris, França", region: "Europa", lat: 48.8566, lng: 2.3522 },
  { name: "Roma, Itália", region: "Europa", lat: 41.9028, lng: 12.4964 },
  { name: "Florença, Itália", region: "Europa", lat: 43.7696, lng: 11.2558 },
  { name: "Veneza, Itália", region: "Europa", lat: 45.4408, lng: 12.3155 },
  { name: "Pompeia (Antes do Almoço), Itália", region: "Europa", lat: 40.7500, lng: 14.4861, quirky: true },
  { name: "Atenas, Grécia", region: "Europa", lat: 37.9838, lng: 23.7275 },
  { name: "Berlim, Alemanha", region: "Europa", lat: 52.5200, lng: 13.4050 },
  { name: "Viena, Áustria", region: "Europa", lat: 48.2082, lng: 16.3738 },
  { name: "Praga, República Tcheca", region: "Europa", lat: 50.0755, lng: 14.4378 },
  { name: "Genebra (CERN), Suíça", region: "Europa", lat: 46.2330, lng: 6.0557 },
  { name: "Amsterdã, Países Baixos", region: "Europa", lat: 52.3676, lng: 4.9041 },
  { name: "Madri, Espanha", region: "Europa", lat: 40.4168, lng: -3.7038 },
  { name: "Barcelona, Espanha", region: "Europa", lat: 41.3874, lng: 2.1686 },
  { name: "Estocolmo, Suécia", region: "Europa", lat: 59.3293, lng: 18.0686 },
  { name: "Reykjavik, Islândia", region: "Europa", lat: 64.1466, lng: -21.9426 },
  { name: "Moscou, Rússia", region: "Europa", lat: 55.7558, lng: 37.6173 },
  { name: "Istambul, Turquia", region: "Europa/Ásia", lat: 41.0082, lng: 28.9784 },
  // África & Oriente Médio
  { name: "Cairo (Pirâmides de Gizé), Egito", region: "África", lat: 29.9792, lng: 31.1342 },
  { name: "Biblioteca de Alexandria, Egito", region: "África", lat: 31.2089, lng: 29.9092 },
  { name: "Tombuctu, Mali", region: "África", lat: 16.7666, lng: -3.0026 },
  { name: "Cidade do Cabo, África do Sul", region: "África", lat: -33.9249, lng: 18.4241 },
  { name: "Marrakesh, Marrocos", region: "África", lat: 31.6295, lng: -7.9811 },
  { name: "Nairóbi, Quênia", region: "África", lat: -1.2921, lng: 36.8219 },
  { name: "Jerusalém", region: "Oriente Médio", lat: 31.7683, lng: 35.2137 },
  { name: "Petra, Jordânia", region: "Oriente Médio", lat: 30.3285, lng: 35.4444 },
  { name: "Babilônia, Mesopotâmia", region: "Oriente Médio", lat: 32.5364, lng: 44.4208 },
  { name: "Bagdá, Iraque", region: "Oriente Médio", lat: 33.3152, lng: 44.3661 },
  // Ásia & Oceania
  { name: "Tóquio, Japão", region: "Ásia", lat: 35.6762, lng: 139.6503 },
  { name: "Quioto, Japão", region: "Ásia", lat: 35.0116, lng: 135.7681 },
  { name: "Pequim, China", region: "Ásia", lat: 39.9042, lng: 116.4074 },
  { name: "Xian (Exército de Terracota), China", region: "Ásia", lat: 34.3841, lng: 109.2785 },
  { name: "Seul, Coreia do Sul", region: "Ásia", lat: 37.5665, lng: 126.9780 },
  { name: "Nova Délhi, Índia", region: "Ásia", lat: 28.6139, lng: 77.2090 },
  { name: "Agra (Taj Mahal), Índia", region: "Ásia", lat: 27.1751, lng: 78.0421 },
  { name: "Angkor Wat, Camboja", region: "Ásia", lat: 13.4125, lng: 103.8670 },
  { name: "Singapura", region: "Ásia", lat: 1.3521, lng: 103.8198 },
  { name: "Sydney, Austrália", region: "Oceania", lat: -33.8688, lng: 151.2093 },
  { name: "Auckland, Nova Zelândia", region: "Oceania", lat: -36.8485, lng: 174.7633 },
  // Locais bem-humorados / absurdos
  { name: "Atlântida (Submersa)", region: "Oceano Atlântico", lat: 31.1500, lng: -24.2500, quirky: true },
  { name: "Quintal da Vovó", region: "Memória Afetiva", lat: -22.2500, lng: -45.7000, quirky: true },
  { name: "Polo Norte Magnético", region: "Ártico", lat: 86.4000, lng: -160.0000, quirky: true },
  { name: "Triângulo das Bermudas", region: "Atlântico Norte", lat: 25.0000, lng: -71.0000, quirky: true },
  { name: "Área 51 (Portão dos Fundos)", region: "Nevada", lat: 37.2431, lng: -115.7930, quirky: true },
  { name: "Ponto Nemo (Nada ao Redor)", region: "Pacífico Sul", lat: -48.8767, lng: -123.3933, quirky: true },
  { name: "Fila do Banco em Dia de Pagamento", region: "Purgatório", lat: -23.5489, lng: -46.6388, quirky: true },
];
