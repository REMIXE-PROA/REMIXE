package com.remixe.remixe.repository;

import com.remixe.remixe.model.ProgressoAulaMatricula;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ProgressoAulaMatriculaRepository extends JpaRepository<ProgressoAulaMatricula, Long> {
    Optional<ProgressoAulaMatricula> findByMatriculaIdAndRecursoId(Long matriculaId, Long recursoId);
}
