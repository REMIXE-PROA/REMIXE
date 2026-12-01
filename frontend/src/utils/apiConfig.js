function resolverUrlBackend() {
  const envUrl = import.meta?.env?.VITE_API_URL;
  if (envUrl && String(envUrl).trim()) {
    return String(envUrl).trim().replace(/\/+$/, "");
  }
  if (typeof window !== "undefined" && window.location) {
    const host = window.location.hostname || "";
    const ehLocalhostPuro = host === "localhost" || host === "127.0.0.1";
    if (!ehLocalhostPuro) {
      // Quando acessado via VS Code Dev Tunnels (*.devtunnels.ms), ngrok ou IP da rede local,
      // roteia automaticamente pelo proxy "/api" do Vite na mesma origem (porta 5173)
      return `${window.location.origin}/api`.replace(/\/+$/, "");
    }
  }
  return "http://localhost:8080";
}

export const URL_BACKEND = resolverUrlBackend();

export const URL_FRONTEND = String(
  import.meta?.env?.VITE_FRONTEND_URL ||
    (typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "http://localhost:5173")
).replace(/\/+$/, "");

export const MODO_DEMO =
  String(import.meta?.env?.VITE_DEMO_MODE ?? "true").toLowerCase() !== "false";

export const MENSAGEM_ERRO_CONEXAO =
  "Não foi possível conectar ao servidor no momento. Verifique sua conexão e tente novamente.";

/**
 * Normaliza qualquer URL de capa, vídeo, PDF, slide ou áudio para funcionar
 * em Localhost, Dev Tunnels (/api) e Nuvem (Vercel + AWS/Azure), mesmo que
 * o registro no banco tenha sido salvo com "http://localhost:8080/download?arquivo=...".
 */
export function resolverUrlMidia(caminhoOuUrl) {
  if (!caminhoOuUrl || typeof caminhoOuUrl !== "string") return "";
  const limpa = caminhoOuUrl.trim();
  if (!limpa) return "";
  if (
    limpa.startsWith("data:") ||
    limpa.startsWith("blob:") ||
    limpa.startsWith("/assets/") ||
    limpa.startsWith("/src/")
  ) {
    return limpa;
  }

  const idxDownload = limpa.indexOf("/download?arquivo=");
  if (idxDownload >= 0) {
    return `${URL_BACKEND}${limpa.substring(idxDownload)}`;
  }

  if (
    limpa.startsWith("http://localhost:8080/") ||
    limpa.startsWith("http://127.0.0.1:8080/")
  ) {
    const idxBarra = limpa.indexOf("/", 8);
    return `${URL_BACKEND}${limpa.substring(idxBarra)}`;
  }

  if (limpa.startsWith("/download?") || limpa.startsWith("/arquivos/")) {
    return `${URL_BACKEND}${limpa}`;
  }

  if (limpa.startsWith("http://") || limpa.startsWith("https://")) {
    return limpa;
  }

  return `${URL_BACKEND}/download?arquivo=${encodeURIComponent(limpa)}`;
}

export function obterTokenSessao() {
  if (typeof localStorage === "undefined") return null;
  try {
    const bruto =
      localStorage.getItem("usuarioLogado") ||
      localStorage.getItem("remixe_usuario");
    if (!bruto) return null;
    const usuario = JSON.parse(bruto);
    return usuario?.token || null;
  } catch {
    return null;
  }
}

export function obterHeadersAuth(headersExtras = {}) {
  const token = obterTokenSessao();
  if (!token) return { ...headersExtras };
  return {
    Authorization: `Bearer ${token}`,
    ...headersExtras,
  };
}

// Injeta automaticamente o Bearer token em todas as requisições para o URL_BACKEND
if (typeof window !== "undefined" && typeof window.fetch === "function" && !window.__remixeFetchPatched) {
  window.__remixeFetchPatched = true;
  const fetchOriginal = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const urlStr = typeof input === "string" ? input : input?.url || "";
    if (urlStr.startsWith(URL_BACKEND)) {
      const token = obterTokenSessao();
      if (token) {
        const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
        if (!headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${token}`);
        }
        return fetchOriginal(input, { ...init, headers });
      }
    }
    return fetchOriginal(input, init);
  };
}
