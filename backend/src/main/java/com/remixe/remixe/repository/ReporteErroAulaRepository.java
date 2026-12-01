package com.remixe.remixe.repository;

import com.remixe.remixe.model.ReporteErroAula;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ReporteErroAulaRepository extends JpaRepository<ReporteErroAula, Long> {

    @Query("""
            SELECT rep FROM ReporteErroAula rep
            JOIN FETCH rep.curso c
            JOIN FETCH rep.recurso r
            JOIN FETCH rep.aluno al
            LEFT JOIN FETCH rep.resolvidoPor res
            WHERE c.id = :cursoId AND al.id = :alunoId
            ORDER BY rep.criadoEm DESC
            """)
    List<ReporteErroAula> listarPorCursoEAluno(@Param("cursoId") Long cursoId, @Param("alunoId") Long alunoId);

    @Query("""
            SELECT rep FROM ReporteErroAula rep
            JOIN FETCH rep.empresa e
            JOIN FETCH rep.curso c
            JOIN FETCH rep.recurso r
            JOIN FETCH rep.aluno al
            LEFT JOIN FETCH rep.resolvidoPor res
            WHERE e.id = :empresaId
            ORDER BY rep.criadoEm DESC
            """)
    List<ReporteErroAula> listarPorEmpresaComDetalhes(@Param("empresaId") Long empresaId);

    @Query("""
            SELECT rep FROM ReporteErroAula rep
            JOIN FETCH rep.empresa e
            JOIN FETCH rep.curso c
            JOIN FETCH rep.recurso r
            JOIN FETCH rep.aluno al
            LEFT JOIN FETCH rep.resolvidoPor res
            ORDER BY rep.criadoEm DESC
            """)
    List<ReporteErroAula> listarTodosComDetalhes();

    @Modifying
    @Query("DELETE FROM ReporteErroAula rep WHERE rep.curso.id = :cursoId")
    void deleteByCursoId(@Param("cursoId") Long cursoId);

    @Modifying
    @Query("DELETE FROM ReporteErroAula rep WHERE rep.recurso.id = :recursoId")
    void deleteByRecursoId(@Param("recursoId") Long recursoId);

    @Modifying
    @Query("DELETE FROM ReporteErroAula rep WHERE rep.aluno.id = :alunoId")
    void deleteByAlunoId(@Param("alunoId") Long alunoId);

    @Modifying
    @Query("UPDATE ReporteErroAula rep SET rep.resolvidoPor = null WHERE rep.resolvidoPor.id = :usuarioId")
    void desvincularResolvidoPor(@Param("usuarioId") Long usuarioId);
}
