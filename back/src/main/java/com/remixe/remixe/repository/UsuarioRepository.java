package com.remixe.remixe.repository;

import com.remixe.remixe.model.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UsuarioRepository extends JpaRepository<Usuario, Long> {
    Integer countByEmpresaId(Long empresaId);
    Optional<Usuario> findByEmail(String email);
    Optional<Usuario> findByEmailIgnoreCase(String email);
    List<Usuario> findByEmpresaId(Long empresaId);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByCpf(String cpf);
}
