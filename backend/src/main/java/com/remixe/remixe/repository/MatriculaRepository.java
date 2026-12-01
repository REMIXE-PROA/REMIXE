package com.remixe.remixe.repository;

import com.remixe.remixe.model.Matricula;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MatriculaRepository extends JpaRepository<Matricula, Long> {
    @Override
    @EntityGraph(attributePaths = {"aluno", "aluno.empresa", "curso", "curso.empresa", "curso.autor"})
    List<Matricula> findAll();

    @EntityGraph(attributePaths = {"aluno", "aluno.empresa", "curso", "curso.empresa", "curso.autor"})
    List<Matricula> findByAlunoId(Long alunoId);

    @EntityGraph(attributePaths = {"aluno", "aluno.empresa", "curso", "curso.empresa", "curso.autor"})
    List<Matricula> findByCursoId(Long cursoId);

    @EntityGraph(attributePaths = {"aluno", "aluno.empresa", "curso", "curso.empresa", "curso.autor"})
    Optional<Matricula> findByAlunoIdAndCursoId(Long alunoId, Long cursoId);

    boolean existsByAlunoIdAndCursoId(Long alunoId, Long cursoId);
}
