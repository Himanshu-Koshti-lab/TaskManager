package com.example.demo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TodoRepository extends JpaRepository<Todo, Long> {

    // Find todos by completion status
    List<Todo> findByCompleted(boolean completed);

    // Find todos by title containing (case insensitive)
    List<Todo> findByTitleContainingIgnoreCase(String title);

    // Count todos by completion status
    long countByCompleted(boolean completed);
}
