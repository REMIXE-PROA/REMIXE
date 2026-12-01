package com.remixe.remixe.service;

import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class ProgressoCriacaoCursoService {

    private static final long EXPIRACAO_MS = 2 * 60 * 60 * 1000L;
    private static final int MAX_JOBS_SIMULTANEOS = 2;

    public record EstadoCriacaoCurso(
            String jobId,
            int percentual,
            String etapa,
            String mensagem,
            Integer totalModulos,
            Integer modulosProcessados,
            String tituloCurso,
            String tipoFonte,
            boolean concluido,
            boolean erro,
            long atualizadoEm,
            long iniciadoEm,
            Integer duracaoVideoSegundos,
            Integer estimativaRestanteSegundos,
            Long cursoId
    ) {
    }

    private final Map<String, EstadoCriacaoCurso> estados = new ConcurrentHashMap<>();
    private final AtomicInteger threadSeq = new AtomicInteger(1);
    private final ThreadPoolExecutor executor = new ThreadPoolExecutor(
            MAX_JOBS_SIMULTANEOS,
            MAX_JOBS_SIMULTANEOS,
            60L,
            TimeUnit.SECONDS,
            new LinkedBlockingQueue<>(),
            runnable -> {
                Thread t = new Thread(runnable, "remixe-curso-async-" + threadSeq.getAndIncrement());
                t.setDaemon(true);
                return t;
            }
    );

    public void executarEmBackground(String jobId, Runnable tarefa) {
        if (jobId != null && !jobId.isBlank() && executor.getActiveCount() >= MAX_JOBS_SIMULTANEOS) {
            int posicaoFila = executor.getQueue().size() + 1;
            atualizar(
                    jobId,
                    5,
                    "NA_FILA",
                    "Na fila de processamento (" + posicaoFila + "º da fila — aguardando liberação do motor de IA)...",
                    null,
                    0,
                    null
            );
        }
        executor.submit(() -> {
            try {
                tarefa.run();
            } catch (Throwable t) {
                Throwable causa = t;
                while (causa.getCause() != null && causa.getCause() != causa) {
                    causa = causa.getCause();
                }
                String msg = (causa.getMessage() != null && !causa.getMessage().isBlank())
                        ? causa.getMessage()
                        : t.getMessage();
                falhar(jobId, msg);
            }
        });
    }

    public void iniciar(String jobId, String tipoFonte, Integer totalModulos, String mensagem) {
        if (jobId == null || jobId.isBlank()) return;
        limparAntigos();
        EstadoCriacaoCurso existente = estados.get(jobId);
        long agora = System.currentTimeMillis();
        long inicio = (existente != null && !existente.concluido()) ? existente.iniciadoEm() : agora;
        Integer duracaoPreservada = (existente != null && !existente.concluido()) ? existente.duracaoVideoSegundos() : null;
        Integer totalPreservado = totalModulos != null
                ? totalModulos
                : ((existente != null && !existente.concluido()) ? existente.totalModulos() : null);

        Integer estimativa = calcularEstimativaRestanteSegundos(
                tipoFonte,
                "INICIANDO",
                5,
                totalPreservado,
                0,
                duracaoPreservada,
                null,
                inicio,
                agora
        );
        estados.put(jobId, new EstadoCriacaoCurso(
                jobId,
                5,
                "INICIANDO",
                mensagem != null ? mensagem : "Preparando envio e leitura do conteúdo...",
                totalPreservado,
                0,
                null,
                tipoFonte,
                false,
                false,
                agora,
                inicio,
                duracaoPreservada,
                estimativa,
                null
        ));
    }

    public void registrarDuracaoVideo(String jobId, Integer duracaoVideoSegundos) {
        if (jobId == null || jobId.isBlank() || duracaoVideoSegundos == null || duracaoVideoSegundos <= 0) return;
        EstadoCriacaoCurso anterior = estados.get(jobId);
        if (anterior == null) {
            iniciar(jobId, "VIDEO", null, "Analisando duração e estrutura do vídeo...");
            anterior = estados.get(jobId);
        }
        if (anterior == null || anterior.concluido()) return;
        long agora = System.currentTimeMillis();
        Integer estimativa = calcularEstimativaRestanteSegundos(
                anterior.tipoFonte(),
                anterior.etapa(),
                anterior.percentual(),
                anterior.totalModulos(),
                anterior.modulosProcessados(),
                duracaoVideoSegundos,
                null,
                anterior.iniciadoEm(),
                agora
        );
        estados.put(jobId, new EstadoCriacaoCurso(
                jobId,
                anterior.percentual(),
                anterior.etapa(),
                anterior.mensagem(),
                anterior.totalModulos(),
                anterior.modulosProcessados(),
                anterior.tituloCurso(),
                anterior.tipoFonte(),
                false,
                false,
                agora,
                anterior.iniciadoEm(),
                duracaoVideoSegundos,
                estimativa,
                null
        ));
    }

    public void atualizar(
            String jobId,
            int percentual,
            String etapa,
            String mensagem,
            Integer totalModulos,
            Integer modulosProcessados,
            String tituloCurso
    ) {
        atualizar(jobId, percentual, etapa, mensagem, totalModulos, modulosProcessados, tituloCurso, null, null);
    }

    public void atualizar(
            String jobId,
            int percentual,
            String etapa,
            String mensagem,
            Integer totalModulos,
            Integer modulosProcessados,
            String tituloCurso,
            Integer duracaoVideoSegundos,
            Integer subProgressoTranscricao
    ) {
        if (jobId == null || jobId.isBlank()) return;
        EstadoCriacaoCurso anterior = estados.get(jobId);
        long agora = System.currentTimeMillis();
        long inicioMs = anterior != null ? anterior.iniciadoEm() : agora;
        int pctLimitado = Math.max(0, Math.min(99, percentual));
        Integer totalFinal = totalModulos != null
                ? totalModulos
                : (anterior != null ? anterior.totalModulos() : null);
        Integer procFinal = modulosProcessados != null
                ? modulosProcessados
                : (anterior != null ? anterior.modulosProcessados() : 0);
        String tituloFinal = (tituloCurso != null && !tituloCurso.isBlank())
                ? tituloCurso
                : (anterior != null ? anterior.tituloCurso() : null);
        String tipoFinal = anterior != null ? anterior.tipoFonte() : null;
        Integer duracaoFinal = (duracaoVideoSegundos != null && duracaoVideoSegundos > 0)
                ? duracaoVideoSegundos
                : (anterior != null ? anterior.duracaoVideoSegundos() : null);

        Integer estimativa = calcularEstimativaRestanteSegundos(
                tipoFinal,
                etapa,
                pctLimitado,
                totalFinal,
                procFinal,
                duracaoFinal,
                subProgressoTranscricao,
                inicioMs,
                agora
        );

        estados.put(jobId, new EstadoCriacaoCurso(
                jobId,
                pctLimitado,
                etapa,
                mensagem,
                totalFinal,
                procFinal,
                tituloFinal,
                tipoFinal,
                false,
                false,
                agora,
                inicioMs,
                duracaoFinal,
                estimativa,
                null
        ));
    }

    public void concluir(String jobId, int totalModulos, String tituloCurso, String mensagem) {
        concluir(jobId, totalModulos, tituloCurso, mensagem, null);
    }

    public void concluir(String jobId, int totalModulos, String tituloCurso, String mensagem, Long cursoId) {
        if (jobId == null || jobId.isBlank()) return;
        EstadoCriacaoCurso anterior = estados.get(jobId);
        long agora = System.currentTimeMillis();
        estados.put(jobId, new EstadoCriacaoCurso(
                jobId,
                100,
                "CONCLUIDO",
                mensagem,
                totalModulos,
                totalModulos,
                tituloCurso,
                anterior != null ? anterior.tipoFonte() : null,
                true,
                false,
                agora,
                anterior != null ? anterior.iniciadoEm() : agora,
                anterior != null ? anterior.duracaoVideoSegundos() : null,
                0,
                cursoId
        ));
    }

    public void falhar(String jobId, String mensagemErro) {
        if (jobId == null || jobId.isBlank()) return;
        EstadoCriacaoCurso anterior = estados.get(jobId);
        long agora = System.currentTimeMillis();
        estados.put(jobId, new EstadoCriacaoCurso(
                jobId,
                anterior != null ? anterior.percentual() : 0,
                "ERRO",
                mensagemErro != null && !mensagemErro.isBlank()
                        ? mensagemErro
                        : "Não foi possível processar o arquivo ou link informado.",
                anterior != null ? anterior.totalModulos() : null,
                anterior != null ? anterior.modulosProcessados() : 0,
                anterior != null ? anterior.tituloCurso() : null,
                anterior != null ? anterior.tipoFonte() : null,
                true,
                true,
                agora,
                anterior != null ? anterior.iniciadoEm() : agora,
                anterior != null ? anterior.duracaoVideoSegundos() : null,
                0,
                null
        ));
    }

    public EstadoCriacaoCurso consultar(String jobId) {
        long agora = System.currentTimeMillis();
        if (jobId == null || jobId.isBlank()) {
            return new EstadoCriacaoCurso(
                    "",
                    0,
                    "AGUARDANDO",
                    "Aguardando início do envio...",
                    null,
                    0,
                    null,
                    null,
                    false,
                    false,
                    agora,
                    agora,
                    null,
                    null,
                    null
            );
        }
        return estados.getOrDefault(jobId, new EstadoCriacaoCurso(
                jobId,
                5,
                "INICIANDO",
                "Conectando com o servidor de processamento...",
                null,
                0,
                null,
                null,
                false,
                false,
                agora,
                agora,
                null,
                null,
                null
        ));
    }

    private Integer calcularEstimativaRestanteSegundos(
            String tipoFonte,
            String etapa,
            int percentual,
            Integer totalModulos,
            Integer modulosProcessados,
            Integer duracaoVideoSegundos,
            Integer subProgressoTranscricao,
            long inicioMs,
            long agoraMs
    ) {
        if ("CONCLUIDO".equals(etapa) || "ERRO".equals(etapa) || percentual >= 100) {
            return 0;
        }
        if ("SALVANDO".equals(etapa) || percentual >= 94) {
            return 3;
        }

        long decorridoSeg = Math.max(0L, (agoraMs - inicioMs) / 1000L);
        boolean ehDoc = "ARQUIVO_DOC".equals(tipoFonte);

        if (ehDoc) {
            int proc = modulosProcessados != null ? modulosProcessados : 0;
            if (proc >= 1) return 4;
            return Math.max(8, (int) (36 - Math.min(28, decorridoSeg)));
        }

        int dur = (duracaoVideoSegundos != null && duracaoVideoSegundos > 0)
                ? duracaoVideoSegundos
                : 480;
        int modEst = (totalModulos != null && totalModulos > 0)
                ? totalModulos
                : Math.max(3, Math.min(8, Math.round(dur / 180.0f)));

        int tempoTranscricaoTotal = Math.max(15, Math.round(dur * 0.27f));
        int tempoEstruturacao = 12;
        int tempoRecorte = Math.max(8, modEst * 4);
        int tempoMatPorModulo = 22;
        int tempoSalvamento = 4;

        if ("GERANDO_MATERIAIS".equals(etapa) || percentual >= 66) {
            int proc = modulosProcessados != null ? Math.min(modEst, Math.max(0, modulosProcessados)) : 0;
            int restantes = Math.max(0, modEst - proc);
            if (restantes == 0) {
                return tempoSalvamento;
            }
            boolean noMeioDoModulo = percentual >= 67 && proc < modEst;
            int ajusteAtual = noMeioDoModulo ? Math.max(6, tempoMatPorModulo - 6) : tempoMatPorModulo;
            return (restantes - 1) * tempoMatPorModulo + ajusteAtual + tempoSalvamento;
        }

        if ("RECORTANDO".equals(etapa) || percentual >= 58) {
            return Math.max(5, tempoRecorte / 2) + (modEst * tempoMatPorModulo) + tempoSalvamento;
        }

        if ("ESTRUTURANDO".equals(etapa) || percentual >= 51) {
            return tempoEstruturacao + tempoRecorte + (modEst * tempoMatPorModulo) + tempoSalvamento;
        }

        if ("TRANSCREVENDO".equals(etapa) || percentual >= 30) {
            double frac = subProgressoTranscricao != null
                    ? Math.max(0.0, Math.min(0.99, subProgressoTranscricao / 100.0))
                    : Math.max(0.0, Math.min(0.9, (percentual - 30) / 20.0));
            int transRestante = Math.max(5, (int) Math.round(tempoTranscricaoTotal * (1.0 - frac)));
            return transRestante + tempoEstruturacao + tempoRecorte + (modEst * tempoMatPorModulo) + tempoSalvamento;
        }

        int extraDownload = "BAIXANDO".equals(etapa) ? 10 : 0;
        int restantePre = Math.max(
                10,
                extraDownload + tempoTranscricaoTotal - (int) Math.min(tempoTranscricaoTotal / 2, decorridoSeg / 2)
        );
        return restantePre + tempoEstruturacao + tempoRecorte + (modEst * tempoMatPorModulo) + tempoSalvamento;
    }

    private void limparAntigos() {
        long corte = System.currentTimeMillis() - EXPIRACAO_MS;
        estados.entrySet().removeIf(entry -> entry.getValue().atualizadoEm() < corte);
    }
}
