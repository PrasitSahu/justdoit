package main

import (
	"fmt"
	"os"
	"strconv"

	root "github.com/PrasitSahu/todo"
	_ "github.com/joho/godotenv/autoload"
)

func envFailedMsg(id string) error {
    return fmt.Errorf("%s failed to load", id)
}

// Loads required env variables
func loadEnv() error {
    port, err := strconv.Atoi(os.Getenv("PORT"))
    if err != nil {
        return envFailedMsg("PORT")
    }


    root.AppConfig = root.Config {
        Env: root.EnvConfig{
            PORT: uint16(port),
        },
    }

    return nil
}