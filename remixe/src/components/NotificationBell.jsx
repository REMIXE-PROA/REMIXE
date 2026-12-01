import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Style from "./css/header.module.css";
import {
  buscarNotificacoesUsuario,
  lerNotificacoesLidas,
  salvarNotificacoesLidas,
} from "../utils/notificacoesApi";
import { flexionar } from "../utils/certificadosApi";

function NotificationBell({ usuario, aberto, onAlternar, onFechar }) {
  const location = useLocation();
  const navigate = useNavigate();
  const bellWrapRef = useRef(null);
  const ultimaAtualizacaoRef = useRef(0);

  const usuarioId = usuario?.id || null;
  const [notificacoes, setNotificacoes] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [filtro, setFiltro] = useState("todas"); // "todas" | "naoLidas"
  const [idsLidas, setIdsLidas] = useState(() => lerNotificacoesLidas(usuarioId));

  const recarregarNotificacoes = useCallback(
    async (silencioso = false) => {
      if (!usuario?.id) return;
      if (!silencioso) {
        setCarregando(true);
      }
      try {
        const lista = await buscarNotificacoesUsuario(usuario);
        ultimaAtualizacaoRef.current = Date.now();
        setNotificacoes(lista);
      } catch (err) {
        console.warn("Não foi possível atualizar notificações:", err);
      } finally {
        if (!silencioso) {
          setCarregando(false);
        }
      }
    },
    [usuario]
  );

  // Carrega ao montar, ao trocar de usuário ou ao mudar de rota (com intervalo mínimo de 20s)
  useEffect(() => {
    if (!usuarioId) return undefined;
    const agora = Date.now();
    if (agora - ultimaAtualizacaoRef.current < 20000 && ultimaAtualizacaoRef.current > 0) {
      return undefined;
    }

    let cancelado = false;
    buscarNotificacoesUsuario(usuario)
      .then((lista) => {
        if (cancelado) return;
        ultimaAtualizacaoRef.current = Date.now();
        setNotificacoes(lista);
      })
      .catch(() => {});

    return () => {
      cancelado = true;
    };
  }, [usuarioId, usuario, location.pathname]);

  // Fecha ao clicar fora ou pressionar Escape
  useEffect(() => {
    if (!aberto) return undefined;
    const aoClicarFora = (e) => {
      if (bellWrapRef.current && !bellWrapRef.current.contains(e.target)) {
        onFechar();
      }
    };
    const aoPressionarEsc = (e) => {
      if (e.key === "Escape") {
        onFechar();
      }
    };
    document.addEventListener("mousedown", aoClicarFora);
    window.addEventListener("keydown", aoPressionarEsc);
    return () => {
      document.removeEventListener("mousedown", aoClicarFora);
      window.removeEventListener("keydown", aoPressionarEsc);
    };
  }, [aberto, onFechar]);

  const naoLidasCount = useMemo(
    () => notificacoes.filter((n) => !idsLidas.has(n.id)).length,
    [notificacoes, idsLidas]
  );

  const listaExibida = useMemo(() => {
    if (filtro === "naoLidas") {
      return notificacoes.filter((n) => !idsLidas.has(n.id));
    }
    return notificacoes;
  }, [notificacoes, idsLidas, filtro]);

  const marcarComoLida = (id) => {
    if (!usuarioId || !id) return;
    setIdsLidas((prev) => {
      if (prev.has(id)) return prev;
      const prox = new Set(prev);
      prox.add(id);
      salvarNotificacoesLidas(usuarioId, prox);
      return prox;
    });
  };

  const marcarTodasComoLidas = () => {
    if (!usuarioId || notificacoes.length === 0) return;
    const prox = new Set(idsLidas);
    for (const item of notificacoes) {
      prox.add(item.id);
    }
    salvarNotificacoesLidas(usuarioId, prox);
    setIdsLidas(prox);
  };

  const abrirDestino = (item) => {
    marcarComoLida(item.id);
    onFechar();
    if (item.destino) {
      navigate(item.destino);
    }
  };

  const badgeTexto = naoLidasCount > 9 ? "9+" : String(naoLidasCount);

  return (
    <div className={Style.notifWrap} ref={bellWrapRef}>
      <button
        type="button"
        className={`${Style.notifBellBtn} ${aberto ? Style.notifBellBtnActive : ""}`}
        onClick={() => {
          const vaiAbrir = !aberto;
          onAlternar();
          if (vaiAbrir) {
            recarregarNotificacoes(notificacoes.length > 0);
          }
        }}
        aria-label={
          naoLidasCount > 0
            ? `Notificações (${naoLidasCount} não lidas)`
            : "Notificações"
        }
        aria-expanded={aberto}
        title="Notificações"
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>

        {naoLidasCount > 0 && (
          <span className={Style.notifBadge}>{badgeTexto}</span>
        )}
      </button>

      {aberto && (
        <div className={Style.notifMenu} role="region" aria-label="Central de notificações">
          <div className={Style.notifHeader}>
            <div className={Style.notifHeaderLeft}>
              <h3 className={Style.notifTitle}>Notificações</h3>
              {naoLidasCount > 0 && (
                <span className={Style.notifNewPill}>
                  {naoLidasCount} {flexionar(naoLidasCount, "nova", "novas")}
                </span>
              )}
            </div>

            <div className={Style.notifHeaderActions}>
              {naoLidasCount > 0 && (
                <button
                  type="button"
                  className={Style.notifActionLink}
                  onClick={marcarTodasComoLidas}
                >
                  Marcar lidas
                </button>
              )}
              <button
                type="button"
                className={Style.notifRefreshBtn}
                onClick={() => recarregarNotificacoes(false)}
                disabled={carregando}
                title="Atualizar notificações"
                aria-label="Atualizar notificações"
              >
                ↻
              </button>
            </div>
          </div>

          {notificacoes.length > 0 && (
            <div className={Style.notifFilterBar}>
              <button
                type="button"
                className={`${Style.notifFilterBtn} ${
                  filtro === "todas" ? Style.notifFilterBtnActive : ""
                }`}
                onClick={() => setFiltro("todas")}
              >
                Todas ({notificacoes.length})
              </button>
              <button
                type="button"
                className={`${Style.notifFilterBtn} ${
                  filtro === "naoLidas" ? Style.notifFilterBtnActive : ""
                }`}
                onClick={() => setFiltro("naoLidas")}
              >
                Não lidas ({naoLidasCount})
              </button>
            </div>
          )}

          <div className={Style.notifList}>
            {carregando && notificacoes.length === 0 ? (
              <div className={Style.notifEmpty}>Buscando novidades e prazos...</div>
            ) : listaExibida.length === 0 ? (
              <div className={Style.notifEmpty}>
                {notificacoes.length === 0
                  ? "Tudo em dia! Nenhum aviso pendente no momento."
                  : "Você já leu todas as notificações atuais."}
              </div>
            ) : (
              listaExibida.map((item) => {
                const lida = idsLidas.has(item.id);
                const classeTom =
                  item.tom === "urgente"
                    ? Style.notifIconUrgente
                    : item.tom === "alerta"
                    ? Style.notifIconAlerta
                    : item.tom === "novidade"
                    ? Style.notifIconNovidade
                    : item.tom === "conquista"
                    ? Style.notifIconConquista
                    : Style.notifIconAndamento;

                return (
                  <div
                    key={item.id}
                    className={`${Style.notifItem} ${!lida ? Style.notifItemUnread : ""}`}
                  >
                    <button
                      type="button"
                      className={Style.notifItemMain}
                      onClick={() => abrirDestino(item)}
                    >
                      <div className={`${Style.notifIconCircle} ${classeTom}`}>
                        {item.icone}
                      </div>
                      <div className={Style.notifItemBody}>
                        <div className={Style.notifItemTop}>
                          <span className={Style.notifTag}>{item.tag}</span>
                          {!lida && <span className={Style.unreadDot} title="Não lida" />}
                        </div>
                        <p className={Style.notifItemTitle}>{item.titulo}</p>
                        <p className={Style.notifItemMsg}>{item.mensagem}</p>
                        <span className={Style.notifItemCta}>{item.ctaTexto} →</span>
                      </div>
                    </button>

                    {!lida && (
                      <button
                        type="button"
                        className={Style.notifMarkOneBtn}
                        onClick={() => marcarComoLida(item.id)}
                        title="Marcar como lida"
                        aria-label={`Marcar "${item.titulo}" como lida`}
                      >
                        ✓
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
