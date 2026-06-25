package root

type EnvConfig struct {
	PORT uint16
}

type Config struct {
	Env EnvConfig
}

var AppConfig Config
