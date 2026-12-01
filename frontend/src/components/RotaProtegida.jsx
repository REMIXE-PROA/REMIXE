import { useState, useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  lerUsuarioLogado,
  normalizarNivelAcesso,
  obterRotaInicialPorPerfil,
  usuarioPodeAcessarDestino,
} from "../utils/progressoCurso";

function useUsuarioSessao() {
  const [, setVersao] = useState(0);

  useEffect(() => {
    const sincronizar = () => {
      setVersao((v) => v + 1);
    };
    window.addEventListener("storage", sincronizar);
    window.addEventListener("remixe-auth-changed", sincronizar);
    return () => {
      window.removeEventListener("storage", sincronizar);
      window.removeEventListener("remixe-auth-changed", sincronizar);
    };
  }, []);

  return lerUsuarioLogado();
}

/**
 * Exige sessão autenticada (e perfil autorizado quando niveisPermitidos for informado).
 */
export function RotaPrivada({ children, niveisPermitidos = null }) {
  const usuario = useUsuarioSessao();
  const location = useLocation();

  if (!usuario) {
    const destinoOriginal = `${location.pathname}${location.search || ""}`;
    return <Navigate to="/login" replace state={{ from: destinoOriginal }} />;
  }

  if (Array.isArray(niveisPermitidos) && niveisPermitidos.length > 0) {
    const nivel = normalizarNivelAcesso(usuario);
    if (!niveisPermitidos.includes(nivel)) {
      return <Navigate to={obterRotaInicialPorPerfil(usuario)} replace />;
    }
  }

  return children;
}

/**
 * Restringe páginas exclusivas de pré-login (home, login, cadastro de empresa, recuperação)
 * redirecionando usuários já autenticados para sua área logada.
 */
export function RotaPreLogin({ children, redirectTo = null }) {
  const usuario = useUsuarioSessao();
  const location = useLocation();

  if (usuario) {
    if (redirectTo) {
      return <Navigate to={redirectTo} replace />;
    }
    const destino = location.state?.from;
    if (destino && usuarioPodeAcessarDestino(usuario, destino)) {
      return <Navigate to={destino} replace />;
    }
    return <Navigate to={obterRotaInicialPorPerfil(usuario)} replace />;
  }

  return children;
}
