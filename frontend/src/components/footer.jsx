import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Style from "../components/css/footer.module.css";
import logo from "../assets/Remixe_icon.png";
import {
  lerUsuarioLogado,
  normalizarNivelAcesso,
  obterRotaInicialPorPerfil,
} from "../utils/progressoCurso";

function Footer() {
  const location = useLocation();
  const navigate = useNavigate();
  const [, setAuthTick] = useState(0);
  const usuario = lerUsuarioLogado();
  const estaLogado = Boolean(usuario);
  const nivel = normalizarNivelAcesso(usuario);
  const ehGestao = ["GESTOR", "ADMIN", "SUPER_ADMIN"].includes(nivel);
  const destinoLogo = estaLogado ? obterRotaInicialPorPerfil(usuario) : "/";

  useEffect(() => {
    const atualizarAuth = () => {
      setAuthTick((v) => v + 1);
    };
    window.addEventListener("storage", atualizarAuth);
    window.addEventListener("remixe-auth-changed", atualizarAuth);
    return () => {
      window.removeEventListener("storage", atualizarAuth);
      window.removeEventListener("remixe-auth-changed", atualizarAuth);
    };
  }, [location.pathname]);

  const irParaSecaoLanding = (sectionId) => {
    if (location.pathname === "/") {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    navigate(`/#${sectionId}`);
  };

  return (
    <div className={Style.footerContainer}>
      <footer className={Style.footer}>
        <div className={Style.footerTop}>
          <div className={Style.identity}>
            <Link to={destinoLogo} className={Style.brandContainer}>
              <img src={logo} alt="REMIXE Logo" className={Style.brandLogo} />
              <span className={Style.brand}>REMIXE</span>
            </Link>

            <p className={Style.frase}>Remixe seu jeito de aprender.</p>
            <p className={Style.subFrase}>
              Capacitação corporativa inteligente com cursos multimodais, biblioteca de conhecimento e certificação digital.
            </p>

            <div className={Style.socialMedia} aria-label="Redes sociais da REMIXE">
              <a
                href="https://www.linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className={Style.ball}
                aria-label="LinkedIn da REMIXE"
                title="LinkedIn"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect x="2" y="9" width="4" height="12" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
              </a>

              <a
                href="https://www.instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className={Style.ball}
                aria-label="Instagram da REMIXE"
                title="Instagram"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
            </div>
          </div>

          <div className={Style.links}>
            {!estaLogado ? (
              <>
                <div className={Style.linkCol}>
                  <p className={Style.footerTitle}>Plataforma</p>
                  <ul className={Style.footerNavbar}>
                    <li>
                      <button
                        type="button"
                        className={Style.footerLinkBtn}
                        onClick={() => irParaSecaoLanding("como-funciona")}
                      >
                        Como Funciona
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={Style.footerLinkBtn}
                        onClick={() => irParaSecaoLanding("resultados")}
                      >
                        Impacto &amp; IA
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={Style.footerLinkBtn}
                        onClick={() => irParaSecaoLanding("planos")}
                      >
                        Planos
                      </button>
                    </li>
                    <li>
                      <Link to="/CadastroEmpresa">Cadastrar Empresa</Link>
                    </li>
                  </ul>
                </div>

                <div className={Style.linkCol}>
                  <p className={Style.footerTitle}>Recursos</p>
                  <ul className={Style.footerNavbar}>
                    <li>
                      <Link to="/validar-certificado">Validar Certificado</Link>
                    </li>
                    <li>
                      <Link to="/login">Entrar no Portal</Link>
                    </li>
                    <li>
                      <Link to="/recuperar-senha">Recuperar Senha</Link>
                    </li>
                  </ul>
                </div>
              </>
            ) : (
              <>
                <div className={Style.linkCol}>
                  <p className={Style.footerTitle}>Navegação</p>
                  <ul className={Style.footerNavbar}>
                    <li>
                      <Link to="/selecaoCurso">Catálogo de Cursos</Link>
                    </li>
                    <li>
                      <Link to="/biblioteca">Biblioteca</Link>
                    </li>
                    <li>
                      <Link to="/meus-cursos">Meus Cursos</Link>
                    </li>
                  </ul>
                </div>

                <div className={Style.linkCol}>
                  <p className={Style.footerTitle}>Conta &amp; Portal</p>
                  <ul className={Style.footerNavbar}>
                    {ehGestao && (
                      <>
                        <li>
                          <Link to="/creator">Painel do Gestor</Link>
                        </li>
                        <li>
                          <Link to="/Informacoes">Criar Curso com IA</Link>
                        </li>
                      </>
                    )}
                    <li>
                      <Link to="/minha-conta">Minha Conta</Link>
                    </li>
                    <li>
                      <Link to="/validar-certificado">Validar Certificado</Link>
                    </li>
                  </ul>
                </div>
              </>
            )}
          </div>
        </div>

        <div className={Style.footerBottom}>
          <p className={Style.copyright}>
            &copy; 2026 REMIXE Tecnologia Educacional S.A. Todos os direitos reservados.
          </p>
          <span className={Style.bottomBadge}>Plataforma Corporativa</span>
        </div>
      </footer>
    </div>
  );
}

export default Footer;
