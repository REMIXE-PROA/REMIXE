package com.remixe.remixe.repository;

import com.remixe.remixe.model.Curso;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CursoRepository extends JpaRepository<Curso, Long> {
    @Override
    @EntityGraph(attributePaths = {"empresa", "autor"})
    List<Curso> findAll();

    @Override
    @EntityGraph(attributePaths = {"empresa", "autor"})
    Optional<Curso> findById(Long id);

    @EntityGraph(attributePaths = {"empresa", "autor"})
    List<Curso> findByEmpresaId(Long empresaId);

    boolean existsByAutorId(Long autorId);
}
