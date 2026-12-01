package com.remixe.remixe.repository;

import com.remixe.remixe.model.AvaliacaoAula;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AvaliacaoAulaRepository extends JpaRepository<AvaliacaoAula, Long> {

    Optional<AvaliacaoAula> findByRecursoIdAndAlunoId(Long recursoId, Long alunoId);

    @Query("""
            SELECT a FROM AvaliacaoAula a
            JOIN FETCH a.curso c
            JOIN FETCH a.recurso r
            JOIN FETCH a.aluno al
            WHERE c.id = :cursoId AND al.id = :alunoId
            ORDER BY a.atualizadoEm DESC
            """)
    List<AvaliacaoAula> listarPorCursoEAluno(@Param("cursoId") Long cursoId, @Param("alunoId") Long alunoId);

    @Query("""
            SELECT a FROM AvaliacaoAula a
            JOIN FETCH a.empresa e
            JOIN FETCH a.curso c
            JOIN FETCH a.recurso r
            JOIN FETCH a.aluno al
            WHERE e.id = :empresaId
            ORDER BY a.atualizadoEm DESC
            """)
    List<AvaliacaoAula> listarPorEmpresaComDetalhes(@Param("empresaId") Long empresaId);

    @Query("""
            SELECT a FROM AvaliacaoAula a
            JOIN FETCH a.empresa e
            JOIN FETCH a.curso c
            JOIN FETCH a.recurso r
            JOIN FETCH a.aluno al
            ORDER BY a.atualizadoEm DESC
            """)
    List<AvaliacaoAula> listarTodasComDetalhes();

    @Modifying
    @Query("DELETE FROM AvaliacaoAula a WHERE a.curso.id = :cursoId")
    void deleteByCursoId(@Param("cursoId") Long cursoId);

    @Modifying
    @Query("DELETE FROM AvaliacaoAula a WHERE a.recurso.id = :recursoId")
    void deleteByRecursoId(@Param("recursoId") Long recursoId);

    @Modifying
    @Query("DELETE FROM AvaliacaoAula a WHERE a.aluno.id = :alunoId")
    void deleteByAlunoId(@Param("alunoId") Long alunoId);
}
