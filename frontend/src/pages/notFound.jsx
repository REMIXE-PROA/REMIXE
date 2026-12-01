import { useState } from "react";
import { Link } from "react-router-dom";
import Style from "../components/css/recuperarSenha.module.css";
import RemixeIcon from "../assets/Remixe_icon.png";
import { lerUsuarioLogado, obterRotaInicialPorPerfil } from "../utils/progressoCurso";

function NotFound() {
  const [usuario] = useState(lerUsuarioLogado);
  const destinoPrincipal = usuario ? obterRotaInicialPorPerfil(usuario) : "/";

  return (
    <div className={Style.pageWrapper}>
      <div className={Style.authCard}>
        <span className={Style.protocolPill}>
          <span className={Style.protocolDot} aria-hidden="true" />
          <span>ERRO 404 • PÁGINA NÃO ENCONTRADA</span>
        </span>

        <div className={Style.logoBox}>
          <img src={RemixeIcon} alt="REMIXE" />
        </div>

        <h1 className={Style.cardHeading}>Ops! Este caminho não existe</h1>
        <p className={Style.cardSub}>
          O endereço que você tentou acessar foi movido ou não está disponível na plataforma.
        </p>

        <Link
          to={destinoPrincipal}
          className={Style.primaryBtn}
          style={{ textDecoration: "none", marginTop: "8px" }}
        >
          <span>{usuario ? "Ir para a Plataforma" : "Voltar para o Início"}</span>
          <span aria-hidden="true">→</span>
        </Link>

        {!usuario && (
          <Link to="/login" className={Style.backLink}>
            Acessar minha conta
          </Link>
        )}
      </div>
    </div>
  );
}

export default NotFound;
