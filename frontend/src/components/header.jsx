import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Style from "../components/css/header.module.css";
import logo from "../assets/REMIXE Logo.png";
import NotificationBell from "./NotificationBell";
import { EVENTO_TEMA, alternarTema, obterTemaAtual } from "../utils/theme";
import { ROTULOS_DEPARTAMENTO } from "../utils/usuarioUtils";
import { lerUsuarioLogado, obterRotaInicialPorPerfil } from "../utils/progressoCurso";
import {
    obterUidAluno,
    lerAulasFavoritas,
    lerTodasNotasAulas,
    lerGamificacao,
    calcularStreakDias,
    EVENTO_ALUNO_STORAGE,
} from "../utils/alunoStorage";

function normalizarNivelAcesso(usuario) {
    if (!usuario) return null;
    const nivel = String(usuario.nivelAcesso || "").toUpperCase();
    if (["ALUNO", "GESTOR", "ADMIN", "SUPER_ADMIN"].includes(nivel)) {
        return nivel;
    }
    if (usuario.admin === true) {
        return "ADMIN";
    }
    return "ALUNO";
}

function obterIniciais(nome) {
    if (!nome) return "RX";
    const partes = String(nome).trim().split(/\s+/);
    if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function obterInfoCargo(nivel) {
    switch (nivel) {
        case "SUPER_ADMIN":
            return { label: "Super Admin", badgeClass: Style.roleSuperAdmin };
        case "ADMIN":
            return { label: "Admin", badgeClass: Style.roleAdmin };
        case "GESTOR":
            return { label: "Gestor", badgeClass: Style.roleGestor };
        case "ALUNO":
        default:
            return { label: "Colaborador", badgeClass: Style.roleAluno };
    }
}

function BotaoTema({ tema, onAlternar }) {
    const escuro = tema === "dark";
    return (
        <button
            type="button"
            className={`${Style.themeToggleBtn} ${escuro ? Style.themeToggleBtnDark : ""}`}
            onClick={onAlternar}
            aria-label={escuro ? "Ativar tema claro" : "Ativar tema escuro"}
            aria-pressed={escuro}
            title={escuro ? "Mudar para tema claro" : "Mudar para tema escuro"}
        >
            {escuro ? (
                <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2" />
                    <path d="M12 20v2" />
                    <path d="m4.93 4.93 1.41 1.41" />
                    <path d="m17.66 17.66 1.41 1.41" />
                    <path d="M2 12h2" />
                    <path d="M20 12h2" />
                    <path d="m6.34 17.66-1.41 1.41" />
                    <path d="m19.07 4.93-1.41 1.41" />
                </svg>
            ) : (
                <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
            )}
        </button>
    );
}

function Header() {
    const location = useLocation();
    const navigate = useNavigate();
    const menuRef = useRef(null);

    const [, setAuthTick] = useState(0);
    const [menuAberto, setMenuAberto] = useState(false);
    const [notifAberto, setNotifAberto] = useState(false);
    const [tema, setTema] = useState(obterTemaAtual);

    useEffect(() => {
        const sincronizarAuth = () => {
            setAuthTick((v) => v + 1);
            setNotifAberto(false);
            setMenuAberto(false);
            setTema(obterTemaAtual());
        };
        const sincronizarTema = () => {
            setTema(obterTemaAtual());
        };
        const sincronizarDadosAluno = () => {
            setAuthTick((v) => v + 1);
        };

        sincronizarAuth();
        window.addEventListener("storage", sincronizarAuth);
        window.addEventListener("remixe-auth-changed", sincronizarAuth);
        window.addEventListener(EVENTO_ALUNO_STORAGE, sincronizarDadosAluno);
        window.addEventListener(EVENTO_TEMA, sincronizarTema);
        return () => {
            window.removeEventListener("storage", sincronizarAuth);
            window.removeEventListener("remixe-auth-changed", sincronizarAuth);
            window.removeEventListener(EVENTO_ALUNO_STORAGE, sincronizarDadosAluno);
            window.removeEventListener(EVENTO_TEMA, sincronizarTema);
        };
    }, [location.pathname]);

    const handleAlternarTema = () => {
        setTema(alternarTema());
    };

    useEffect(() => {
        const fecharAoClicarFora = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setMenuAberto(false);
            }
        };
        const fecharNoEsc = (e) => {
            if (e.key === "Escape") {
                setMenuAberto(false);
            }
        };
        document.addEventListener("mousedown", fecharAoClicarFora);
        window.addEventListener("keydown", fecharNoEsc);
        return () => {
            document.removeEventListener("mousedown", fecharAoClicarFora);
            window.removeEventListener("keydown", fecharNoEsc);
        };
    }, []);

    const usuario = lerUsuarioLogado();
    const path = location.pathname.toLowerCase();
    const estaLogado = Boolean(usuario);
    const nivel = normalizarNivelAcesso(usuario);
    const destinoLogo = estaLogado ? obterRotaInicialPorPerfil(usuario) : "/";

    const sair = () => {
        localStorage.removeItem("usuarioLogado");
        localStorage.removeItem("remixe_usuario");
        if (typeof sessionStorage !== "undefined") {
            sessionStorage.removeItem("remixeModoGestao");
        }
        setAuthTick((v) => v + 1);
        setMenuAberto(false);
        setNotifAberto(false);
        window.dispatchEvent(new Event("remixe-auth-changed"));
        navigate("/login", { replace: true });
    };

    const irParaSecaoLanding = (sectionId) => {
        if (path === "/") {
            const el = document.getElementById(sectionId);
            if (el) {
                el.scrollIntoView({ behavior: "smooth" });
                return;
            }
        }
        navigate(`/#${sectionId}`);
    };

    const irParaTopoOuHome = (e) => {
        if (path === "/") {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    };

    // =========================================================================
    // ESTADO 1: ANTES DO LOGIN (visitante não autenticado)
    // =========================================================================
    if (!estaLogado) {
        const ehHomePreLogin = path === "/";
        return (
            <>
                {ehHomePreLogin && (
                    <div className={Style.headerHomeSpacer} aria-hidden="true" />
                )}
                <header
                    className={`${Style.header} ${
                        ehHomePreLogin ? Style.headerHomeFixed : ""
                    }`}
                >
                    <div className={Style.leftSection}>
                        <Link
                            to="/"
                            className={Style.brandContainer}
                            onClick={irParaTopoOuHome}
                        >
                            <img src={logo} alt="REMIXE Logo" />
                            <p className={Style.brand}>REMIXE</p>
                        </Link>
                    </div>

                    <nav className={Style.navContainer} aria-label="Navegação pública">
                        <ul className={Style.navbar}>
                            <li>
                                <Link to="/" onClick={irParaTopoOuHome}>
                                    Início
                                </Link>
                            </li>
                            <li>
                                <button
                                    type="button"
                                    className={Style.navSectionBtn}
                                    onClick={() => irParaSecaoLanding("como-funciona")}
                                >
                                    Como funciona
                                </button>
                            </li>
                            <li>
                                <button
                                    type="button"
                                    className={Style.navSectionBtn}
                                    onClick={() => irParaSecaoLanding("planos")}
                                >
                                    Planos
                                </button>
                            </li>
                            <li>
                                <Link to="/cadastrar-empresa">Cadastrar Empresa</Link>
                            </li>
                        </ul>
                    </nav>

                    <div className={Style.publicActions}>
                        <BotaoTema tema={tema} onAlternar={handleAlternarTema} />
                        <Link to="/login?modo=cadastro" className={Style.signupLinkBtn}>
                            Cadastre-se
                        </Link>
                        <Link to="/login" className={Style.loginButton}>
                            Entrar
                        </Link>
                    </div>
                </header>
            </>
        );
    }

    // =========================================================================
    // ESTADO 2: DEPOIS DO LOGIN (muda conforme o nível de acesso do usuário)
    // =========================================================================
    const ativoCatalogo =
        path === "/catalogo" ||
        path === "/selecaocurso" ||
        path === "/aula" ||
        path === "/course" ||
        path === "/curso" ||
        path === "/presentation";
    const ativoMeusCursos =
        path === "/meus-cursos" || path === "/meuscursos";
    const ativoBiblioteca = path === "/biblioteca";
    const ativoEquipe =
        path === "/equipe" ||
        path === "/cadastrofuncionario" ||
        path === "/cadastro-funcionario" ||
        path === "/funcionarios" ||
        path === "/aprovacoes";
    const ativoPainel = path === "/gestao" || path === "/creator" || ativoEquipe;
    const ativoCriar =
        path === "/estudio-ia" ||
        path === "/criar-curso" ||
        path === "/informacoes" ||
        path === "/modulo" ||
        path === "/edicao" ||
        path === "/finalizacao";

    const ehGestor = nivel === "GESTOR";
    const ehAdmin = nivel === "ADMIN";
    const ehSuperAdmin = nivel === "SUPER_ADMIN";

    const podeVerPainelGestao = ehGestor || ehAdmin || ehSuperAdmin;
    const podeEditarConteudo = ehAdmin || ehSuperAdmin;

    const nomeEmpresa =
        usuario?.empresa?.nomeFantasia ||
        usuario?.empresa?.razaoSocial ||
        (ehSuperAdmin ? "Administração Global" : "Organização REMIXE");

    const infoCargo = obterInfoCargo(nivel);
    const nomeUsuario = usuario?.nome || "Usuário REMIXE";
    const fotoPerfil = usuario?.fotoPerfil || usuario?.avatarUrl || "";
    const setorLabel =
        ROTULOS_DEPARTAMENTO[usuario?.departamento] || usuario?.departamento || "";
    const ativoConta = path === "/minha-conta" || path === "/minhaconta";
    const ativoValidar = path.startsWith("/validar-certificado");
    const abaUrlAtual = new URLSearchParams(location.search).get("aba");
    const uidAluno = obterUidAluno(usuario);
    const favoritasNotasCount =
        lerAulasFavoritas(uidAluno).length + Object.keys(lerTodasNotasAulas(uidAluno)).length;
    const gamiPerfil = lerGamificacao(uidAluno);
    const xpUsuario = gamiPerfil?.xp || 0;
    const streakDias = gamiPerfil ? calcularStreakDias(gamiPerfil.diasEstudo) : 0;

    return (
        <header className={Style.header}>
            {/* ESQUERDA: LOGO (VOLTA PARA SELEÇÃO DE CURSO) + EMPRESA */}
            <div className={Style.leftSection}>
                <Link to={destinoLogo} className={Style.brandContainer}>
                    <img src={logo} alt="REMIXE Logo" />
                    <p className={Style.brand}>REMIXE</p>
                </Link>

                <span className={Style.brandDivider} aria-hidden="true" />

                <div className={Style.companyTag} title={nomeEmpresa}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 21h18" />
                        <path d="M5 21V7l8-4v18" />
                        <path d="M19 21V11l-6-4" />
                        <path d="M9 9v.01" />
                        <path d="M9 13v.01" />
                        <path d="M9 17v.01" />
                    </svg>
                    <span className={Style.companyTagText}>{nomeEmpresa}</span>
                </div>
            </div>

            {/* CENTRO: NAVEGAÇÃO CONFORME O NÍVEL DE ACESSO */}
            <nav className={Style.navContainer} aria-label={`Navegação de ${infoCargo.label}`}>
                <ul className={Style.navbarGestao}>
                    {/* Todos os usuários logados têm acesso ao catálogo para consumir cursos */}
                    <li>
                        <Link
                            to="/catalogo"
                            className={`${Style.navPill} ${ativoCatalogo ? Style.navPillActive : ""}`}
                        >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                            </svg>
                            <span>Cursos</span>
                        </Link>
                    </li>

                    <li>
                        <Link
                            to="/meus-cursos"
                            className={`${Style.navPill} ${ativoMeusCursos ? Style.navPillActive : ""}`}
                        >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                                <path d="M6 12v5c3 3 9 3 12 0v-5" />
                            </svg>
                            <span>Meu Aprendizado</span>
                        </Link>
                    </li>

                    <li>
                        <Link
                            to="/biblioteca"
                            className={`${Style.navPill} ${ativoBiblioteca ? Style.navPillActive : ""}`}
                        >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="m16 6 4 14" />
                                <path d="M12 6v14" />
                                <path d="M8 8v12" />
                                <path d="M4 4v16" />
                            </svg>
                            <span>Biblioteca</span>
                        </Link>
                    </li>

                    {/* GESTOR (espectador), ADMIN e SUPER_ADMIN */}
                    {podeVerPainelGestao && (
                        <li>
                            <Link
                                to="/gestao"
                                className={`${Style.navPill} ${ativoPainel ? Style.navPillActive : ""}`}
                            >
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                                </svg>
                                <span>
                                    {ehSuperAdmin
                                        ? "Dashboard"
                                        : ehAdmin
                                        ? "Dashboard"
                                        : "Painel Gestor"}
                                </span>
                            </Link>
                        </li>
                    )}

                    {/* Apenas ADMIN e SUPER_ADMIN criam ou editam cursos */}
                    {podeEditarConteudo && (
                        <li>
                            <Link
                                to="/estudio-ia"
                                className={`${Style.navPillCta} ${ativoCriar ? Style.navPillCtaActive : ""}`}
                            >
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="12" y1="5" x2="12" y2="19" />
                                    <line x1="5" y1="12" x2="19" y2="12" />
                                </svg>
                                <span>Criar Curso IA</span>
                            </Link>
                        </li>
                    )}
                </ul>
            </nav>

            {/* DIREITA: CÁPSULA UNIFICADA (TEMA + NOTIFICAÇÕES + AVATAR) */}
            <div className={Style.rightSection}>
                <div className={Style.actionsPill}>
                    <BotaoTema tema={tema} onAlternar={handleAlternarTema} />
                    <NotificationBell
                        key={usuario?.id || "anon"}
                        usuario={usuario}
                        aberto={notifAberto}
                        onAlternar={() => {
                            setMenuAberto(false);
                            setNotifAberto((aberto) => !aberto);
                        }}
                        onFechar={() => setNotifAberto(false)}
                    />

                    <div style={{ position: "relative", display: "inline-flex" }} ref={menuRef}>
                        <button
                            type="button"
                            className={`${Style.avatarTriggerBtn} ${menuAberto ? Style.avatarTriggerBtnActive : ""}`}
                            onClick={() => {
                                setNotifAberto(false);
                                setMenuAberto((aberto) => !aberto);
                            }}
                            aria-expanded={menuAberto}
                            aria-label={`Menu de perfil de ${nomeUsuario}`}
                            title={`${nomeUsuario} • ${infoCargo.label}`}
                        >
                            <div className={Style.avatarCircle}>
                                {fotoPerfil ? (
                                    <img
                                        src={fotoPerfil}
                                        alt={nomeUsuario}
                                        className={Style.avatarPhoto}
                                    />
                                ) : (
                                    obterIniciais(nomeUsuario)
                                )}
                            </div>
                        </button>

                        {menuAberto && (
                            <div className={Style.profileMenu} role="menu" aria-label="Menu do usuário">
                                <div className={Style.menuHeader}>
                                    <div className={Style.menuIdentityRow}>
                                        <div className={Style.menuAvatarWrap}>
                                            <div className={Style.menuAvatarLg}>
                                                {fotoPerfil ? (
                                                    <img
                                                        src={fotoPerfil}
                                                        alt={nomeUsuario}
                                                        className={Style.avatarPhoto}
                                                    />
                                                ) : (
                                                    obterIniciais(nomeUsuario)
                                                )}
                                            </div>
                                            <span className={Style.menuOnlineDot} aria-hidden="true" />
                                        </div>

                                        <div className={Style.menuIdentityText}>
                                            <p className={Style.menuFullName} title={nomeUsuario}>
                                                {nomeUsuario}
                                            </p>
                                            {usuario?.email && (
                                                <p className={Style.menuEmail} title={usuario.email}>
                                                    {usuario.email}
                                                </p>
                                            )}
                                            <p className={Style.menuCompanyLine} title={nomeEmpresa}>
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                    <path d="M3 21h18" />
                                                    <path d="M5 21V7l8-4v18" />
                                                    <path d="M19 21V11l-6-4" />
                                                </svg>
                                                <span>{nomeEmpresa}</span>
                                            </p>
                                        </div>
                                    </div>

                                    <div className={Style.menuMetaRow}>
                                        <span className={`${Style.roleBadge} ${infoCargo.badgeClass}`}>
                                            {infoCargo.label}
                                        </span>
                                        {setorLabel && (
                                            <span className={Style.menuInfoTag}>
                                                {setorLabel}
                                            </span>
                                        )}
                                        {usuario?.empresa?.plano && (
                                            <span className={Style.menuInfoTag}>
                                                Plano {usuario.empresa.plano}
                                            </span>
                                        )}
                                        {xpUsuario > 0 && (
                                            <span className={Style.menuInfoTag}>
                                                ⚡ {xpUsuario} XP{streakDias > 0 ? ` • 🔥 ${streakDias}d` : ""}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className={Style.menuLinks}>
                                    <Link
                                        to="/meus-cursos?aba=certificados"
                                        className={`${Style.menuLinkItem} ${
                                            ativoMeusCursos && abaUrlAtual === "certificados"
                                                ? Style.menuLinkItemActive
                                                : ""
                                        }`}
                                        onClick={() => setMenuAberto(false)}
                                    >
                                        <span className={Style.menuLinkIcon} aria-hidden="true">
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                                <circle cx="12" cy="8" r="6" />
                                                <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
                                            </svg>
                                        </span>
                                        <span>Meus Certificados</span>
                                    </Link>

                                    <Link
                                        to="/meus-cursos?aba=favoritas"
                                        className={`${Style.menuLinkItem} ${
                                            ativoMeusCursos && abaUrlAtual === "favoritas"
                                                ? Style.menuLinkItemActive
                                                : ""
                                        }`}
                                        onClick={() => setMenuAberto(false)}
                                    >
                                        <span className={Style.menuLinkIcon} aria-hidden="true">
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                                            </svg>
                                        </span>
                                        <span>Favoritas &amp; Anotações</span>
                                        {favoritasNotasCount > 0 && (
                                            <span className={Style.menuLinkCountPill}>
                                                {favoritasNotasCount}
                                            </span>
                                        )}
                                    </Link>

                                    <Link
                                        to="/meus-cursos?aba=conquistas"
                                        className={`${Style.menuLinkItem} ${
                                            ativoMeusCursos && abaUrlAtual === "conquistas"
                                                ? Style.menuLinkItemActive
                                                : ""
                                        }`}
                                        onClick={() => setMenuAberto(false)}
                                    >
                                        <span className={Style.menuLinkIcon} aria-hidden="true">
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                                                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                                                <path d="M4 22h16" />
                                                <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                                                <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                                                <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                                            </svg>
                                        </span>
                                        <span>Conquistas &amp; Quizzes</span>
                                        {xpUsuario > 0 && (
                                            <span className={Style.menuLinkCountPill}>
                                                {xpUsuario} XP
                                            </span>
                                        )}
                                    </Link>

                                    <Link
                                        to="/validar-certificado"
                                        className={`${Style.menuLinkItem} ${ativoValidar ? Style.menuLinkItemActive : ""}`}
                                        onClick={() => setMenuAberto(false)}
                                    >
                                        <span className={Style.menuLinkIcon} aria-hidden="true">
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                                <path d="m9 12 2 2 4-4" />
                                            </svg>
                                        </span>
                                        <span>Validar Certificado</span>
                                    </Link>

                                    {podeEditarConteudo && (
                                        <Link
                                            to="/gestao#painel-feedbacks-gestor"
                                            className={`${Style.menuLinkItem} ${
                                                ativoPainel && location.hash === "#painel-feedbacks-gestor"
                                                    ? Style.menuLinkItemActive
                                                    : ""
                                            }`}
                                            onClick={() => setMenuAberto(false)}
                                        >
                                            <span className={Style.menuLinkIcon} aria-hidden="true">
                                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                                                    <line x1="4" y1="22" x2="4" y2="15" />
                                                </svg>
                                            </span>
                                            <span>Reportes de Materiais</span>
                                        </Link>
                                    )}

                                    {ehSuperAdmin && (
                                        <Link
                                            to="/equipe"
                                            className={`${Style.menuLinkItem} ${ativoEquipe ? Style.menuLinkItemActive : ""}`}
                                            onClick={() => setMenuAberto(false)}
                                        >
                                            <span className={Style.menuLinkIcon} aria-hidden="true">
                                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                                    <circle cx="9" cy="7" r="4" />
                                                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                                                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                                                </svg>
                                            </span>
                                            <span>Gestão de Equipe &amp; Acessos</span>
                                        </Link>
                                    )}

                                    <Link
                                        to="/minha-conta"
                                        className={`${Style.menuLinkItem} ${ativoConta ? Style.menuLinkItemActive : ""}`}
                                        onClick={() => setMenuAberto(false)}
                                    >
                                        <span className={Style.menuLinkIcon} aria-hidden="true">
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                                                <circle cx="12" cy="7" r="4" />
                                            </svg>
                                        </span>
                                        <span>Minha Conta &amp; Senha</span>
                                    </Link>
                                </div>

                                <div className={Style.menuDivider} />

                                <button
                                    type="button"
                                    onClick={sair}
                                    className={Style.menuLogoutBtn}
                                >
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                                        <polyline points="16 17 21 12 16 7" />
                                        <line x1="21" y1="12" x2="9" y2="12" />
                                    </svg>
                                    <span>Sair da plataforma</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
}

export default Header;
