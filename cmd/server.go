package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	root "github.com/PrasitSahu/justdoit"
	"github.com/PrasitSahu/justdoit/internal/api"
	_ "github.com/joho/godotenv/autoload"
)

func main() {
    // loading env
    loadConfigDefers, err := root.LoadConfig()
    if err != nil {
        log.Fatal(err)
    }
    defer loadConfigDefers()

    r := api.UseRoute()
    server := &http.Server {
        Addr: "0.0.0.0:" + strconv.Itoa(int(root.AppConfig.Env.PORT)),
        Handler: r,
    }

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