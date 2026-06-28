package api

import (
	"net/http"

	v1 "github.com/PrasitSahu/justdoit/internal/api/v1"
	"github.com/go-chi/chi/v5"
	chiMiddleware "github.com/go-chi/chi/v5/middleware"
)

func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func UseRoute() *chi.Mux {
	r := chi.NewRouter()

	assetsFs := http.FileServer(http.Dir("./app/dist/"))
	
	r.Use(corsMiddleware)
	r.Use(chiMiddleware.Logger)
	r.Use(chiMiddleware.Recoverer)

	// Group and mount versioned routes
	r.Route("/api", func(r chi.Router) {
		r.Mount("/v1", v1.UseRoute())
	})

	r.Handle("/assets/*", assetsFs)
	r.HandleFunc("/favicon.svg", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "./app/dist/favicon.svg")
	})
	r.HandleFunc("/*", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "./app/dist/index.html")
	})
	
	return r
}
