function escaparRegex(texto) {
  return String(texto).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const EQUIVALENTES_ACENTO = {
  a: "[aáàâãä]",
  e: "[eéèêë]",
  i: "[iíìîï]",
  o: "[oóòôõö]",
  u: "[uúùûü]",
  c: "[cç]",
  n: "[nñ]",
};

export function criarRegexBusca(termoRaw) {
  const termo = String(termoRaw || "").trim();
  if (!termo) return null;

  const norm = termo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  let padrao = "";
  for (const ch of norm) {
    if (EQUIVALENTES_ACENTO[ch]) {
      padrao += EQUIVALENTES_ACENTO[ch];
    } else if (/\s/.test(ch)) {
      padrao += "\\s+";
    } else {
      padrao += escaparRegex(ch);
    }
  }

  try {
    return new RegExp(`(${padrao})`, "gi");
  } catch {
    return null;
  }
}

export function textoContemBusca(texto, regexBusca) {
  if (!regexBusca) return true;
  const flagsSemGlobal = regexBusca.flags.replace(/g/g, "");
  return new RegExp(regexBusca.source, flagsSemGlobal).test(String(texto || ""));
}

export function dividirTextoComDestaque(texto, regexBusca) {
  const str = String(texto || "");
  if (!regexBusca) return [{ texto: str, destaque: false }];

  const partes = str.split(regexBusca);
  const resultado = [];
  for (let i = 0; i < partes.length; i++) {
    const parte = partes[i];
    if (!parte) continue;
    // Grupos de captura em String.prototype.split caem sempre nos índices ímpares
    resultado.push({
      texto: parte,
      destaque: i % 2 === 1,
    });
  }
  return resultado.length > 0 ? resultado : [{ texto: str, destaque: false }];
}

export function parsearSlidesTexto(topicosSlides) {
  const texto = String(topicosSlides || "").trim();
  if (!texto) return [];

  const linhas = texto.split(/\r?\n/);
  const slides = [];
  let slideAtual = null;

  for (const linhaBruta of linhas) {
    const linha = linhaBruta.trim();
    if (!linha) continue;

    // Detecta cabeçalhos numerados ("1. Título" ou duplicados "1. 1. Título")
    const matchTitulo = /^\d+\.\s*(?:\d+\.\s*)?(.+)$/.exec(linha);
    const ehMarcador = /^[•\-*]\s+/.test(linha);

    if (matchTitulo && !ehMarcador) {
      if (slideAtual) {
        slides.push(slideAtual);
      }
      slideAtual = {
        numero: slides.length + 1,
        titulo: matchTitulo[1].trim(),
        itens: [],
      };
      continue;
    }

    const textoLimpo = linha.replace(/^[•\-*]\s+/, "").trim();
    if (!slideAtual) {
      slideAtual = {
        numero: slides.length + 1,
        titulo: `Tópico ${slides.length + 1}`,
        itens: [textoLimpo],
      };
    } else {
      slideAtual.itens.push(textoLimpo);
    }
  }

  if (slideAtual) {
    slides.push(slideAtual);
  }

  return slides;
}
