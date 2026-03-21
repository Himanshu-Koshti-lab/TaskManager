package com.example.demo;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api")
@Tag(name = "Todo API", description = "Todo management operations")
public class Controller {

    @Autowired
    private TodoService todoService;

    // Health check endpoint
    @GetMapping("/health")
    @Operation(summary = "Health check", description = "Check if the backend is running")
    public Map<String, String> health() {
        Map<String, String> response = new HashMap<>();
        response.put("status", "UP");
        response.put("message", "Spring Boot backend is running!");
        return response;
    }

    // Hello endpoint
    @GetMapping("/hello")
    @Operation(summary = "Hello message", description = "Get a hello message from backend")
    public Map<String, String> hello() {
        Map<String, String> response = new HashMap<>();
        response.put("message", "Hello from Spring Boot Backend!");
        return response;
    }

    // ===============================
    // TODO CRUD OPERATIONS
    // ===============================

    // Create a new todo
    @PostMapping("/todos")
    @Operation(summary = "Create a new todo", description = "Create a new todo item")
    public ResponseEntity<Todo> createTodo(@RequestBody Todo todo) {
        try {
            Todo createdTodo = todoService.createTodo(todo);
            return ResponseEntity.status(HttpStatus.CREATED).body(createdTodo);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
        }
    }

    // Get all todos
    @GetMapping("/todos")
    @Operation(summary = "Get all todos", description = "Retrieve all todo items")
    public ResponseEntity<List<Todo>> getAllTodos() {
        List<Todo> todos = todoService.getAllTodos();
        return ResponseEntity.ok(todos);
    }

    // Get todo by ID
    @GetMapping("/todos/{id}")
    @Operation(summary = "Get todo by ID", description = "Retrieve a specific todo by its ID")
    public ResponseEntity<Todo> getTodoById(@PathVariable Long id) {
        Optional<Todo> todo = todoService.getTodoById(id);
        if (todo.isPresent()) {
            return ResponseEntity.ok(todo.get());
        }
        return ResponseEntity.notFound().build();
    }

    // Get todos by completion status
    @GetMapping("/todos/status/{completed}")
    @Operation(summary = "Get todos by status", description = "Get todos filtered by completion status")
    public ResponseEntity<List<Todo>> getTodosByStatus(@PathVariable boolean completed) {
        List<Todo> todos = todoService.getTodosByCompleted(completed);
        return ResponseEntity.ok(todos);
    }

    // Search todos by title
    @GetMapping("/todos/search")
    @Operation(summary = "Search todos", description = "Search todos by title (case insensitive)")
    public ResponseEntity<List<Todo>> searchTodos(@RequestParam String title) {
        List<Todo> todos = todoService.searchTodosByTitle(title);
        return ResponseEntity.ok(todos);
    }

    // Update a todo
    @PutMapping("/todos/{id}")
    @Operation(summary = "Update a todo", description = "Update an existing todo item")
    public ResponseEntity<Todo> updateTodo(@PathVariable Long id, @RequestBody Todo todoDetails) {
        Todo updatedTodo = todoService.updateTodo(id, todoDetails);
        if (updatedTodo != null) {
            return ResponseEntity.ok(updatedTodo);
        }
        return ResponseEntity.notFound().build();
    }

    // Toggle completion status
    @PatchMapping("/todos/{id}/toggle")
    @Operation(summary = "Toggle todo completion", description = "Toggle the completion status of a todo")
    public ResponseEntity<Todo> toggleTodo(@PathVariable Long id) {
        Todo toggledTodo = todoService.toggleTodoCompletion(id);
        if (toggledTodo != null) {
            return ResponseEntity.ok(toggledTodo);
        }
        return ResponseEntity.notFound().build();
    }

    // Delete a todo
    @DeleteMapping("/todos/{id}")
    @Operation(summary = "Delete a todo", description = "Delete a todo item by ID")
    public ResponseEntity<Void> deleteTodo(@PathVariable Long id) {
        boolean deleted = todoService.deleteTodo(id);
        if (deleted) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }

    // Delete all completed todos
    @DeleteMapping("/todos/completed")
    @Operation(summary = "Delete completed todos", description = "Delete all completed todo items")
    public ResponseEntity<Map<String, Long>> deleteCompletedTodos() {
        long deletedCount = todoService.deleteCompletedTodos();
        Map<String, Long> response = new HashMap<>();
        response.put("deletedCount", deletedCount);
        return ResponseEntity.ok(response);
    }

    // Get todo statistics
    @GetMapping("/todos/stats")
    @Operation(summary = "Get todo statistics", description = "Get statistics about todos (total, completed, pending)")
    public ResponseEntity<TodoService.TodoStats> getTodoStats() {
        TodoService.TodoStats stats = todoService.getTodoStats();
        return ResponseEntity.ok(stats);
    }
}
