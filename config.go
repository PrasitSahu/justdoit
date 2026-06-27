package root

import (
	"context"
	"fmt"
	"log"
	"os"
	"strconv"
	"time"

	"github.com/PrasitSahu/justdoit/db"
	"github.com/jackc/pgx/v5/pgxpool"
)

type EnvConfig struct {
	PORT           uint16
	DBDSN          string
	JWTSecret      string
	GoogleClientID string
}

type Config struct {
	Env    EnvConfig
	DBPool *pgxpool.Pool
	DB     *db.Queries
}

var AppConfig Config


func envFailedMsg(id string) error {
    return fmt.Errorf("env %s failed to load", id)
}

// Loads required configs
func LoadConfig() (defers func(), err error) {
    port, err := strconv.Atoi(os.Getenv("PORT"))
    if err != nil {
        return nil, envFailedMsg("PORT")
    }

    dbDSN := os.Getenv("DB_DSN")
    if dbDSN == "" {
        return nil, envFailedMsg("DB_DSN")
    }

    jwtSecret := os.Getenv("JWT_SECRET")
    if jwtSecret == "" {
        return nil, envFailedMsg("JWT_SECRET")
    }

    googleClientID := os.Getenv("GOOGLE_CLIENT_ID")
    if googleClientID == "" {
        return nil, envFailedMsg("GOOGLE_CLIENT_ID")
    }
    
    // connect database
    ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
    pool, err := db.Connect(ctx, dbDSN)
    if err != nil {
        log.Fatal(err)
    }
    cancel()
    log.Println("database connected!")

    db := db.New(pool)

    AppConfig = Config {
        Env: EnvConfig{
            PORT:           uint16(port),
            DBDSN:          dbDSN,
            JWTSecret:      jwtSecret,
            GoogleClientID: googleClientID,
        },
        DB: db,
        DBPool: pool,
    }
    

    defers = func() {
        pool.Close()
    }

    return defers, nil
}