package v1

import (
	"github.com/PrasitSahu/justdoit/internal/api/v1/audit"
	"github.com/PrasitSahu/justdoit/internal/api/v1/auth"
	"github.com/PrasitSahu/justdoit/internal/api/v1/common"
	"github.com/PrasitSahu/justdoit/internal/api/v1/tags"
	"github.com/PrasitSahu/justdoit/internal/api/v1/todos"
	"github.com/PrasitSahu/justdoit/internal/api/v1/users"
	"github.com/go-chi/chi/v5"
)

func UseRoute() *chi.Mux {
	r := chi.NewRouter()

	// Open routes (Authentication)
	r.Post("/auth/register", auth.RegisterHandler)
	r.Post("/auth/login", auth.LoginHandler)
	r.Post("/auth/refresh", auth.RefreshHandler)
	r.Post("/auth/logout", auth.LogoutHandler)
	r.Post("/auth/google", auth.GoogleLoginHandler)

	// Protected routes
	r.Group(func(r chi.Router) {
		r.Use(common.AuthMiddleware)

		// Users
		r.Get("/users/me", users.GetProfileHandler)
		r.Put("/users/me", users.UpdateProfileHandler)

		// Tags
		r.Post("/tags", tags.CreateTagHandler)
		r.Get("/tags", tags.ListTagsHandler)
		r.Get("/tags/{id}", tags.GetTagHandler)
		r.Put("/tags/{id}", tags.UpdateTagHandler)
		r.Delete("/tags/{id}", tags.DeleteTagHandler)

		// Todos
		r.Post("/todos", todos.CreateTodoHandler)
		r.Get("/todos", todos.ListTodosHandler)
		r.Get("/todos/{id}", todos.GetTodoHandler)
		r.Put("/todos/{id}", todos.UpdateTodoHandler)
		r.Delete("/todos/{id}", todos.DeleteTodoHandler)

		// Audit Trails
		r.Get("/audit-trails", audit.ListAuditTrailsHandler)
	})

	return r
}
