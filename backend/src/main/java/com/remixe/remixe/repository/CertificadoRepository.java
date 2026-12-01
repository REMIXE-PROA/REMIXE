package com.remixe.remixe.repository;

import com.remixe.remixe.model.Certificado;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CertificadoRepository extends JpaRepository<Certificado, Long> {
    Optional<Certificado> findByCodigoValidacaoIgnoreCase(String codigoValidacao);
    Optional<Certificado> findByMatriculaId(Long matriculaId);
    List<Certificado> findByAlunoIdSnapshotOrderByDataEmissaoDesc(Long alunoId);
    boolean existsByCodigoValidacaoIgnoreCase(String codigoValidacao);
}
