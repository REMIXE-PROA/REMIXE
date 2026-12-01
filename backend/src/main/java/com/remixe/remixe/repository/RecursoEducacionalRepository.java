package com.remixe.remixe.repository;

import com.remixe.remixe.model.RecursoEducacional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RecursoEducacionalRepository extends JpaRepository<RecursoEducacional, Long> {
    List<RecursoEducacional> findByCursoIdOrderByOrdemAsc(Long cursoId);
}
