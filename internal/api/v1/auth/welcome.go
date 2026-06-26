package auth

import (
	"context"
	"log"
	"time"

	root "github.com/PrasitSahu/justdoit"
	"github.com/PrasitSahu/justdoit/db"
	"github.com/PrasitSahu/justdoit/internal/api/v1/common"
	"github.com/google/uuid"
)

// SeedWelcomeData seeds default tags and todos for a new user
func SeedWelcomeData(ctx context.Context, userID uuid.UUID) {
	// 1. Create Tags
	workTagID := uuid.New()
	personalTagID := uuid.New()
	urgentTagID := uuid.New()

	tagsToSeed := []db.CreateTagParams{
		{
			ID:     common.UUIDToPg(workTagID),
			UserID: common.UUIDToPg(userID),
			Label:  "Work",
			Color:  0x3b82f6, // Blue
		},
		{
			ID:     common.UUIDToPg(personalTagID),
			UserID: common.UUIDToPg(userID),
			Label:  "Personal",
			Color:  0xeab308, // Yellow
		},
		{
			ID:     common.UUIDToPg(urgentTagID),
			UserID: common.UUIDToPg(userID),
			Label:  "Urgent",
			Color:  0xef4444, // Red
		},
	}

	for _, tagParams := range tagsToSeed {
		_, err := root.AppConfig.DB.CreateTag(ctx, tagParams)
		if err != nil {
			log.Printf("failed to seed welcome tag %s: %v", tagParams.Label, err)
			return // Exit early to avoid inserting todos with missing foreign key tags
		}
	}

	// 2. Create Todos
	todosToSeed := []db.CreateTodoParams{
		{
			ID:       common.UUIDToPg(uuid.New()),
			UserID:   common.UUIDToPg(userID),
			TagID:    common.UUIDToPg(personalTagID),
			Text:     "Welcome to JustDoIt! 👋",
			DueTime:  common.TimeToPgTimestamptz(time.Now().Add(24 * time.Hour)),
			Priority: db.NullPriorityLevel{PriorityLevel: db.PriorityLevelLow, Valid: true},
		},
		{
			ID:       common.UUIDToPg(uuid.New()),
			UserID:   common.UUIDToPg(userID),
			TagID:    common.UUIDToPg(personalTagID),
			Text:     "Set up your profile settings",
			DueTime:  common.TimeToPgTimestamptz(time.Now().Add(48 * time.Hour)),
			Priority: db.NullPriorityLevel{PriorityLevel: db.PriorityLevelMedium, Valid: true},
		},
		{
			ID:       common.UUIDToPg(uuid.New()),
			UserID:   common.UUIDToPg(userID),
			TagID:    common.UUIDToPg(workTagID),
			Text:     "Create your first custom task 🎯",
			DueTime:  common.TimeToPgTimestamptz(time.Now().Add(2 * time.Hour)),
			Priority: db.NullPriorityLevel{PriorityLevel: db.PriorityLevelHigh, Valid: true},
		},
	}

	for _, todoParams := range todosToSeed {
		_, err := root.AppConfig.DB.CreateTodo(ctx, todoParams)
		if err != nil {
			log.Printf("failed to seed welcome todo %s: %v", todoParams.Text, err)
		}
	}
}
