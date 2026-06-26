package api

import (
	v1 "github.com/PrasitSahu/justdoit/internal/api/v1"
	"github.com/go-chi/chi/v5"
	chiMiddleware "github.com/go-chi/chi/v5/middleware"
)

func UseRoute() *chi.Mux {
	r := chi.NewRouter()

	r.Use(chiMiddleware.Logger)
	r.Use(chiMiddleware.Recoverer)

	// Group and mount versioned routes
	r.Route("/api", func(r chi.Router) {
		r.Mount("/v1", v1.UseRoute())
	})

	return r
}
