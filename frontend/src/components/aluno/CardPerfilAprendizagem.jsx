import {
    MODALIDADES_APRENDIZAGEM,
    obterMetaModalidade,
    formatarTempoEngajamento,
} from "../../utils/telemetriaAprendizagem";
import IconeModalidade from "../common/IconeModalidade";

export default function CardPerfilAprendizagem({
    perfil,
    compacto = false,
    titulo = "Meu Perfil de Aprendizagem Multimodal",
}) {
    const formatoDominante = perfil?.formatoPreferido || "EM_DESCOBERTA";
    const meta = obterMetaModalidade(formatoDominante);
    const percentualDominante = Number(perfil?.percentualDominante || 0);
    const totalSegundos = Number(perfil?.totalSegundosEngajamento || 0);
    const distribuicao = perfil?.distribuicao || {};
    const emDescoberta = formatoDominante === "EM_DESCOBERTA" || totalSegundos < 15;

    return (
        <section
            style={{
                background: "var(--rx-bg-surface, #FFFFFF)",
                border: "1px solid var(--rx-border-subtle, #E2E8F0)",
                borderRadius: "18px",
                padding: compacto ? "18px 20px" : "22px 24px",
                boxShadow: "0 6px 20px rgba(15, 23, 42, 0.04)",
                display: "flex",
                flexDirection: "column",
                gap: "16px",
            }}
        >
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "14px",
                    flexWrap: "wrap",
                }}
            >
                <div>
                    <div
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "4px 10px",
                            borderRadius: "999px",
                            background: "#ECFDF5",
                            border: "1px solid #A7F3D0",
                            color: "#065F46",
                            fontSize: "0.72rem",
                            fontWeight: "800",
                            letterSpacing: "0.04em",
                            textTransform: "uppercase",
                            marginBottom: "8px",
                        }}
                    >
                        Inteligência Adaptativa REMIXE
                    </div>
                    <h3
                        style={{
                            margin: 0,
                            fontSize: compacto ? "1.05rem" : "1.18rem",
                            fontWeight: "800",
                            color: "var(--rx-text-primary, #0F172A)",
                        }}
                    >
                        {titulo}
                    </h3>
                    <p
                        style={{
                            margin: "4px 0 0",
                            fontSize: "0.86rem",
                            color: "var(--rx-text-muted, #64748B)",
                            lineHeight: "1.45",
                        }}
                    >
                        {meta.dicaEstudo}
                    </p>
                </div>

                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        padding: "12px 16px",
                        borderRadius: "14px",
                        background: meta.fundo,
                        border: `1px solid ${meta.borda}`,
                        minWidth: "220px",
                    }}
                >
                    <IconeModalidade formato={formatoDominante} size={24} color={meta.cor} />
                    <div>
                        <div
                            style={{
                                fontSize: "0.72rem",
                                fontWeight: "700",
                                textTransform: "uppercase",
                                letterSpacing: "0.04em",
                                color: meta.cor,
                            }}
                        >
                            Recurso Preferido
                        </div>
                        <div
                            style={{
                                fontSize: "1rem",
                                fontWeight: "800",
                                color: "#0F172A",
                                marginTop: "2px",
                            }}
                        >
                            {emDescoberta
                                ? "Calibrando seu perfil..."
                                : `${perfil?.rotuloFormato || meta.rotulo} (${percentualDominante}%)`}
                        </div>
                        <div
                            style={{
                                fontSize: "0.78rem",
                                fontWeight: "600",
                                color: "#475569",
                                marginTop: "2px",
                            }}
                        >
                            Estilo: {perfil?.estiloCognitivo || meta.estiloCognitivo}
                            {totalSegundos > 0 ? ` • ${formatarTempoEngajamento(totalSegundos)} ativos` : ""}
                        </div>
                    </div>
                </div>
            </div>

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                    gap: "10px",
                }}
            >
                {MODALIDADES_APRENDIZAGEM.map((item) => {
                    const pct = Math.max(0, Math.min(100, Number(distribuicao[item.id] || 0)));
                    const ehFavorito = !emDescoberta && item.id === formatoDominante;
                    return (
                        <div
                            key={item.id}
                            style={{
                                padding: "10px 12px",
                                borderRadius: "12px",
                                border: ehFavorito
                                    ? `1.5px solid ${item.cor}`
                                    : "1px solid var(--rx-border-subtle, #E2E8F0)",
                                background: ehFavorito
                                    ? item.fundo
                                    : "var(--rx-bg-subtle, #F8FAFC)",
                                display: "flex",
                                flexDirection: "column",
                                gap: "6px",
                            }}
                        >
                            <div
                                style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    fontSize: "0.8rem",
                                    fontWeight: "700",
                                    color: ehFavorito ? item.cor : "var(--rx-text-secondary, #334155)",
                                }}
                            >
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                    <IconeModalidade
                                        formato={item.id}
                                        size={14}
                                        color={ehFavorito ? item.cor : "#64748B"}
                                    />
                                    {item.rotuloCurto}
                                    {ehFavorito ? " (Preferido)" : ""}
                                </span>
                                <span>{pct}%</span>
                            </div>
                            <div
                                style={{
                                    width: "100%",
                                    height: "6px",
                                    borderRadius: "999px",
                                    background: "rgba(148, 163, 184, 0.22)",
                                    overflow: "hidden",
                                }}
                            >
                                <div
                                    style={{
                                        width: `${pct}%`,
                                        height: "100%",
                                        borderRadius: "999px",
                                        background: item.cor,
                                        transition: "width 0.35s ease",
                                    }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
