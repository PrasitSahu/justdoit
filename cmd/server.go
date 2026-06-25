package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	root "github.com/PrasitSahu/justdoit"
	"github.com/go-chi/chi/v5"
	chiMiddleware "github.com/go-chi/chi/v5/middleware"
	_ "github.com/joho/godotenv/autoload"
)

func main() {
    // loading env
    loadConfigDefers, err := root.LoadConfig()
    if err != nil {
        log.Fatal(err)
    }
    defer loadConfigDefers()

    rootRouter := chi.NewRouter()
    server := &http.Server {
        Addr: "0.0.0.0:" + strconv.Itoa(int(root.AppConfig.Env.PORT)),
        Handler: rootRouter,
    }
    
    rootRouter.Use(chiMiddleware.Logger)

    rootRouter.HandleFunc("/", func(res http.ResponseWriter, req *http.Request) {
        fmt.Fprint(res, "Hello world!")
    })

    go func(){
        if server.ListenAndServe() != nil {
            log.Println("Server close initiated!")
        }
    }()

    closeSignal := make(chan os.Signal, 1)
    signal.Notify(closeSignal, syscall.SIGINT, syscall.SIGTERM)

    log.Println("Server started @ port: " + strconv.Itoa(int(root.AppConfig.Env.PORT)))
    <- closeSignal

    ctx, cancel := context.WithTimeout(context.Background(), time.Minute * 5)
    server.Shutdown(ctx)
    closeProcedure(ctx)

    cancel()
}

func closeProcedure(ctx context.Context){
    log.Println("server closed.")
}